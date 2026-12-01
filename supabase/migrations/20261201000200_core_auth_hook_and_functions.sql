-- Step 2 / Platform core: access token hook, invite claim, audit helpers

-- ---------------------------------------------------------------
-- Access token hook
-- Adds two claims to every token: tenant_id and user_role.
-- (Not "role": Supabase reserves that claim for the database role.)
-- Platform admins get user_role = 'platform_admin' and no tenant_id.
-- Suspended memberships and suspended tenants get no claims.
-- Claims update when the token is refreshed.
-- ---------------------------------------------------------------
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
as $$
declare
  claims jsonb := event -> 'claims';
  uid    uuid  := (event ->> 'user_id')::uuid;
  mem    record;
begin
  if exists (select 1 from public.platform_admins where user_id = uid) then
    claims := (claims - 'tenant_id') || jsonb_build_object('user_role', 'platform_admin');
    return jsonb_set(event, '{claims}', claims);
  end if;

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
  else
    claims := (claims - 'tenant_id') - 'user_role';
  end if;

  return jsonb_set(event, '{claims}', claims);
end;
$$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook from authenticated, anon, public;

-- The hook runs as supabase_auth_admin, so it needs to read these tables.
grant select on public.memberships, public.platform_admins, public.tenants
  to supabase_auth_admin;

create policy memberships_select_auth_admin on public.memberships
  as permissive for select to supabase_auth_admin using (true);
create policy tenants_select_auth_admin on public.tenants
  as permissive for select to supabase_auth_admin using (true);
create policy platform_admins_select_auth_admin on public.platform_admins
  as permissive for select to supabase_auth_admin using (true);

-- ---------------------------------------------------------------
-- Audit helper for the API: public.write_audit()
-- Writes an entry for the caller's own tenant.
-- ---------------------------------------------------------------
create or replace function public.write_audit(
  p_action      text,
  p_entity_type text,
  p_entity_id   text  default null,
  p_metadata    jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if app.tenant_id() is null then
    raise exception 'NO_TENANT';
  end if;

  insert into public.audit_log
    (tenant_id, actor_id, actor_role, action, entity_type, entity_id, metadata)
  values
    (app.tenant_id(), auth.uid(), app.user_role(),
     p_action, p_entity_type, p_entity_id, coalesce(p_metadata, '{}'::jsonb));
end;
$$;

revoke execute on function public.write_audit(text, text, text, jsonb) from public, anon;
grant  execute on function public.write_audit(text, text, text, jsonb) to authenticated;

-- ---------------------------------------------------------------
-- Automatic audit of membership and invite changes
-- ---------------------------------------------------------------
create or replace function app.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec_new jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) - 'token_hash' end;
  rec_old jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) - 'token_hash' end;
begin
  insert into public.audit_log
    (tenant_id, actor_id, actor_role, action, entity_type, entity_id, metadata)
  values (
    coalesce((rec_new ->> 'tenant_id')::uuid, (rec_old ->> 'tenant_id')::uuid),
    auth.uid(),
    app.user_role(),
    tg_table_name || '.' || lower(tg_op),
    tg_table_name,
    coalesce(rec_new ->> 'id', rec_old ->> 'id'),
    jsonb_strip_nulls(jsonb_build_object('old', rec_old, 'new', rec_new))
  );
  return null;
end;
$$;

create trigger memberships_audit after insert or update on public.memberships
  for each row execute function app.audit_row_change();
create trigger invites_audit after insert or update on public.invites
  for each row execute function app.audit_row_change();

-- ---------------------------------------------------------------
-- Claim an invite
-- Flow: the invited person signs up or logs in with Supabase Auth,
-- verifies their email, then calls this function with the token from
-- the invite link. The client must refresh the session afterwards so
-- the new tenant_id and user_role claims appear in the token.
--
-- Errors (message text is the error code the API maps):
--   NOT_AUTHENTICATED, EMAIL_NOT_VERIFIED, INVITE_INVALID,
--   INVITE_EMAIL_MISMATCH, TENANT_UNAVAILABLE,
--   EMAIL_DOMAIN_NOT_ALLOWED, ALREADY_MEMBER
-- ---------------------------------------------------------------
create or replace function public.claim_invite(p_token text, p_full_name text default null)
returns table (out_tenant_id uuid, out_role text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  u   record;
  inv record;
  ten record;
  dom text;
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

  if exists (select 1 from public.memberships m where m.user_id = uid) then
    raise exception 'ALREADY_MEMBER';
  end if;

  insert into public.profiles (id, tenant_id, full_name, email, created_by)
  values (
    uid,
    inv.tenant_id,
    coalesce(nullif(trim(p_full_name), ''),
             nullif(inv.payload ->> 'fullName', ''),
             split_part(inv.email, '@', 1)),
    lower(u.email),
    uid
  );

  insert into public.memberships (tenant_id, user_id, role, created_by)
  values (inv.tenant_id, uid, inv.role, uid);

  update public.invites
     set status = 'claimed', claimed_by = uid, claimed_at = now()
   where id = inv.id;

  return query select inv.tenant_id, inv.role;
end;
$$;

revoke execute on function public.claim_invite(text, text) from public, anon;
grant  execute on function public.claim_invite(text, text) to authenticated;
