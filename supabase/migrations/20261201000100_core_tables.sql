-- Step 2 / Platform core: tables, row-level security, grants
-- Every table enables row-level security in this same migration.

-- ---------------------------------------------------------------
-- tenants: one row per institution
-- ---------------------------------------------------------------
create table public.tenants (
  id                    uuid primary key default gen_random_uuid(),
  name                  text not null,
  slug                  text not null unique
                          check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  allowed_email_domains text[] not null default '{}',
  status                text not null default 'active'
                          check (status in ('active', 'suspended')),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  created_by            uuid references auth.users (id),
  deleted_at            timestamptz
);

alter table public.tenants enable row level security;

-- Tenant users can read only their own tenant. Creating, editing and
-- suspending tenants is done by Platform Admin endpoints (service role).
create policy tenants_select_own on public.tenants
  for select to authenticated
  using (id = (select app.tenant_id()));

-- ---------------------------------------------------------------
-- platform_admins: our team. Not tenant-owned, no tenant_id.
-- ---------------------------------------------------------------
create table public.platform_admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.platform_admins enable row level security;

-- ---------------------------------------------------------------
-- profiles: one row per person, id = auth user id
-- ---------------------------------------------------------------
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  tenant_id  uuid not null references public.tenants (id),
  full_name  text not null,
  email      text not null check (email = lower(email)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id),
  deleted_at timestamptz
);

create index profiles_tenant_id_idx on public.profiles (tenant_id);

alter table public.profiles enable row level security;

create policy profiles_select_tenant on public.profiles
  for select to authenticated
  using (tenant_id = (select app.tenant_id()));

create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid())
              and tenant_id = (select app.tenant_id()));

create policy profiles_update_admin on public.profiles
  for update to authenticated
  using (tenant_id = (select app.tenant_id())
         and (select app.is_institution_admin()))
  with check (tenant_id = (select app.tenant_id())
              and (select app.is_institution_admin()));

-- ---------------------------------------------------------------
-- memberships: which tenant a user belongs to, and with which role.
-- Beta rule: one user belongs to exactly one tenant.
-- ---------------------------------------------------------------
create table public.memberships (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants (id),
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       text not null
               check (role in ('institution_admin', 'hod', 'faculty',
                               'student', 'placement_officer')),
  status     text not null default 'active'
               check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id),
  deleted_at timestamptz,
  unique (user_id)
);

create index memberships_tenant_id_idx on public.memberships (tenant_id);

alter table public.memberships enable row level security;

create policy memberships_select_tenant on public.memberships
  for select to authenticated
  using (tenant_id = (select app.tenant_id()));

create policy memberships_update_admin on public.memberships
  for update to authenticated
  using (tenant_id = (select app.tenant_id())
         and (select app.is_institution_admin()))
  with check (tenant_id = (select app.tenant_id())
              and (select app.is_institution_admin()));

-- Rows are created only by public.claim_invite().

-- ---------------------------------------------------------------
-- invites: pending, claimed or revoked invitations
-- ---------------------------------------------------------------
create table public.invites (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references public.tenants (id),
  email       text not null check (email = lower(email)),
  role        text not null
                check (role in ('institution_admin', 'hod', 'faculty',
                                'student', 'placement_officer')),
  status      text not null default 'pending'
                check (status in ('pending', 'claimed', 'revoked')),
  -- sha256 hex of the token sent by email. The raw token is never stored.
  token_hash  text not null unique,
  -- CSV row data (full name, roll number, department, batch) for the
  -- institution module to use once the invite is claimed.
  payload     jsonb not null default '{}'::jsonb,
  expires_at  timestamptz not null default now() + interval '7 days',
  claimed_by  uuid references auth.users (id),
  claimed_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references auth.users (id),
  deleted_at  timestamptz
);

create index invites_tenant_id_idx on public.invites (tenant_id);
create unique index invites_one_pending_per_email_idx
  on public.invites (tenant_id, email)
  where status = 'pending' and deleted_at is null;

alter table public.invites enable row level security;

create policy invites_select_admin on public.invites
  for select to authenticated
  using (tenant_id = (select app.tenant_id())
         and (select app.is_institution_admin()));

create policy invites_insert_admin on public.invites
  for insert to authenticated
  with check (tenant_id = (select app.tenant_id())
              and (select app.is_institution_admin())
              and created_by = (select auth.uid()));

create policy invites_update_admin on public.invites
  for update to authenticated
  using (tenant_id = (select app.tenant_id())
         and (select app.is_institution_admin()))
  with check (tenant_id = (select app.tenant_id())
              and (select app.is_institution_admin()));

-- ---------------------------------------------------------------
-- audit_log: append-only record of sensitive actions
-- ---------------------------------------------------------------
create table public.audit_log (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references public.tenants (id),
  actor_id    uuid references auth.users (id),
  actor_role  text,
  action      text not null,
  entity_type text not null,
  entity_id   text,
  metadata    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index audit_log_tenant_created_idx
  on public.audit_log (tenant_id, created_at desc);

alter table public.audit_log enable row level security;

create policy audit_log_select_admin on public.audit_log
  for select to authenticated
  using (tenant_id = (select app.tenant_id())
         and (select app.is_institution_admin()));

-- Writes happen only through public.write_audit() and triggers.

-- ---------------------------------------------------------------
-- access_requests: submissions from the landing page.
-- Not tenant-owned (the tenant does not exist yet). No policies:
-- only Platform Admin endpoints (service role) can read or write.
-- ---------------------------------------------------------------
create table public.access_requests (
  id               uuid primary key default gen_random_uuid(),
  institution_name text not null,
  contact_name     text not null,
  contact_email    text not null check (contact_email = lower(contact_email)),
  contact_role     text,
  approx_size      text,
  message          text,
  status           text not null default 'new'
                     check (status in ('new', 'approved', 'rejected')),
  reviewed_by      uuid references auth.users (id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

alter table public.access_requests enable row level security;

-- ---------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------
create trigger tenants_set_updated_at before update on public.tenants
  for each row execute function app.set_updated_at();
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function app.set_updated_at();
create trigger memberships_set_updated_at before update on public.memberships
  for each row execute function app.set_updated_at();
create trigger invites_set_updated_at before update on public.invites
  for each row execute function app.set_updated_at();
create trigger access_requests_set_updated_at before update on public.access_requests
  for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------
-- Grants: least privilege on top of row-level security
-- ---------------------------------------------------------------
revoke all on public.tenants, public.platform_admins, public.profiles,
              public.memberships, public.invites, public.audit_log,
              public.access_requests
  from anon;

revoke all on public.platform_admins, public.access_requests
  from authenticated;

revoke insert, update, delete on public.tenants from authenticated;

revoke insert, update, delete on public.profiles from authenticated;
grant update (full_name, deleted_at) on public.profiles to authenticated;

revoke insert, update, delete on public.memberships from authenticated;
grant update (role, status, deleted_at) on public.memberships to authenticated;

revoke update, delete on public.invites from authenticated;
grant update (status, expires_at, deleted_at) on public.invites to authenticated;

revoke insert, update, delete on public.audit_log from authenticated;
