-- ============================================================================
-- CampusOps Placements Module: Incremental Migration
-- Timestamp: 20261209000000 (follows 20261208000000_institutional_ops.sql)
--
-- Hard rules enforced:
--  1. RLS enabled in the same migration that creates every table.
--  2. tenant_id and user_role come strictly from app.tenant_id() / app.user_role().
--  3. Display names come from public.people, never public.profiles.
--  4. Cross-tenant FK integrity enforced via composite (tenant_id, id) FKs
--     and membership verification triggers.
--  5. Academic enrollment data (roll_number, cgpa, department, program, batch)
--     is resolved dynamically from Institutional Ops tables when present.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Shared trigger helper: verify referenced student belongs to active student
-- membership in the same tenant (and matching enrollment_id if linked).
-- ----------------------------------------------------------------------------
create or replace function app.verify_placement_student_tenant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_user_id  uuid;
  v_old_student_id   uuid;
  v_enrollment_id    uuid;
  v_old_enrollment   uuid;
  v_check_membership boolean;
  v_check_enrollment boolean;
  v_enr_tenant_id    uuid;
  v_enr_student_id   uuid;
begin
  if tg_table_name = 'placement_student_profiles' then
    v_student_user_id := new.user_id;
    v_old_student_id  := case when tg_op = 'UPDATE' then old.user_id else null end;
    v_enrollment_id   := new.enrollment_id;
    v_old_enrollment  := case when tg_op = 'UPDATE' then old.enrollment_id else null end;
  else
    v_student_user_id := new.student_user_id;
    v_old_student_id  := case when tg_op = 'UPDATE' then old.student_user_id else null end;
    v_enrollment_id   := null;
    v_old_enrollment  := null;
  end if;

  if tg_op = 'INSERT' then
    v_check_membership := true;
    v_check_enrollment := (v_enrollment_id is not null);
  else
    v_check_membership :=
      new.tenant_id is distinct from old.tenant_id
      or v_student_user_id is distinct from v_old_student_id;
    v_check_enrollment :=
      v_enrollment_id is not null
      and (
        new.tenant_id is distinct from old.tenant_id
        or v_student_user_id is distinct from v_old_student_id
        or v_enrollment_id is distinct from v_old_enrollment
      );
  end if;

  if v_check_membership then
    if not exists (
      select 1
        from public.memberships m
       where m.tenant_id = new.tenant_id
         and m.user_id = v_student_user_id
         and m.role = 'student'
         and m.deleted_at is null
         and (tg_op <> 'INSERT' or m.status = 'active')
    ) then
      raise exception 'Student user must belong to an active student membership in tenant %', new.tenant_id
        using errcode = '23503';
    end if;
  end if;

  if v_check_enrollment
     and to_regclass('public.student_enrollments') is not null then
    execute 'select tenant_id, student_user_id from public.student_enrollments where id = $1'
       into v_enr_tenant_id, v_enr_student_id
      using v_enrollment_id;

    if v_enr_tenant_id is null
       or v_enr_tenant_id is distinct from new.tenant_id
       or v_enr_student_id is distinct from v_student_user_id then
      raise exception 'enrollment_id does not belong to the same student and tenant'
        using errcode = '23503';
    end if;
  end if;

  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. placement_student_profiles
--    Stores placement readiness (backlogs, academic_standing, resume, skills,
--    social links) and optional link to public.student_enrollments.
--    Authoritative roll_number, cgpa, batch, program, department come from
--    student_enrollments -> batches -> programs -> departments when deployed;
--    fallback snapshot columns remain nullable for tenants without Ops seeded.
-- ----------------------------------------------------------------------------
create table public.placement_student_profiles (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null default app.tenant_id() references public.tenants (id) on delete cascade,
  user_id           uuid not null references auth.users (id) on delete cascade,
  enrollment_id     uuid,
  roll_number       text,
  department        text,
  program           text,
  batch             text,
  graduation_year   integer check (graduation_year is null or (graduation_year >= 2000 and graduation_year <= 2100)),
  cgpa              numeric(4, 2) check (cgpa is null or (cgpa >= 0 and cgpa <= 10)),
  active_backlogs   integer not null default 0 check (active_backlogs >= 0),
  academic_standing text not null default 'good' check (academic_standing in ('good', 'probation')),
  skills            text[] not null default '{}',
  resume_url        text,
  linkedin_url      text,
  portfolio_url     text,
  phone             text,
  created_by        uuid references auth.users (id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, user_id)
);

do $$
begin
  if to_regclass('public.student_enrollments') is not null then
    alter table public.placement_student_profiles
      add constraint placement_student_profiles_enrollment_fk
      foreign key (enrollment_id) references public.student_enrollments (id) on delete set null;
  end if;
end $$;

create unique index placement_student_profiles_enrollment_uniq
  on public.placement_student_profiles (tenant_id, enrollment_id)
  where enrollment_id is not null;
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

create policy placement_student_profiles_student_insert_own on public.placement_student_profiles
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) = 'student'
    and user_id = (select auth.uid())
    and roll_number is null
    and department is null
    and program is null
    and batch is null
    and graduation_year is null
    and cgpa is null
    and active_backlogs = 0
    and academic_standing = 'good'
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

create policy placement_student_profiles_student_update_own on public.placement_student_profiles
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

-- Prevent students from tampering with academic readiness or institutional fields
create or replace function app.guard_student_profile_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if app.user_role() = 'student' then
    if new.id is distinct from old.id
       or new.tenant_id is distinct from old.tenant_id
       or new.user_id is distinct from old.user_id
       or new.enrollment_id is distinct from old.enrollment_id
       or new.roll_number is distinct from old.roll_number
       or new.department is distinct from old.department
       or new.program is distinct from old.program
       or new.batch is distinct from old.batch
       or new.graduation_year is distinct from old.graduation_year
       or new.cgpa is distinct from old.cgpa
       or new.active_backlogs is distinct from old.active_backlogs
       or new.academic_standing is distinct from old.academic_standing
       or new.created_by is distinct from old.created_by
       or new.created_at is distinct from old.created_at then
      raise exception 'Students may only update resume, skills, links, and contact phone'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger placement_student_profiles_verify_student
  before insert or update on public.placement_student_profiles
  for each row execute function app.verify_placement_student_tenant();

create trigger placement_student_profiles_guard_student
  before update on public.placement_student_profiles
  for each row execute function app.guard_student_profile_update();

create trigger placement_student_profiles_set_updated_at
  before update on public.placement_student_profiles
  for each row execute function app.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. placement_companies
-- ----------------------------------------------------------------------------
create table public.placement_companies (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null default app.tenant_id() references public.tenants (id) on delete cascade,
  name              text not null,
  industry          text not null,
  description       text,
  location          text not null,
  website           text,
  tier              text not null default 'standard'
                      check (tier in ('dream', 'super_dream', 'core', 'standard')),
  package_range_lpa text,
  contact_name      text not null,
  contact_email     text not null,
  contact_phone     text,
  status            text not null default 'active'
                      check (status in ('active', 'inactive', 'archived', 'blacklisted')),
  notes             text,
  created_by        uuid references auth.users (id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (tenant_id, id)
);

create unique index placement_companies_tenant_lower_name_uniq
  on public.placement_companies (tenant_id, lower(trim(name)));
create index placement_companies_tenant_status_idx
  on public.placement_companies (tenant_id, status);

alter table public.placement_companies enable row level security;

-- ----------------------------------------------------------------------------
-- 3. placement_drives
--    Composite FK (tenant_id, company_id) prevents cross-tenant company refs.
-- ----------------------------------------------------------------------------
create table public.placement_drives (
  id                   uuid primary key default gen_random_uuid(),
  tenant_id            uuid not null default app.tenant_id() references public.tenants (id) on delete cascade,
  company_id           uuid not null,
  title                text not null,
  role_title           text not null,
  employment_type      text not null default 'full_time'
                         check (employment_type in ('full_time', 'internship', 'internship_ppo')),
  work_mode            text not null default 'on_site'
                         check (work_mode in ('on_site', 'hybrid', 'remote')),
  job_description      text not null,
  work_location        text not null,
  ctc_lpa              numeric(6, 2) not null default 0 check (ctc_lpa >= 0),
  stipend_monthly      numeric(10, 2) check (stipend_monthly is null or stipend_monthly >= 0),
  openings_count       integer not null default 1 check (openings_count > 0),
  application_open_at  timestamptz not null default now(),
  application_deadline timestamptz not null,
  drive_date           timestamptz,
  status               text not null default 'draft'
                         check (status in ('draft', 'open', 'closed', 'completed', 'cancelled')),
  created_by           uuid references auth.users (id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  check (application_deadline >= application_open_at),
  unique (tenant_id, id),
  unique (tenant_id, id, company_id),
  foreign key (tenant_id, company_id)
    references public.placement_companies (tenant_id, id) on delete restrict
);

create index placement_drives_tenant_status_idx
  on public.placement_drives (tenant_id, status);
create index placement_drives_tenant_company_idx
  on public.placement_drives (tenant_id, company_id);

alter table public.placement_drives enable row level security;

create policy placement_companies_select on public.placement_companies
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      (select app.user_role()) in ('placement_officer', 'institution_admin', 'hod', 'faculty')
      or status = 'active'
      or exists (
        select 1
          from public.placement_drives d
         where d.tenant_id = placement_companies.tenant_id
           and d.company_id = placement_companies.id
           and d.status in ('open', 'closed', 'completed')
      )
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
--    Composite FK (tenant_id, drive_id) prevents cross-tenant drive refs.
-- ----------------------------------------------------------------------------
create table public.placement_eligibility_rules (
  id                       uuid primary key default gen_random_uuid(),
  tenant_id                uuid not null default app.tenant_id() references public.tenants (id) on delete cascade,
  drive_id                 uuid not null unique,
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
  updated_at               timestamptz not null default now(),
  unique (tenant_id, drive_id),
  foreign key (tenant_id, drive_id)
    references public.placement_drives (tenant_id, id) on delete cascade
);

create index placement_eligibility_rules_tenant_drive_idx
  on public.placement_eligibility_rules (tenant_id, drive_id);

alter table public.placement_eligibility_rules enable row level security;

create policy placement_eligibility_rules_select on public.placement_eligibility_rules
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      (select app.user_role()) in ('placement_officer', 'institution_admin', 'hod', 'faculty')
      or exists (
        select 1
          from public.placement_drives d
         where d.tenant_id = placement_eligibility_rules.tenant_id
           and d.id = placement_eligibility_rules.drive_id
           and d.status in ('open', 'closed', 'completed')
      )
    )
  );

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
--    Stage lifecycle:
--    applied -> under_review -> shortlisted -> assessment -> interview -> selected / rejected / withdrawn
-- ----------------------------------------------------------------------------
create table public.placement_applications (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null default app.tenant_id() references public.tenants (id) on delete cascade,
  drive_id         uuid not null,
  student_user_id  uuid not null references auth.users (id) on delete cascade,
  stage            text not null default 'applied'
                     check (stage in ('applied', 'under_review', 'shortlisted', 'assessment', 'interview', 'selected', 'rejected', 'withdrawn')),
  resume_url       text,
  cover_note       text,
  officer_notes    text,
  rejection_reason text,
  applied_at       timestamptz not null default now(),
  withdrawn_at     timestamptz,
  updated_by       uuid references auth.users (id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, id, drive_id, student_user_id),
  foreign key (tenant_id, drive_id)
    references public.placement_drives (tenant_id, id) on delete cascade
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
      or (select app.user_role()) in ('placement_officer', 'institution_admin', 'hod')
    )
  );

create policy placement_applications_student_insert on public.placement_applications
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) = 'student'
    and student_user_id = (select auth.uid())
    and stage = 'applied'
    and officer_notes is null
    and rejection_reason is null
    and withdrawn_at is null
    and exists (
      select 1
      from public.placement_drives d
      where d.id = drive_id
        and d.tenant_id = (select app.tenant_id())
        and d.status = 'open'
        and d.application_open_at <= now()
        and d.application_deadline >= now()
    )
  );

create policy placement_applications_student_withdraw on public.placement_applications
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) = 'student'
    and student_user_id = (select auth.uid())
    and stage in ('applied', 'under_review', 'shortlisted')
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

-- Prevent students from modifying non-withdrawal fields on their application
create or replace function app.guard_student_application_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if app.user_role() = 'student' then
    if old.stage not in ('applied', 'under_review', 'shortlisted') or new.stage <> 'withdrawn' then
      raise exception 'Students may only withdraw applications in applied, under_review, or shortlisted stage'
        using errcode = '42501';
    end if;
    if new.id is distinct from old.id
       or new.tenant_id is distinct from old.tenant_id
       or new.drive_id is distinct from old.drive_id
       or new.student_user_id is distinct from old.student_user_id
       or new.resume_url is distinct from old.resume_url
       or new.cover_note is distinct from old.cover_note
       or new.officer_notes is distinct from old.officer_notes
       or new.rejection_reason is distinct from old.rejection_reason
       or new.applied_at is distinct from old.applied_at
       or new.created_at is distinct from old.created_at then
      raise exception 'Students may only withdraw their own application' using errcode = '42501';
    end if;
    new.withdrawn_at := coalesce(old.withdrawn_at, now());
  elsif new.stage = 'withdrawn' and old.stage <> 'withdrawn' and new.withdrawn_at is null then
    new.withdrawn_at := now();
  end if;
  return new;
end;
$$;

create trigger placement_applications_verify_student
  before insert or update on public.placement_applications
  for each row execute function app.verify_placement_student_tenant();

create trigger placement_applications_guard_student
  before update on public.placement_applications
  for each row execute function app.guard_student_application_update();

create trigger placement_applications_set_updated_at
  before update on public.placement_applications
  for each row execute function app.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5b. placement_application_history
--     Append-only stage history written by SECURITY DEFINER trigger.
-- ----------------------------------------------------------------------------
create table public.placement_application_history (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null references public.tenants (id) on delete cascade,
  application_id uuid not null,
  from_stage     text,
  to_stage       text not null,
  note           text,
  changed_by     uuid references auth.users (id),
  created_at     timestamptz not null default now(),
  foreign key (tenant_id, application_id)
    references public.placement_applications (tenant_id, id) on delete cascade
);

create index placement_app_history_tenant_app_idx
  on public.placement_application_history (tenant_id, application_id, created_at desc);
create index placement_app_history_tenant_created_idx
  on public.placement_application_history (tenant_id, created_at desc);

alter table public.placement_application_history enable row level security;

create policy placement_app_history_select on public.placement_application_history
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      (select app.user_role()) in ('placement_officer', 'institution_admin', 'hod')
      or exists (
        select 1
          from public.placement_applications a
         where a.id = application_id
           and a.tenant_id = placement_application_history.tenant_id
           and a.student_user_id = (select auth.uid())
      )
    )
  );

create or replace function app.record_placement_application_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_note text;
begin
  if tg_op = 'INSERT' then
    insert into public.placement_application_history
      (tenant_id, application_id, from_stage, to_stage, note, changed_by)
    values
      (new.tenant_id, new.id, null, new.stage, new.cover_note, coalesce(auth.uid(), new.student_user_id));
  elsif new.stage is distinct from old.stage then
    v_note := case
      when new.stage = 'rejected' then coalesce(new.rejection_reason, new.officer_notes)
      else new.officer_notes
    end;
    insert into public.placement_application_history
      (tenant_id, application_id, from_stage, to_stage, note, changed_by)
    values
      (new.tenant_id, new.id, old.stage, new.stage, v_note, coalesce(new.updated_by, auth.uid()));
  end if;
  return null;
end;
$$;

create trigger placement_applications_record_history
  after insert or update of stage on public.placement_applications
  for each row execute function app.record_placement_application_history();

-- ----------------------------------------------------------------------------
-- 6. placement_interviews
-- ----------------------------------------------------------------------------
create table public.placement_interviews (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null default app.tenant_id() references public.tenants (id) on delete cascade,
  application_id   uuid not null,
  round_number     integer not null default 1 check (round_number > 0),
  round_name       text not null,
  mode             text not null default 'online' check (mode in ('online', 'in_person', 'phone')),
  scheduled_at     timestamptz not null,
  duration_minutes integer not null default 45 check (duration_minutes > 0),
  location_or_link text,
  interviewer_name text,
  result           text not null default 'scheduled'
                     check (result in ('scheduled', 'passed', 'failed', 'no_show', 'rescheduled')),
  score            numeric(5, 2) check (score is null or (score >= 0 and score <= 100)),
  feedback         text,
  created_by       uuid references auth.users (id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (tenant_id, id),
  foreign key (tenant_id, application_id)
    references public.placement_applications (tenant_id, id) on delete cascade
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
      (select app.user_role()) in ('placement_officer', 'institution_admin', 'hod')
      or exists (
        select 1
        from public.placement_applications a
        where a.id = application_id
          and a.tenant_id = placement_interviews.tenant_id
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
--    Composite FKs guarantee tenant, application, drive, company, and student match.
-- ----------------------------------------------------------------------------
create table public.placement_offers (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null default app.tenant_id() references public.tenants (id) on delete cascade,
  application_id  uuid not null unique,
  drive_id        uuid not null,
  company_id      uuid not null,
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
  updated_at      timestamptz not null default now(),
  unique (tenant_id, id),
  foreign key (tenant_id, application_id, drive_id, student_user_id)
    references public.placement_applications (tenant_id, id, drive_id, student_user_id) on delete restrict,
  foreign key (tenant_id, drive_id, company_id)
    references public.placement_drives (tenant_id, id, company_id) on delete restrict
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
      or (select app.user_role()) in ('placement_officer', 'institution_admin', 'hod')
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

-- Prevent students from modifying offer compensation, role, or metadata when responding
create or replace function app.guard_student_offer_response()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if app.user_role() = 'student' then
    if old.status <> 'pending' or new.status not in ('accepted', 'declined') then
      raise exception 'Students may only accept or decline a pending offer'
        using errcode = '42501';
    end if;
    if new.id is distinct from old.id
       or new.tenant_id is distinct from old.tenant_id
       or new.application_id is distinct from old.application_id
       or new.drive_id is distinct from old.drive_id
       or new.company_id is distinct from old.company_id
       or new.student_user_id is distinct from old.student_user_id
       or new.offered_role is distinct from old.offered_role
       or new.package_ctc_lpa is distinct from old.package_ctc_lpa
       or new.joining_date is distinct from old.joining_date
       or new.offer_deadline is distinct from old.offer_deadline
       or new.offer_reference is distinct from old.offer_reference
       or new.notes is distinct from old.notes
       or new.issued_at is distinct from old.issued_at
       or new.created_by is distinct from old.created_by
       or new.created_at is distinct from old.created_at then
      raise exception 'Students may only respond to offer status' using errcode = '42501';
    end if;
    new.responded_at := coalesce(old.responded_at, now());
  elsif new.status in ('accepted', 'declined')
        and old.status not in ('accepted', 'declined')
        and new.responded_at is null then
    new.responded_at := now();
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
-- 8. Institutional Enrollment Integration View (security_barrier)
-- ----------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.student_enrollments') is not null
     and to_regclass('public.batches') is not null
     and to_regclass('public.programs') is not null
     and to_regclass('public.departments') is not null then
    execute $view$
      create or replace view public.placement_student_academic_roster
        with (security_barrier = true) as
      with latest_enrollments as (
        select distinct on (se.tenant_id, se.student_user_id)
          se.id as enrollment_id,
          se.tenant_id,
          se.student_user_id as user_id,
          se.roll_number,
          se.cgpa,
          b.name as batch_name,
          b.academic_year,
          p.name as program_name,
          p.degree_type,
          d.code as department_code,
          d.name as department_name
        from public.student_enrollments se
        join public.batches b
          on b.id = se.batch_id
         and b.tenant_id = se.tenant_id
        join public.programs p
          on p.id = b.program_id
         and p.tenant_id = se.tenant_id
        join public.departments d
          on d.id = p.department_id
         and d.tenant_id = se.tenant_id
        where se.tenant_id = app.tenant_id()
        order by se.tenant_id, se.student_user_id, b.semester desc, se.created_at desc
      )
      select
        coalesce(le.user_id, psp.user_id) as user_id,
        coalesce(le.tenant_id, psp.tenant_id) as tenant_id,
        coalesce(psp.enrollment_id, le.enrollment_id) as enrollment_id,
        pe.full_name,
        coalesce(le.roll_number, psp.roll_number) as roll_number,
        coalesce(nullif(trim(le.department_code), ''), le.department_name, psp.department) as department,
        coalesce(le.program_name, le.degree_type, psp.program) as program,
        coalesce(le.batch_name, le.academic_year, psp.batch) as batch,
        coalesce(
          psp.graduation_year,
          case
            when le.academic_year ~ '[0-9]{4}\s*$'
              then substring(le.academic_year from '([0-9]{4})\s*$')::integer
            else extract(year from now())::integer
          end
        ) as graduation_year,
        coalesce(le.cgpa, psp.cgpa, 0.00) as cgpa,
        coalesce(psp.active_backlogs, 0) as active_backlogs,
        coalesce(psp.academic_standing, 'good') as academic_standing,
        coalesce(psp.skills, '{}') as skills,
        psp.resume_url,
        psp.linkedin_url,
        psp.portfolio_url,
        psp.phone,
        case when le.enrollment_id is not null then 'institutional_ops' else 'placement_profile' end as academic_source
      from latest_enrollments le
      full outer join public.placement_student_profiles psp
        on psp.tenant_id = le.tenant_id
       and psp.user_id = le.user_id
       and psp.tenant_id = app.tenant_id()
      join public.people pe
        on pe.id = coalesce(le.user_id, psp.user_id)
       and pe.tenant_id = coalesce(le.tenant_id, psp.tenant_id)
      where coalesce(le.tenant_id, psp.tenant_id) = app.tenant_id()
        and (
          coalesce(le.user_id, psp.user_id) = auth.uid()
          or app.user_role() in ('placement_officer', 'institution_admin', 'hod')
        )
    $view$;
  else
    execute $view$
      create or replace view public.placement_student_academic_roster
        with (security_barrier = true) as
      select
        psp.user_id,
        psp.tenant_id,
        psp.enrollment_id,
        pe.full_name,
        psp.roll_number,
        psp.department,
        psp.program,
        psp.batch,
        coalesce(psp.graduation_year, extract(year from now())::integer) as graduation_year,
        coalesce(psp.cgpa, 0.00) as cgpa,
        psp.active_backlogs,
        psp.academic_standing,
        psp.skills,
        psp.resume_url,
        psp.linkedin_url,
        psp.portfolio_url,
        psp.phone,
        'placement_profile'::text as academic_source
      from public.placement_student_profiles psp
      join public.people pe
        on pe.id = psp.user_id
       and pe.tenant_id = psp.tenant_id
      where psp.tenant_id = app.tenant_id()
        and (
          psp.user_id = auth.uid()
          or app.user_role() in ('placement_officer', 'institution_admin', 'hod')
        )
    $view$;
  end if;
end $$;

revoke all on public.placement_student_academic_roster from anon, public;
grant select on public.placement_student_academic_roster to authenticated;

-- ----------------------------------------------------------------------------
-- 9. Audit triggers & least-privilege grants
-- ----------------------------------------------------------------------------
create trigger placement_student_profiles_audit
  after insert or update on public.placement_student_profiles
  for each row execute function app.audit_row_change();

create trigger placement_companies_audit
  after insert or update on public.placement_companies
  for each row execute function app.audit_row_change();

create trigger placement_drives_audit
  after insert or update on public.placement_drives
  for each row execute function app.audit_row_change();

create trigger placement_eligibility_rules_audit
  after insert or update on public.placement_eligibility_rules
  for each row execute function app.audit_row_change();

create trigger placement_applications_audit
  after insert or update on public.placement_applications
  for each row execute function app.audit_row_change();

create trigger placement_interviews_audit
  after insert or update on public.placement_interviews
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
  public.placement_application_history,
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

grant select on public.placement_application_history to authenticated;
