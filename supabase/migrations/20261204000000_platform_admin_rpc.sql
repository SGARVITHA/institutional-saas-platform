-- Step 8: Platform Admin atomic tenant creation RPC & persistent rate-limit store

-- 1. Atomic tenant + first institution_admin invite + audit log creation
-- Callable only by service_role (from apps/api/src/modules/admin/adminClient.ts).
create or replace function public.create_tenant_with_admin_invite(
  p_actor_id              uuid,
  p_name                  text,
  p_slug                  text,
  p_allowed_email_domains text[],
  p_admin_name            text,
  p_admin_email           text,
  p_token_hash            text
)
returns table (
  tenant_id uuid,
  invite_id uuid,
  slug      text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant_id    uuid;
  v_invite_id    uuid;
  v_norm_name    text := trim(coalesce(p_name, ''));
  v_norm_slug    text := lower(trim(coalesce(p_slug, '')));
  v_norm_admin   text := trim(coalesce(p_admin_name, ''));
  v_norm_email   text := lower(trim(coalesce(p_admin_email, '')));
  v_norm_hash    text := lower(trim(coalesce(p_token_hash, '')));
  v_domains      text[];
  v_admin_domain text;
begin
  if p_actor_id is null or not exists (
    select 1 from public.platform_admins pa where pa.user_id = p_actor_id
  ) then
    raise exception 'FORBIDDEN';
  end if;

  if char_length(v_norm_name) < 2 or char_length(v_norm_name) > 150 then
    raise exception 'INVALID_INPUT:tenant name must be between 2 and 150 characters';
  end if;

  if v_norm_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
   or char_length(v_norm_slug) < 2
   or char_length(v_norm_slug) > 60 then
    raise exception 'INVALID_INPUT:slug must be 2-60 lowercase alphanumeric or hyphen characters';
  end if;

  if char_length(v_norm_admin) < 2 or char_length(v_norm_admin) > 120 then
    raise exception 'INVALID_INPUT:admin name must be between 2 and 120 characters';
  end if;

  if v_norm_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'INVALID_INPUT:invalid admin email';
  end if;

  if v_norm_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'INVALID_INPUT:invalid token hash';
  end if;

  select coalesce(array_agg(distinct lower(trim(d))), '{}')
    into v_domains
    from unnest(coalesce(p_allowed_email_domains, '{}')) as d
   where trim(d) <> '';

  v_admin_domain := split_part(v_norm_email, '@', 2);
  if cardinality(v_domains) > 0 and not (v_admin_domain = any (v_domains)) then
    raise exception 'EMAIL_DOMAIN_NOT_ALLOWED';
  end if;

  insert into public.tenants (name, slug, allowed_email_domains, status, created_by)
  values (v_norm_name, v_norm_slug, v_domains, 'active', p_actor_id)
  returning id into v_tenant_id;

  insert into public.invites (
    tenant_id,
    email,
    role,
    token_hash,
    payload,
    status,
    expires_at,
    created_by
  )
  values (
    v_tenant_id,
    v_norm_email,
    'institution_admin',
    v_norm_hash,
    jsonb_build_object('fullName', v_norm_admin),
    'pending',
    now() + interval '7 days',
    p_actor_id
  )
  returning id into v_invite_id;

  insert into public.audit_log (
    tenant_id,
    actor_id,
    actor_role,
    action,
    entity_type,
    entity_id,
    metadata
  )
  values (
    v_tenant_id,
    p_actor_id,
    'platform_admin',
    'tenant.created',
    'tenant',
    v_tenant_id::text,
    jsonb_build_object(
      'name', v_norm_name,
      'slug', v_norm_slug,
      'adminEmail', v_norm_email
    )
  );

  return query select v_tenant_id, v_invite_id, v_norm_slug;
end;
$$;

revoke all on function public.create_tenant_with_admin_invite(
  uuid, text, text, text[], text, text, text
) from public, anon, authenticated;
grant execute on function public.create_tenant_with_admin_invite(
  uuid, text, text, text[], text, text, text
) to service_role;

-- 2. Persistent IP rate-limiting table + atomic check function for public endpoints
create table if not exists public.public_rate_limits (
  key          text primary key,
  count        integer not null default 1,
  window_start timestamptz not null default now()
);

alter table public.public_rate_limits enable row level security;
-- No policies: only accessible via service_role / SECURITY DEFINER RPC.

create or replace function public.check_public_rate_limit(
  p_key            text,
  p_max_requests   integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now   timestamptz := now();
  v_key   text := trim(coalesce(p_key, ''));
  v_count integer;
begin
  if v_key = '' then
    raise exception 'INVALID_INPUT:rate limit key is required';
  end if;

  if p_max_requests is null or p_max_requests <= 0 then
    raise exception 'INVALID_INPUT:p_max_requests must be greater than 0';
  end if;

  if p_window_seconds is null or p_window_seconds <= 0 then
    raise exception 'INVALID_INPUT:p_window_seconds must be greater than 0';
  end if;

  insert into public.public_rate_limits (key, count, window_start)
  values (v_key, 1, v_now)
  on conflict (key) do update
    set count = case
          when public.public_rate_limits.window_start + make_interval(secs => p_window_seconds) <= v_now
            then 1
          else public.public_rate_limits.count + 1
        end,
        window_start = case
          when public.public_rate_limits.window_start + make_interval(secs => p_window_seconds) <= v_now
            then v_now
          else public.public_rate_limits.window_start
        end
  returning count into v_count;

  return v_count <= p_max_requests;
end;
$$;

revoke all on function public.check_public_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.check_public_rate_limit(text, integer, integer)
  to service_role;

-- 3. Atomic tenant status update + audit log creation
create or replace function public.update_tenant_status_with_audit(
  p_actor_id  uuid,
  p_tenant_id uuid,
  p_status    text
)
returns table (
  id     uuid,
  name   text,
  slug   text,
  status text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant record;
begin
  if p_actor_id is null or not exists (
    select 1 from public.platform_admins pa where pa.user_id = p_actor_id
  ) then
    raise exception 'FORBIDDEN';
  end if;

  if p_status is null or p_status not in ('active', 'suspended') then
    raise exception 'INVALID_INPUT:status must be active or suspended';
  end if;

  update public.tenants t
     set status = p_status
   where t.id = p_tenant_id
     and t.deleted_at is null
   returning t.id, t.name, t.slug, t.status
    into v_tenant;

  if not found then
    raise exception 'NOT_FOUND';
  end if;

  insert into public.audit_log (
    tenant_id,
    actor_id,
    actor_role,
    action,
    entity_type,
    entity_id,
    metadata
  )
  values (
    v_tenant.id,
    p_actor_id,
    'platform_admin',
    case when p_status = 'suspended' then 'tenant.suspended' else 'tenant.reactivated' end,
    'tenant',
    v_tenant.id::text,
    jsonb_build_object('status', p_status)
  );

  return query select v_tenant.id, v_tenant.name, v_tenant.slug, v_tenant.status;
end;
$$;

revoke all on function public.update_tenant_status_with_audit(uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.update_tenant_status_with_audit(uuid, uuid, text)
  to service_role;
