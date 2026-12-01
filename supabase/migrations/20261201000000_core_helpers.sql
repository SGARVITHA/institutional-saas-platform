-- Step 2 / Platform core: helpers
-- Owner: platform core. Do not edit after merge; add a new migration instead.

create extension if not exists pgcrypto with schema extensions;

-- Private schema for helpers. Not exposed through the Supabase REST API.
create schema if not exists app;
grant usage on schema app to authenticated, supabase_auth_admin;

-- Tenant and role come from claims added by the access token hook.
-- They are never taken from the request body, URL or query string.
create or replace function app.tenant_id()
returns uuid
language sql
stable
as $$
  select nullif(auth.jwt() ->> 'tenant_id', '')::uuid
$$;

create or replace function app.user_role()
returns text
language sql
stable
as $$
  select auth.jwt() ->> 'user_role'
$$;

create or replace function app.is_institution_admin()
returns boolean
language sql
stable
as $$
  select coalesce(app.user_role() = 'institution_admin', false)
$$;

create or replace function app.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
