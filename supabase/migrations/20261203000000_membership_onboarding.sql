-- Step 7 (revised): Membership-based onboarding without mandatory claim tokens
-- Adds email & full_name to public.memberships, makes user_id nullable for
-- pre-created memberships, enforces active-membership checks in app.tenant_id(),
-- updates custom_access_token_hook with advisory-locked email linking,
-- updates claim_invite() for NOT NULL compatibility, and adds bulk/single
-- membership creation RPCs with sorted advisory locks.

-- 1. Add email & full_name to public.memberships and backfill safely
alter table public.memberships
  add column if not exists email text,
  add column if not exists full_name text;

update public.memberships m
   set email = lower(trim(coalesce(nullif(trim(p.email), ''), au.email))),
       full_name = coalesce(
         nullif(trim(p.full_name), ''),
         nullif(trim(split_part(coalesce(nullif(trim(p.email), ''), au.email), '@', 1)), ''),
         'Member'
       )
  from auth.users au
  left join public.profiles p on p.id = au.id
 where m.user_id = au.id
   and (m.email is null or m.full_name is null);

alter table public.memberships
  alter column email set not null,
  alter column full_name set not null,
  alter column user_id drop not null;

alter table public.memberships
  add constraint memberships_email_lowercase_chk check (email = lower(trim(email)));

create unique index if not exists memberships_tenant_email_active_idx
  on public.memberships (tenant_id, lower(trim(email)))
  where deleted_at is null;

-- Direct client INSERTs into public.memberships are intentionally disallowed;
-- all new memberships must be created via create_memberships_batch() or claim_invite().

-- 2. Enforce active membership & active tenant in app.tenant_id()
-- Prevents suspended or deleted memberships from accessing tenant data
-- even with already-issued JWTs.
create or replace function app.tenant_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select ms.tenant_id
    from public.memberships ms
    join public.tenants t on t.id = ms.tenant_id
   where ms.user_id = auth.uid()
     and ms.tenant_id = nullif(auth.jwt() ->> 'tenant_id', '')::uuid
     and ms.status = 'active'
     and ms.deleted_at is null
     and t.status = 'active'
     and t.deleted_at is null
   limit 1
$$;

-- Resolve current role from database membership (never trust stale JWT role claims)
create or replace function app.user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when exists (select 1 from public.platform_admins pa where pa.user_id = auth.uid())
      then 'platform_admin'
    else (
      select ms.role
        from public.memberships ms
        join public.tenants t on t.id = ms.tenant_id
       where ms.user_id = auth.uid()
         and ms.tenant_id = nullif(auth.jwt() ->> 'tenant_id', '')::uuid
         and ms.status = 'active'
         and ms.deleted_at is null
         and t.status = 'active'
         and t.deleted_at is null
       limit 1
    )
  end
$$;

-- 3. Update custom_access_token_hook with advisory-locked, ambiguity-safe linking
-- Note: SECURITY DEFINER runs as the function owner (postgres), so no direct
-- UPDATE grant on public.memberships is needed for supabase_auth_admin.
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  claims         jsonb := event -> 'claims';
  uid            uuid  := (event ->> 'user_id')::uuid;
  mem            record;
  v_email        text;
  v_match_count  integer;
  v_target_id    uuid;
begin
  -- Platform admins are unaffected
  if exists (select 1 from public.platform_admins where user_id = uid) then
    claims := (claims - 'tenant_id') || jsonb_build_object('user_role', 'platform_admin');
    return jsonb_set(event, '{claims}', claims);
  end if;

  -- Check if user_id is already linked to an active membership
  select ms.tenant_id, ms.role
    into mem
    from public.memberships ms
    join public.tenants t on t.id = ms.tenant_id
   where ms.user_id = uid
     and ms.status = 'active'
     and ms.deleted_at is null
     and t.status = 'active'
     and t.deleted_at is null
   limit 1;

  if found then
    claims := claims || jsonb_build_object(
      'tenant_id', mem.tenant_id,
      'user_role', mem.role
    );
    return jsonb_set(event, '{claims}', claims);
  end if;

  -- If user_id already has ANY membership (suspended, deleted, or inactive tenant),
  -- deny access and do not fall through to email-based linking.
  if exists (select 1 from public.memberships ms where ms.user_id = uid) then
    claims := (claims - 'tenant_id') - 'user_role';
    return jsonb_set(event, '{claims}', claims);
  end if;

  -- Otherwise, look up verified email from auth.users
  select lower(trim(au.email))
    into v_email
    from auth.users au
   where au.id = uid
     and au.email_confirmed_at is not null;

  if v_email is null or v_email = '' then
    claims := (claims - 'tenant_id') - 'user_role';
    return jsonb_set(event, '{claims}', claims);
  end if;

  -- Acquire transaction-level advisory lock keyed by normalized email
  perform pg_advisory_xact_lock(hashtextextended(lower(trim(v_email)), 0));

  -- Recheck eligible unlinked active memberships after acquiring lock
  select count(*), min(ms.id::text)::uuid
    into v_match_count, v_target_id
    from public.memberships ms
    join public.tenants t on t.id = ms.tenant_id
   where ms.user_id is null
     and lower(trim(ms.email)) = lower(trim(v_email))
     and ms.status = 'active'
     and ms.deleted_at is null
     and t.status = 'active'
     and t.deleted_at is null;

  if v_match_count = 1 and v_target_id is not null then
    update public.memberships
       set user_id = uid
     where id = v_target_id
       and user_id is null
     returning tenant_id, role into mem;

    if found then
      claims := claims || jsonb_build_object(
        'tenant_id', mem.tenant_id,
        'user_role', mem.role
      );
      return jsonb_set(event, '{claims}', claims);
    end if;
  end if;

  -- Ambiguous (count > 1), missing (count = 0), or already claimed
  claims := (claims - 'tenant_id') - 'user_role';
  return jsonb_set(event, '{claims}', claims);
end;
$$;

-- 5. Keep claim_invite() compatible with NOT NULL email and full_name
create or replace function public.claim_invite(p_token text, p_full_name text default null)
returns table (out_tenant_id uuid, out_role text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid       uuid := auth.uid();
  u         record;
  inv       record;
  ten       record;
  dom       text;
  v_name    text;
begin
  if uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select au.email, au.email_confirmed_at
    into u
    from auth.users au
   where au.id = uid;

  if u.email_confirmed_at is null then
    raise exception 'EMAIL_NOT_VERIFIED';
  end if;

  select i.*
    into inv
    from public.invites i
   where i.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
     and i.status = 'pending'
     and i.deleted_at is null
     and i.expires_at > now()
   for update;

  if not found then
    raise exception 'INVITE_INVALID';
  end if;

  if lower(u.email) <> inv.email then
    raise exception 'INVITE_EMAIL_MISMATCH';
  end if;

  select t.*
    into ten
    from public.tenants t
   where t.id = inv.tenant_id
     and t.status = 'active'
     and t.deleted_at is null;

  if not found then
    raise exception 'TENANT_UNAVAILABLE';
  end if;

  dom := split_part(inv.email, '@', 2);
  if cardinality(ten.allowed_email_domains) > 0
     and not (dom = any (ten.allowed_email_domains)) then
    raise exception 'EMAIL_DOMAIN_NOT_ALLOWED';
  end if;

  -- Acquire normalized-email advisory lock before checking/inserting memberships
  perform pg_advisory_xact_lock(hashtextextended(lower(trim(u.email)), 0));

  if exists (select 1 from public.memberships m where m.user_id = uid) then
    raise exception 'ALREADY_MEMBER';
  end if;

  if exists (
    select 1
      from public.memberships m
     where m.tenant_id <> inv.tenant_id
       and lower(trim(m.email)) = lower(trim(u.email))
       and m.deleted_at is null
  ) then
    raise exception 'ALREADY_MEMBER_OTHER_TENANT';
  end if;

  v_name := coalesce(
    nullif(trim(p_full_name), ''),
    nullif(trim(inv.payload ->> 'fullName'), ''),
    split_part(inv.email, '@', 1)
  );

  insert into public.profiles (id, tenant_id, full_name, email, created_by)
  values (uid, inv.tenant_id, v_name, lower(trim(u.email)), uid);

  insert into public.memberships (tenant_id, user_id, role, email, full_name, created_by)
  values (inv.tenant_id, uid, inv.role, lower(trim(u.email)), v_name, uid);

  update public.invites
     set status = 'claimed', claimed_by = uid, claimed_at = now()
   where id = inv.id;

  return query select inv.tenant_id, inv.role;
end;
$$;

-- 6. Race-safe membership creation RPC for People API (single & bulk)
-- Acquires advisory locks in sorted normalized-email order to prevent deadlocks,
-- enforces one-account/one-tenant beta rule, and writes audit entries.
create or replace function public.create_memberships_batch(p_rows jsonb)
returns table (
  id uuid,
  email text,
  full_name text,
  role text,
  status text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant_id uuid := app.tenant_id();
  v_actor_id  uuid := auth.uid();
  v_row       record;
  v_email     text;
  v_inserted  record;
begin
  if v_tenant_id is null or not app.is_institution_admin() then
    raise exception 'FORBIDDEN';
  end if;

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'INVALID_INPUT:p_rows must be a JSON array';
  end if;

  for v_row in
    select
      jsonb_typeof(r)            as row_type,
      lower(trim(r ->> 'email')) as norm_email,
      trim(r ->> 'fullName')     as full_name,
      r ->> 'role'               as role
    from jsonb_array_elements(p_rows) as r
    order by lower(trim(r ->> 'email')) asc nulls first
  loop
    if v_row.row_type <> 'object' then
      raise exception 'INVALID_INPUT:each row must be a JSON object';
    end if;

    v_email := v_row.norm_email;

    if v_email is null or v_email = '' or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
      raise exception 'INVALID_EMAIL:%', coalesce(v_email, '');
    end if;

    if v_row.full_name is null or char_length(v_row.full_name) < 1 or char_length(v_row.full_name) > 120 then
      raise exception 'INVALID_NAME:%', coalesce(v_row.full_name, '');
    end if;

    if v_row.role is null or v_row.role not in (
      'institution_admin', 'hod', 'faculty', 'student', 'placement_officer'
    ) then
      raise exception 'INVALID_ROLE:%', coalesce(v_row.role, '');
    end if;

    -- Acquire advisory lock in sorted email order
    perform pg_advisory_xact_lock(hashtextextended(lower(trim(v_email)), 0));

    -- Check if already exists in this tenant
    if exists (
      select 1
        from public.memberships m
       where m.tenant_id = v_tenant_id
         and lower(trim(m.email)) = v_email
         and m.deleted_at is null
    ) then
      raise exception 'DUPLICATE_MEMBERSHIP:%', v_email;
    end if;

    -- Beta rule: reject if email already has ANY non-deleted membership in another tenant
    -- (including pre-created memberships where user_id IS NULL)
    if exists (
      select 1
        from public.memberships m
       where m.tenant_id <> v_tenant_id
         and lower(trim(m.email)) = v_email
         and m.deleted_at is null
    ) then
      raise exception 'ALREADY_MEMBER_OTHER_TENANT:%', v_email;
    end if;

    insert into public.memberships (tenant_id, user_id, role, email, full_name, status, created_by)
    values (v_tenant_id, null, v_row.role, v_email, v_row.full_name, 'active', v_actor_id)
    returning memberships.id, memberships.email, memberships.full_name, memberships.role, memberships.status, memberships.created_at
      into v_inserted;

    perform public.write_audit(
      'membership.created',
      'membership',
      v_inserted.id::text,
      jsonb_build_object('email', v_inserted.email, 'role', v_inserted.role)
    );

    id := v_inserted.id;
    email := v_inserted.email;
    full_name := v_inserted.full_name;
    role := v_inserted.role;
    status := v_inserted.status;
    created_at := v_inserted.created_at;
    return next;
  end loop;
end;
$$;

revoke execute on function public.create_memberships_batch(jsonb) from public, anon;
grant  execute on function public.create_memberships_batch(jsonb) to authenticated;
