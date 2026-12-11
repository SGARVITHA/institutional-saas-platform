-- ============================================================================
-- CampusOps Placements Module — Schema, RLS Policies, Grants & Audit Triggers
-- Safe incremental migration: does NOT modify or drop existing core tables.
-- Reuses: public.tenants, auth.users, public.people, app.tenant_id(),
--         app.user_role(), app.set_updated_at(), app.audit_row_change().
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. placement_student_profiles
--    Placement readiness & academic criteria per existing student membership.
--    Display names always come from public.people (never duplicated here).
-- ----------------------------------------------------------------------------
create table public.placement_student_profiles (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null default app.tenant_id() references public.tenants (id),
  user_id           uuid not null references auth.users (id) on delete cascade,
  roll_number       text not null,
  department        text not null,
  program           text not null,
  batch             text not null,
  graduation_year   integer not null check (graduation_year >= 2000 and graduation_year <= 2100),
  cgpa              numeric(4, 2) not null check (cgpa >= 0 and cgpa <= 10),
  active_backlogs   integer not null default 0 check (active_backlogs >= 0),
  academic_standing text not null default 'good' check (academic_standing in ('good', 'probation')),
  resume_url        text,
  created_by        uuid references auth.users (id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (tenant_id, user_id)
);

create index placement_student_profiles_tenant_dept_idx
  on public.placement_student_profiles (tenant_id, department);
create index placement_student_profiles_tenant_user_idx
  on public.placement_student_profiles (tenant_id, user_id);

alter table public.placement_student_profiles enable row level security;

create policy placement_student_profiles_select on public.placement_student_profiles
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      user_id = (select auth.uid())
      or (select app.user_role()) in ('placement_officer', 'institution_admin', 'hod')
    )
  );

create policy placement_student_profiles_officer_insert on public.placement_student_profiles
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

create policy placement_student_profiles_officer_update on public.placement_student_profiles
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

create policy placement_student_profiles_student_update_resume on public.placement_student_profiles
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) = 'student'
    and user_id = (select auth.uid())
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) = 'student'
    and user_id = (select auth.uid())
  );

create policy placement_student_profiles_officer_delete on public.placement_student_profiles
  for delete to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

-- Prevent students from altering officer-controlled academic fields on their profile row
create or replace function app.guard_student_placement_profile_update()
returns trigger
language plpgsql
as $$
begin
  if app.user_role() = 'student' then
    if new.tenant_id is distinct from old.tenant_id
       or new.user_id is distinct from old.user_id
       or new.roll_number is distinct from old.roll_number
       or new.department is distinct from old.department
       or new.program is distinct from old.program
       or new.batch is distinct from old.batch
       or new.graduation_year is distinct from old.graduation_year
       or new.cgpa is distinct from old.cgpa
       or new.active_backlogs is distinct from old.active_backlogs
       or new.academic_standing is distinct from old.academic_standing then
      raise exception 'Students may only update resume_url' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger placement_student_profiles_guard_student
  before update on public.placement_student_profiles
  for each row execute function app.guard_student_placement_profile_update();

create trigger placement_student_profiles_set_updated_at
  before update on public.placement_student_profiles
  for each row execute function app.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. placement_companies
-- ----------------------------------------------------------------------------
create table public.placement_companies (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null default app.tenant_id() references public.tenants (id),
  name              text not null,
  industry          text not null,
  location          text not null,
  website           text,
  tier              text not null default 'standard'
                      check (tier in ('dream', 'super_dream', 'core', 'standard')),
  package_range_lpa text,
  contact_name      text not null,
  contact_email     text not null,
  contact_phone     text,
  status            text not null default 'active'
                      check (status in ('active', 'inactive', 'blacklisted')),
  notes             text,
  created_by        uuid references auth.users (id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index placement_companies_tenant_status_idx
  on public.placement_companies (tenant_id, status);
create index placement_companies_tenant_name_idx
  on public.placement_companies (tenant_id, name);

alter table public.placement_companies enable row level security;

create policy placement_companies_select on public.placement_companies
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      (select app.user_role()) in ('placement_officer', 'institution_admin', 'hod', 'faculty')
      or status = 'active'
    )
  );

create policy placement_companies_officer_insert on public.placement_companies
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

create policy placement_companies_officer_update on public.placement_companies
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

create policy placement_companies_officer_delete on public.placement_companies
  for delete to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

create trigger placement_companies_set_updated_at
  before update on public.placement_companies
  for each row execute function app.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. placement_drives
-- ----------------------------------------------------------------------------
create table public.placement_drives (
  id                   uuid primary key default gen_random_uuid(),
  tenant_id            uuid not null default app.tenant_id() references public.tenants (id),
  company_id           uuid not null references public.placement_companies (id) on delete restrict,
  title                text not null,
  role_title           text not null,
  employment_type      text not null default 'full_time'
                         check (employment_type in ('full_time', 'internship', 'internship_ppo')),
  job_description      text not null,
  work_location        text not null,
  ctc_lpa              numeric(6, 2) not null check (ctc_lpa >= 0),
  stipend_monthly      numeric(10, 2) check (stipend_monthly is null or stipend_monthly >= 0),
  openings_count       integer not null default 1 check (openings_count > 0),
  application_deadline timestamptz not null,
  drive_date           timestamptz,
  status               text not null default 'draft'
                         check (status in ('draft', 'open', 'closed', 'completed', 'cancelled')),
  created_by           uuid references auth.users (id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index placement_drives_tenant_status_idx
  on public.placement_drives (tenant_id, status);
create index placement_drives_tenant_company_idx
  on public.placement_drives (tenant_id, company_id);
create index placement_drives_tenant_deadline_idx
  on public.placement_drives (tenant_id, application_deadline);

alter table public.placement_drives enable row level security;

create policy placement_drives_select on public.placement_drives
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      (select app.user_role()) in ('placement_officer', 'institution_admin', 'hod', 'faculty')
      or status in ('open', 'closed', 'completed')
    )
  );

create policy placement_drives_officer_insert on public.placement_drives
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

create policy placement_drives_officer_update on public.placement_drives
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

create policy placement_drives_officer_delete on public.placement_drives
  for delete to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

create trigger placement_drives_set_updated_at
  before update on public.placement_drives
  for each row execute function app.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. placement_eligibility_rules
-- ----------------------------------------------------------------------------
create table public.placement_eligibility_rules (
  id                       uuid primary key default gen_random_uuid(),
  tenant_id                uuid not null default app.tenant_id() references public.tenants (id),
  drive_id                 uuid not null unique references public.placement_drives (id) on delete cascade,
  min_cgpa                 numeric(4, 2) not null default 0 check (min_cgpa >= 0 and min_cgpa <= 10),
  max_active_backlogs      integer not null default 0 check (max_active_backlogs >= 0),
  allowed_departments      text[] not null default '{}',
  allowed_programs         text[] not null default '{}',
  allowed_batches          text[] not null default '{}',
  allowed_graduation_years integer[] not null default '{}',
  allow_already_placed     boolean not null default false,
  additional_requirements  text,
  created_by               uuid references auth.users (id),
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

create index placement_eligibility_rules_tenant_drive_idx
  on public.placement_eligibility_rules (tenant_id, drive_id);

alter table public.placement_eligibility_rules enable row level security;

create policy placement_eligibility_rules_select on public.placement_eligibility_rules
  for select to authenticated
  using (tenant_id = (select app.tenant_id()));

create policy placement_eligibility_rules_officer_insert on public.placement_eligibility_rules
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

create policy placement_eligibility_rules_officer_update on public.placement_eligibility_rules
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

create policy placement_eligibility_rules_officer_delete on public.placement_eligibility_rules
  for delete to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

create trigger placement_eligibility_rules_set_updated_at
  before update on public.placement_eligibility_rules
  for each row execute function app.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. placement_applications
-- ----------------------------------------------------------------------------
create table public.placement_applications (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null default app.tenant_id() references public.tenants (id),
  drive_id        uuid not null references public.placement_drives (id) on delete cascade,
  student_user_id uuid not null references auth.users (id) on delete cascade,
  stage           text not null default 'applied'
                    check (stage in ('applied', 'shortlisted', 'assessment', 'interview', 'selected', 'rejected', 'withdrawn')),
  resume_url      text,
  cover_note      text,
  officer_notes   text,
  applied_at      timestamptz not null default now(),
  withdrawn_at    timestamptz,
  updated_by      uuid references auth.users (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create unique index placement_applications_active_unique_idx
  on public.placement_applications (tenant_id, drive_id, student_user_id)
  where stage <> 'withdrawn';

create index placement_applications_tenant_drive_stage_idx
  on public.placement_applications (tenant_id, drive_id, stage);
create index placement_applications_tenant_student_idx
  on public.placement_applications (tenant_id, student_user_id);

alter table public.placement_applications enable row level security;

create policy placement_applications_select on public.placement_applications
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      student_user_id = (select auth.uid())
      or (select app.user_role()) in ('placement_officer', 'institution_admin')
    )
  );

create policy placement_applications_student_insert on public.placement_applications
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) = 'student'
    and student_user_id = (select auth.uid())
    and stage = 'applied'
    and exists (
      select 1
      from public.placement_drives d
      where d.id = drive_id
        and d.tenant_id = (select app.tenant_id())
        and d.status = 'open'
        and d.application_deadline >= now()
    )
  );

create policy placement_applications_student_withdraw on public.placement_applications
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) = 'student'
    and student_user_id = (select auth.uid())
    and stage in ('applied', 'shortlisted')
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) = 'student'
    and student_user_id = (select auth.uid())
    and stage = 'withdrawn'
  );

create policy placement_applications_officer_all on public.placement_applications
  for all to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

create trigger placement_applications_set_updated_at
  before update on public.placement_applications
  for each row execute function app.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. placement_interviews
-- ----------------------------------------------------------------------------
create table public.placement_interviews (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null default app.tenant_id() references public.tenants (id),
  application_id   uuid not null references public.placement_applications (id) on delete cascade,
  round_number     integer not null default 1 check (round_number > 0),
  round_name       text not null,
  mode             text not null default 'online' check (mode in ('online', 'in_person', 'phone')),
  scheduled_at     timestamptz not null,
  duration_minutes integer not null default 45 check (duration_minutes > 0),
  location_or_link text,
  interviewer_name text,
  result           text not null default 'scheduled'
                     check (result in ('scheduled', 'passed', 'failed', 'no_show', 'rescheduled')),
  score            numeric(5, 2),
  feedback         text,
  created_by       uuid references auth.users (id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index placement_interviews_tenant_app_idx
  on public.placement_interviews (tenant_id, application_id);
create index placement_interviews_tenant_sched_idx
  on public.placement_interviews (tenant_id, scheduled_at);

alter table public.placement_interviews enable row level security;

create policy placement_interviews_select on public.placement_interviews
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      (select app.user_role()) in ('placement_officer', 'institution_admin')
      or exists (
        select 1
        from public.placement_applications a
        where a.id = application_id
          and a.tenant_id = (select app.tenant_id())
          and a.student_user_id = (select auth.uid())
      )
    )
  );

create policy placement_interviews_officer_write on public.placement_interviews
  for all to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

create trigger placement_interviews_set_updated_at
  before update on public.placement_interviews
  for each row execute function app.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. placement_offers
-- ----------------------------------------------------------------------------
create table public.placement_offers (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null default app.tenant_id() references public.tenants (id),
  application_id  uuid not null unique references public.placement_applications (id) on delete restrict,
  drive_id        uuid not null references public.placement_drives (id) on delete restrict,
  company_id      uuid not null references public.placement_companies (id) on delete restrict,
  student_user_id uuid not null references auth.users (id) on delete cascade,
  offered_role    text not null,
  package_ctc_lpa numeric(6, 2) not null check (package_ctc_lpa >= 0),
  joining_date    date,
  offer_deadline  date,
  offer_reference text,
  status          text not null default 'pending'
                    check (status in ('pending', 'accepted', 'declined', 'expired', 'revoked')),
  notes           text,
  issued_at       timestamptz not null default now(),
  responded_at    timestamptz,
  created_by      uuid references auth.users (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index placement_offers_tenant_student_idx
  on public.placement_offers (tenant_id, student_user_id);
create index placement_offers_tenant_status_idx
  on public.placement_offers (tenant_id, status);
create index placement_offers_tenant_company_idx
  on public.placement_offers (tenant_id, company_id);

alter table public.placement_offers enable row level security;

create policy placement_offers_select on public.placement_offers
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      student_user_id = (select auth.uid())
      or (select app.user_role()) in ('placement_officer', 'institution_admin')
    )
  );

create policy placement_offers_officer_all on public.placement_offers
  for all to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

create policy placement_offers_student_respond on public.placement_offers
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) = 'student'
    and student_user_id = (select auth.uid())
    and status = 'pending'
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) = 'student'
    and student_user_id = (select auth.uid())
    and status in ('accepted', 'declined')
  );

-- Prevent students from modifying offer compensation, role, or reference when responding
create or replace function app.guard_student_offer_response()
returns trigger
language plpgsql
as $$
begin
  if app.user_role() = 'student' then
    if new.tenant_id is distinct from old.tenant_id
       or new.application_id is distinct from old.application_id
       or new.drive_id is distinct from old.drive_id
       or new.company_id is distinct from old.company_id
       or new.student_user_id is distinct from old.student_user_id
       or new.offered_role is distinct from old.offered_role
       or new.package_ctc_lpa is distinct from old.package_ctc_lpa
       or new.joining_date is distinct from old.joining_date
       or new.offer_deadline is distinct from old.offer_deadline
       or new.offer_reference is distinct from old.offer_reference then
      raise exception 'Students may only respond to offer status' using errcode = '42501';
    end if;
    if new.responded_at is null then
      new.responded_at := now();
    end if;
  end if;
  return new;
end;
$$;

create trigger placement_offers_guard_student
  before update on public.placement_offers
  for each row execute function app.guard_student_offer_response();

create trigger placement_offers_set_updated_at
  before update on public.placement_offers
  for each row execute function app.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. Audit triggers & least-privilege grants
-- ----------------------------------------------------------------------------
create trigger placement_companies_audit
  after insert or update on public.placement_companies
  for each row execute function app.audit_row_change();

create trigger placement_drives_audit
  after insert or update on public.placement_drives
  for each row execute function app.audit_row_change();

create trigger placement_applications_audit
  after insert or update on public.placement_applications
  for each row execute function app.audit_row_change();

create trigger placement_offers_audit
  after insert or update on public.placement_offers
  for each row execute function app.audit_row_change();

revoke all on
  public.placement_student_profiles,
  public.placement_companies,
  public.placement_drives,
  public.placement_eligibility_rules,
  public.placement_applications,
  public.placement_interviews,
  public.placement_offers
from anon, public;

grant select, insert, update, delete on
  public.placement_student_profiles,
  public.placement_companies,
  public.placement_drives,
  public.placement_eligibility_rules,
  public.placement_applications,
  public.placement_interviews,
  public.placement_offers
to authenticated;
