-- Institutional Operations & Student Activities
-- Adapted for CampusOps platform core (uses public.tenants(id) and app.tenant_id()).
-- Every table enables row-level security in this same migration.
-- Idempotent: safe to run on a shared database where teammate tables/columns may already exist.

begin;

-- ----------------------------------------------------------------------------
-- 1. Cross-tenant parent verification helper
-- ----------------------------------------------------------------------------
-- Prevents any child row from referencing a parent record in a different tenant.
create or replace function app.verify_parent_tenant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parent_tenant_id uuid;
  v_parent_table     text := tg_argv[0];
  v_fk_column        text := tg_argv[1];
  v_fk_value         uuid;
begin
  v_fk_value := nullif(to_jsonb(new) ->> v_fk_column, '')::uuid;

  if v_fk_value is null then
    return new;
  end if;

  execute format('select tenant_id from public.%I where id = $1', v_parent_table)
    into v_parent_tenant_id
    using v_fk_value;

  if v_parent_tenant_id is not null and v_parent_tenant_id is distinct from new.tenant_id then
    raise exception 'Cross-tenant reference violation on %.%: referenced % record belongs to another tenant',
      tg_table_name, v_fk_column, v_parent_table
      using errcode = 'foreign_key_violation';
  end if;

  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. Domain Tables, Column Reconciliation, Indexes, and Triggers
-- ----------------------------------------------------------------------------

-- 2.1 departments
create table if not exists public.departments (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references public.tenants (id) on delete cascade,
  name        text not null,
  code        text not null,
  hod_user_id uuid,
  created_at  timestamptz not null default now(),
  constraint departments_tenant_code_unique unique (tenant_id, code),
  constraint departments_tenant_name_unique unique (tenant_id, name)
);

alter table public.departments add column if not exists tenant_id uuid references public.tenants (id) on delete cascade;
alter table public.departments add column if not exists name text;
alter table public.departments add column if not exists code text;
alter table public.departments add column if not exists hod_user_id uuid;
alter table public.departments add column if not exists created_at timestamptz not null default now();

create index if not exists idx_departments_tenant_id on public.departments using btree (tenant_id);
create unique index if not exists departments_tenant_code_unique on public.departments (tenant_id, code);
create unique index if not exists departments_tenant_name_unique on public.departments (tenant_id, name);

-- 2.2 programs
create table if not exists public.programs (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null references public.tenants (id) on delete cascade,
  department_id  uuid not null references public.departments (id) on delete restrict,
  name           text not null,
  degree_type    text not null,
  duration_years smallint not null check (duration_years > 0 and duration_years <= 10),
  constraint programs_tenant_dept_name_unique unique (tenant_id, department_id, name)
);

alter table public.programs add column if not exists tenant_id uuid references public.tenants (id) on delete cascade;
alter table public.programs add column if not exists department_id uuid references public.departments (id) on delete restrict;
alter table public.programs add column if not exists name text;
alter table public.programs add column if not exists degree_type text;
alter table public.programs add column if not exists duration_years smallint;

create index if not exists idx_programs_tenant_id on public.programs using btree (tenant_id);
create index if not exists idx_programs_tenant_department on public.programs using btree (tenant_id, department_id);
create unique index if not exists programs_tenant_dept_name_unique on public.programs (tenant_id, department_id, name);

drop trigger if exists trg_programs_verify_department_tenant on public.programs;
create trigger trg_programs_verify_department_tenant
  before insert or update of tenant_id, department_id on public.programs
  for each row
  execute function app.verify_parent_tenant('departments', 'department_id');

-- 2.3 batches
create table if not exists public.batches (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references public.tenants (id) on delete cascade,
  program_id    uuid not null references public.programs (id) on delete restrict,
  name          text not null,
  academic_year text not null,
  semester      smallint not null check (semester >= 1 and semester <= 12),
  section       text not null,
  constraint batches_tenant_program_cohort_unique unique (tenant_id, program_id, academic_year, semester, section)
);

alter table public.batches add column if not exists tenant_id uuid references public.tenants (id) on delete cascade;
alter table public.batches add column if not exists program_id uuid references public.programs (id) on delete restrict;
alter table public.batches add column if not exists name text;
alter table public.batches add column if not exists academic_year text;
alter table public.batches add column if not exists semester smallint;
alter table public.batches add column if not exists section text;

create index if not exists idx_batches_tenant_id on public.batches using btree (tenant_id);
create index if not exists idx_batches_tenant_program on public.batches using btree (tenant_id, program_id);
create unique index if not exists batches_tenant_program_cohort_unique on public.batches (tenant_id, program_id, academic_year, semester, section);

drop trigger if exists trg_batches_verify_program_tenant on public.batches;
create trigger trg_batches_verify_program_tenant
  before insert or update of tenant_id, program_id on public.batches
  for each row
  execute function app.verify_parent_tenant('programs', 'program_id');

-- 2.4 courses
create table if not exists public.courses (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references public.tenants (id) on delete cascade,
  department_id uuid not null references public.departments (id) on delete restrict,
  code          text not null,
  title         text not null,
  semester      smallint not null check (semester >= 1 and semester <= 12),
  credits       numeric(3,1) not null check (credits > 0),
  constraint courses_tenant_code_unique unique (tenant_id, code)
);

alter table public.courses add column if not exists tenant_id uuid references public.tenants (id) on delete cascade;
alter table public.courses add column if not exists department_id uuid references public.departments (id) on delete restrict;
alter table public.courses add column if not exists code text;
alter table public.courses add column if not exists title text;
alter table public.courses add column if not exists semester smallint;
alter table public.courses add column if not exists credits numeric(3,1);

create index if not exists idx_courses_tenant_id on public.courses using btree (tenant_id);
create index if not exists idx_courses_tenant_department on public.courses using btree (tenant_id, department_id);
create unique index if not exists courses_tenant_code_unique on public.courses (tenant_id, code);

drop trigger if exists trg_courses_verify_department_tenant on public.courses;
create trigger trg_courses_verify_department_tenant
  before insert or update of tenant_id, department_id on public.courses
  for each row
  execute function app.verify_parent_tenant('departments', 'department_id');

-- 2.5 student_enrollments
create table if not exists public.student_enrollments (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants (id) on delete cascade,
  student_user_id uuid not null,
  batch_id        uuid not null references public.batches (id) on delete restrict,
  roll_number     text not null,
  cgpa            numeric(4,2) check (cgpa is null or (cgpa >= 0.00 and cgpa <= 10.00)),
  created_at      timestamptz not null default now(),
  constraint student_enrollments_tenant_roll_unique unique (tenant_id, roll_number),
  constraint student_enrollments_tenant_student_batch_unique unique (tenant_id, student_user_id, batch_id)
);

alter table public.student_enrollments add column if not exists tenant_id uuid references public.tenants (id) on delete cascade;
alter table public.student_enrollments add column if not exists student_user_id uuid;
alter table public.student_enrollments add column if not exists batch_id uuid references public.batches (id) on delete restrict;
alter table public.student_enrollments add column if not exists roll_number text;
alter table public.student_enrollments add column if not exists cgpa numeric(4,2);
alter table public.student_enrollments add column if not exists created_at timestamptz not null default now();

-- Reconcile if a teammate created student_enrollments with user_id or student_id NOT NULL
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'student_enrollments' and column_name = 'user_id'
  ) then
    alter table public.student_enrollments alter column user_id drop not null;
    update public.student_enrollments
       set student_user_id = user_id
     where student_user_id is null and user_id is not null;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'student_enrollments' and column_name = 'student_id'
  ) then
    alter table public.student_enrollments alter column student_id drop not null;
    update public.student_enrollments
       set student_user_id = student_id
     where student_user_id is null and student_id is not null;
  end if;
end $$;

create index if not exists idx_student_enrollments_tenant_id on public.student_enrollments using btree (tenant_id);
create index if not exists idx_student_enrollments_tenant_batch on public.student_enrollments using btree (tenant_id, batch_id);
create index if not exists idx_student_enrollments_tenant_student on public.student_enrollments using btree (tenant_id, student_user_id);
create unique index if not exists student_enrollments_tenant_roll_unique on public.student_enrollments (tenant_id, roll_number);
create unique index if not exists student_enrollments_tenant_student_batch_unique on public.student_enrollments (tenant_id, student_user_id, batch_id);

drop trigger if exists trg_student_enrollments_verify_batch_tenant on public.student_enrollments;
create trigger trg_student_enrollments_verify_batch_tenant
  before insert or update of tenant_id, batch_id on public.student_enrollments
  for each row
  execute function app.verify_parent_tenant('batches', 'batch_id');

-- 2.6 academic_terms
create table if not exists public.academic_terms (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants (id) on delete cascade,
  name       text not null,
  start_date date not null,
  end_date   date not null,
  is_active  boolean not null default false,
  created_at timestamptz not null default now(),
  constraint academic_terms_date_range check (end_date >= start_date),
  constraint academic_terms_tenant_name_unique unique (tenant_id, name)
);

alter table public.academic_terms add column if not exists tenant_id uuid references public.tenants (id) on delete cascade;
alter table public.academic_terms add column if not exists name text;
alter table public.academic_terms add column if not exists start_date date;
alter table public.academic_terms add column if not exists end_date date;
alter table public.academic_terms add column if not exists is_active boolean not null default false;
alter table public.academic_terms add column if not exists created_at timestamptz not null default now();

create index if not exists idx_academic_terms_tenant_id on public.academic_terms using btree (tenant_id);
create unique index if not exists academic_terms_tenant_name_unique on public.academic_terms (tenant_id, name);
create unique index if not exists idx_academic_terms_one_active_per_tenant
  on public.academic_terms using btree (tenant_id)
  where is_active = true;

-- 2.7 holidays
create table if not exists public.holidays (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references public.tenants (id) on delete cascade,
  term_id      uuid not null references public.academic_terms (id) on delete cascade,
  holiday_date date not null,
  title        text not null,
  constraint holidays_tenant_term_date_title_unique unique (tenant_id, term_id, holiday_date, title)
);

alter table public.holidays add column if not exists tenant_id uuid references public.tenants (id) on delete cascade;
alter table public.holidays add column if not exists term_id uuid references public.academic_terms (id) on delete cascade;
alter table public.holidays add column if not exists holiday_date date;
alter table public.holidays add column if not exists title text;

create index if not exists idx_holidays_tenant_id on public.holidays using btree (tenant_id);
create index if not exists idx_holidays_tenant_term on public.holidays using btree (tenant_id, term_id);
create unique index if not exists holidays_tenant_term_date_title_unique on public.holidays (tenant_id, term_id, holiday_date, title);

drop trigger if exists trg_holidays_verify_term_tenant on public.holidays;
create trigger trg_holidays_verify_term_tenant
  before insert or update of tenant_id, term_id on public.holidays
  for each row
  execute function app.verify_parent_tenant('academic_terms', 'term_id');

-- 2.8 clubs
create table if not exists public.clubs (
  id                     uuid primary key default gen_random_uuid(),
  tenant_id              uuid not null references public.tenants (id) on delete cascade,
  name                   text not null,
  category               text not null default 'Technical'
                           constraint clubs_category_check check (category in (
                             'Technical', 'technical',
                             'Cultural', 'cultural',
                             'Sports', 'sports',
                             'Professional Societies', 'professional_societies',
                             'Academic', 'academic',
                             'Social', 'social',
                             'Other', 'other'
                           )),
  description            text,
  banner_url             text,
  faculty_coordinator_id uuid,
  is_active              boolean not null default true,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  constraint clubs_tenant_name_unique unique (tenant_id, name)
);

alter table public.clubs add column if not exists tenant_id uuid references public.tenants (id) on delete cascade;
alter table public.clubs add column if not exists name text;
alter table public.clubs add column if not exists category text not null default 'Technical';
alter table public.clubs add column if not exists description text;
alter table public.clubs add column if not exists banner_url text;
alter table public.clubs add column if not exists faculty_coordinator_id uuid;
alter table public.clubs add column if not exists is_active boolean not null default true;
alter table public.clubs add column if not exists created_at timestamptz not null default now();
alter table public.clubs add column if not exists updated_at timestamptz not null default now();

-- Drop any pre-existing CHECK constraint referencing category on public.clubs
do $$
declare
  v_con_name text;
begin
  for v_con_name in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'clubs'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%category%'
  loop
    execute format('alter table public.clubs drop constraint if exists %I', v_con_name);
  end loop;
end $$;

alter table public.clubs
  add constraint clubs_category_check check (category in (
    'Technical', 'technical',
    'Cultural', 'cultural',
    'Sports', 'sports',
    'Professional Societies', 'professional_societies',
    'Academic', 'academic',
    'Social', 'social',
    'Other', 'other'
  ));

create index if not exists idx_clubs_tenant_id on public.clubs using btree (tenant_id);
create unique index if not exists clubs_tenant_name_unique on public.clubs (tenant_id, name);

drop trigger if exists clubs_set_updated_at on public.clubs;
create trigger clubs_set_updated_at
  before update on public.clubs
  for each row
  execute function app.set_updated_at();

-- 2.9 club_memberships
create table if not exists public.club_memberships (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants (id) on delete cascade,
  club_id         uuid not null references public.clubs (id) on delete cascade,
  student_user_id uuid not null,
  role            text not null default 'member' check (role in ('member', 'vice_president', 'president')),
  status          text not null default 'pending' check (status in ('pending', 'active')),
  joined_at       timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint club_memberships_tenant_club_student_unique unique (tenant_id, club_id, student_user_id)
);

alter table public.club_memberships add column if not exists tenant_id uuid references public.tenants (id) on delete cascade;
alter table public.club_memberships add column if not exists club_id uuid references public.clubs (id) on delete cascade;
alter table public.club_memberships add column if not exists student_user_id uuid;
alter table public.club_memberships add column if not exists role text not null default 'member';
alter table public.club_memberships add column if not exists status text not null default 'pending';
alter table public.club_memberships add column if not exists joined_at timestamptz not null default now();
alter table public.club_memberships add column if not exists created_at timestamptz not null default now();
alter table public.club_memberships add column if not exists updated_at timestamptz not null default now();

-- Reconcile if a teammate created club_memberships with user_id or student_id NOT NULL
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'club_memberships' and column_name = 'user_id'
  ) then
    alter table public.club_memberships alter column user_id drop not null;
    update public.club_memberships
       set student_user_id = user_id
     where student_user_id is null and user_id is not null;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'club_memberships' and column_name = 'student_id'
  ) then
    alter table public.club_memberships alter column student_id drop not null;
    update public.club_memberships
       set student_user_id = student_id
     where student_user_id is null and student_id is not null;
  end if;
end $$;

create or replace function app.sync_club_membership_student_ids()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.student_user_id is not null and new.student_id is null then
    if exists (select 1 from auth.users where id = new.student_user_id) then
      new.student_id := new.student_user_id;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_club_memberships_sync_student_id on public.club_memberships;
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'club_memberships' and column_name = 'student_id'
  ) then
    create trigger trg_club_memberships_sync_student_id
      before insert or update of student_user_id on public.club_memberships
      for each row
      execute function app.sync_club_membership_student_ids();
  end if;
end $$;

create index if not exists idx_club_memberships_tenant_id on public.club_memberships using btree (tenant_id);
create index if not exists idx_club_memberships_tenant_club on public.club_memberships using btree (tenant_id, club_id);
create index if not exists idx_club_memberships_tenant_student on public.club_memberships using btree (tenant_id, student_user_id);
create unique index if not exists club_memberships_tenant_club_student_unique on public.club_memberships (tenant_id, club_id, student_user_id);

drop trigger if exists trg_club_memberships_verify_club_tenant on public.club_memberships;
create trigger trg_club_memberships_verify_club_tenant
  before insert or update of tenant_id, club_id on public.club_memberships
  for each row
  execute function app.verify_parent_tenant('clubs', 'club_id');

-- 2.10 student_activity_logs
create table if not exists public.student_activity_logs (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants (id) on delete cascade,
  student_user_id uuid not null,
  club_id         uuid references public.clubs (id) on delete set null,
  title           text not null,
  activity_type   text not null check (activity_type in ('Workshop', 'Hackathon', 'Seminar', 'Volunteering')),
  activity_date   date not null,
  verified_by     uuid,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table public.student_activity_logs add column if not exists tenant_id uuid references public.tenants (id) on delete cascade;
alter table public.student_activity_logs add column if not exists student_user_id uuid;
alter table public.student_activity_logs add column if not exists club_id uuid references public.clubs (id) on delete set null;
alter table public.student_activity_logs add column if not exists title text;
alter table public.student_activity_logs add column if not exists activity_type text;
alter table public.student_activity_logs add column if not exists activity_date date;
alter table public.student_activity_logs add column if not exists verified_by uuid;
alter table public.student_activity_logs add column if not exists created_at timestamptz not null default now();
alter table public.student_activity_logs add column if not exists updated_at timestamptz not null default now();

-- Reconcile if a teammate created student_activity_logs with user_id or student_id NOT NULL
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'student_activity_logs' and column_name = 'user_id'
  ) then
    alter table public.student_activity_logs alter column user_id drop not null;
    update public.student_activity_logs
       set student_user_id = user_id
     where student_user_id is null and user_id is not null;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'student_activity_logs' and column_name = 'student_id'
  ) then
    alter table public.student_activity_logs alter column student_id drop not null;
    update public.student_activity_logs
       set student_user_id = student_id
     where student_user_id is null and student_id is not null;
  end if;
end $$;

create index if not exists idx_student_activity_logs_tenant_id on public.student_activity_logs using btree (tenant_id);
create index if not exists idx_student_activity_logs_tenant_student on public.student_activity_logs using btree (tenant_id, student_user_id);
create index if not exists idx_student_activity_logs_tenant_club on public.student_activity_logs using btree (tenant_id, club_id);

drop trigger if exists trg_student_activity_logs_verify_club_tenant on public.student_activity_logs;
create trigger trg_student_activity_logs_verify_club_tenant
  before insert or update of tenant_id, club_id on public.student_activity_logs
  for each row
  execute function app.verify_parent_tenant('clubs', 'club_id');

-- ----------------------------------------------------------------------------
-- 3. Row Level Security (RLS) — Explicit Policies per Operation
-- ----------------------------------------------------------------------------

-- 3.1 departments
alter table public.departments enable row level security;

drop policy if exists departments_select_own_tenant on public.departments;
create policy departments_select_own_tenant
  on public.departments for select to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists departments_insert_own_tenant on public.departments;
create policy departments_insert_own_tenant
  on public.departments for insert to authenticated
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists departments_update_own_tenant on public.departments;
create policy departments_update_own_tenant
  on public.departments for update to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()))
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists departments_delete_own_tenant on public.departments;
create policy departments_delete_own_tenant
  on public.departments for delete to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

-- 3.2 programs
alter table public.programs enable row level security;

drop policy if exists programs_select_own_tenant on public.programs;
create policy programs_select_own_tenant
  on public.programs for select to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists programs_insert_own_tenant on public.programs;
create policy programs_insert_own_tenant
  on public.programs for insert to authenticated
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists programs_update_own_tenant on public.programs;
create policy programs_update_own_tenant
  on public.programs for update to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()))
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists programs_delete_own_tenant on public.programs;
create policy programs_delete_own_tenant
  on public.programs for delete to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

-- 3.3 batches
alter table public.batches enable row level security;

drop policy if exists batches_select_own_tenant on public.batches;
create policy batches_select_own_tenant
  on public.batches for select to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists batches_insert_own_tenant on public.batches;
create policy batches_insert_own_tenant
  on public.batches for insert to authenticated
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists batches_update_own_tenant on public.batches;
create policy batches_update_own_tenant
  on public.batches for update to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()))
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists batches_delete_own_tenant on public.batches;
create policy batches_delete_own_tenant
  on public.batches for delete to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

-- 3.4 courses
alter table public.courses enable row level security;

drop policy if exists courses_select_own_tenant on public.courses;
create policy courses_select_own_tenant
  on public.courses for select to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists courses_insert_own_tenant on public.courses;
create policy courses_insert_own_tenant
  on public.courses for insert to authenticated
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists courses_update_own_tenant on public.courses;
create policy courses_update_own_tenant
  on public.courses for update to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()))
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists courses_delete_own_tenant on public.courses;
create policy courses_delete_own_tenant
  on public.courses for delete to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

-- 3.5 student_enrollments
alter table public.student_enrollments enable row level security;

drop policy if exists student_enrollments_select_own_tenant on public.student_enrollments;
create policy student_enrollments_select_own_tenant
  on public.student_enrollments for select to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists student_enrollments_insert_own_tenant on public.student_enrollments;
create policy student_enrollments_insert_own_tenant
  on public.student_enrollments for insert to authenticated
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists student_enrollments_update_own_tenant on public.student_enrollments;
create policy student_enrollments_update_own_tenant
  on public.student_enrollments for update to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()))
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists student_enrollments_delete_own_tenant on public.student_enrollments;
create policy student_enrollments_delete_own_tenant
  on public.student_enrollments for delete to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

-- 3.6 academic_terms
alter table public.academic_terms enable row level security;

drop policy if exists academic_terms_select_own_tenant on public.academic_terms;
create policy academic_terms_select_own_tenant
  on public.academic_terms for select to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists academic_terms_insert_own_tenant on public.academic_terms;
create policy academic_terms_insert_own_tenant
  on public.academic_terms for insert to authenticated
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists academic_terms_update_own_tenant on public.academic_terms;
create policy academic_terms_update_own_tenant
  on public.academic_terms for update to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()))
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists academic_terms_delete_own_tenant on public.academic_terms;
create policy academic_terms_delete_own_tenant
  on public.academic_terms for delete to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

-- 3.7 holidays
alter table public.holidays enable row level security;

drop policy if exists holidays_select_own_tenant on public.holidays;
create policy holidays_select_own_tenant
  on public.holidays for select to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists holidays_insert_own_tenant on public.holidays;
create policy holidays_insert_own_tenant
  on public.holidays for insert to authenticated
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists holidays_update_own_tenant on public.holidays;
create policy holidays_update_own_tenant
  on public.holidays for update to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()))
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists holidays_delete_own_tenant on public.holidays;
create policy holidays_delete_own_tenant
  on public.holidays for delete to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

-- 3.8 clubs
alter table public.clubs enable row level security;

drop policy if exists clubs_select_own_tenant on public.clubs;
create policy clubs_select_own_tenant
  on public.clubs for select to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists clubs_insert_own_tenant on public.clubs;
create policy clubs_insert_own_tenant
  on public.clubs for insert to authenticated
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists clubs_update_own_tenant on public.clubs;
create policy clubs_update_own_tenant
  on public.clubs for update to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()))
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists clubs_delete_own_tenant on public.clubs;
create policy clubs_delete_own_tenant
  on public.clubs for delete to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

-- 3.9 club_memberships
alter table public.club_memberships enable row level security;

drop policy if exists club_memberships_select_own_tenant on public.club_memberships;
create policy club_memberships_select_own_tenant
  on public.club_memberships for select to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists club_memberships_insert_own_tenant on public.club_memberships;
create policy club_memberships_insert_own_tenant
  on public.club_memberships for insert to authenticated
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists club_memberships_update_own_tenant on public.club_memberships;
create policy club_memberships_update_own_tenant
  on public.club_memberships for update to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()))
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists club_memberships_delete_own_tenant on public.club_memberships;
create policy club_memberships_delete_own_tenant
  on public.club_memberships for delete to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

-- 3.10 student_activity_logs
alter table public.student_activity_logs enable row level security;

drop policy if exists student_activity_logs_select_own_tenant on public.student_activity_logs;
create policy student_activity_logs_select_own_tenant
  on public.student_activity_logs for select to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists student_activity_logs_insert_own_tenant on public.student_activity_logs;
create policy student_activity_logs_insert_own_tenant
  on public.student_activity_logs for insert to authenticated
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists student_activity_logs_update_own_tenant on public.student_activity_logs;
create policy student_activity_logs_update_own_tenant
  on public.student_activity_logs for update to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()))
  with check ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

drop policy if exists student_activity_logs_delete_own_tenant on public.student_activity_logs;
create policy student_activity_logs_delete_own_tenant
  on public.student_activity_logs for delete to authenticated
  using ((select app.tenant_id()) is not null and tenant_id = (select app.tenant_id()));

-- ----------------------------------------------------------------------------
-- 4. Grants: least privilege on top of row-level security
-- ----------------------------------------------------------------------------
revoke all on public.departments, public.programs, public.batches,
              public.courses, public.student_enrollments, public.academic_terms,
              public.holidays, public.clubs, public.club_memberships,
              public.student_activity_logs
  from anon;

grant select, insert, update, delete on
  public.departments, public.programs, public.batches,
  public.courses, public.student_enrollments, public.academic_terms,
  public.holidays, public.clubs, public.club_memberships,
  public.student_activity_logs
  to authenticated;

commit;
