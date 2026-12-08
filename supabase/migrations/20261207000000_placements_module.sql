-- Placements Module: schema, RLS policies, status triggers, and least-privilege grants
-- Owner: placements module. Do not edit after merge; add a new migration instead.
-- Every table enables row-level security in this same migration.

-- ---------------------------------------------------------------
-- Role helpers for Placements RLS
-- ---------------------------------------------------------------
create or replace function app.is_placement_officer()
returns boolean
language sql
stable
as $$
  select coalesce(app.user_role() = 'placement_officer', false)
$$;

create or replace function app.is_placement_oversight()
returns boolean
language sql
stable
as $$
  select coalesce(
    app.user_role() in ('placement_officer', 'institution_admin', 'hod'),
    false
  )
$$;

-- ---------------------------------------------------------------
-- 1. placement_companies: recruiting organizations per tenant
-- ---------------------------------------------------------------
create table public.placement_companies (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references public.tenants (id),
  name          text not null check (char_length(trim(name)) between 2 and 160),
  industry      text not null check (char_length(trim(industry)) between 2 and 100),
  website       text,
  location      text not null check (char_length(trim(location)) between 2 and 160),
  description   text,
  contact_name  text,
  contact_email text check (contact_email is null or contact_email = lower(trim(contact_email))),
  contact_phone text,
  status        text not null default 'active'
                  check (status in ('active', 'archived')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references auth.users (id),
  deleted_at    timestamptz
);

create index placement_companies_tenant_status_idx
  on public.placement_companies (tenant_id, status)
  where deleted_at is null;

create unique index placement_companies_tenant_name_uniq
  on public.placement_companies (tenant_id, lower(trim(name)))
  where deleted_at is null;

alter table public.placement_companies enable row level security;

create policy placement_companies_select_tenant on public.placement_companies
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and deleted_at is null
    and (
      (select app.user_role()) in ('placement_officer', 'institution_admin', 'hod', 'faculty')
      or (
        (select app.user_role()) = 'student'
        and status = 'active'
      )
    )
  );

create policy placement_companies_insert_officer on public.placement_companies
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.is_placement_officer())
    and created_by = (select auth.uid())
  );

create policy placement_companies_update_officer on public.placement_companies
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.is_placement_officer())
    and deleted_at is null
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.is_placement_officer())
  );

-- ---------------------------------------------------------------
-- 2. placement_drives: campus recruitment drives per tenant
-- ---------------------------------------------------------------
create table public.placement_drives (
  id                   uuid primary key default gen_random_uuid(),
  tenant_id            uuid not null references public.tenants (id),
  company_id           uuid not null references public.placement_companies (id),
  title                text not null check (char_length(trim(title)) between 2 and 160),
  job_description      text not null check (char_length(trim(job_description)) >= 10),
  job_type             text not null check (job_type in ('full_time', 'internship', 'internship_to_ppo')),
  work_location        text not null check (char_length(trim(work_location)) between 2 and 160),
  package_ctc          text not null check (char_length(trim(package_ctc)) between 1 and 80),
  package_numeric      numeric(10, 2) check (package_numeric is null or package_numeric >= 0),
  positions_available  integer not null default 1 check (positions_available > 0 and positions_available <= 10000),
  application_open_at  timestamptz not null,
  application_close_at timestamptz not null,
  drive_date           timestamptz,
  interview_date       timestamptz,
  status               text not null default 'draft'
                         check (status in ('draft', 'published', 'closed', 'archived')),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid references auth.users (id),
  deleted_at           timestamptz,
  constraint placement_drives_close_after_open_chk
    check (application_close_at > application_open_at),
  constraint placement_drives_drive_after_open_chk
    check (drive_date is null or drive_date >= application_open_at),
  constraint placement_drives_interview_after_drive_chk
    check (interview_date is null or drive_date is null or interview_date >= drive_date)
);

create index placement_drives_tenant_status_idx
  on public.placement_drives (tenant_id, status, application_close_at)
  where deleted_at is null;

create index placement_drives_company_idx
  on public.placement_drives (tenant_id, company_id)
  where deleted_at is null;

alter table public.placement_drives enable row level security;

create policy placement_drives_select_tenant on public.placement_drives
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and deleted_at is null
    and (
      (select app.user_role()) in ('placement_officer', 'institution_admin')
      or (
        (select app.user_role()) in ('hod', 'faculty', 'student')
        and status in ('published', 'closed')
      )
    )
  );

create policy placement_drives_insert_officer on public.placement_drives
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.is_placement_officer())
    and created_by = (select auth.uid())
    and exists (
      select 1
        from public.placement_companies c
       where c.id = company_id
         and c.tenant_id = (select app.tenant_id())
         and c.deleted_at is null
    )
  );

create policy placement_drives_update_officer on public.placement_drives
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.is_placement_officer())
    and deleted_at is null
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.is_placement_officer())
  );

-- ---------------------------------------------------------------
-- 3. placement_eligibility_rules: 1:1 academic criteria per drive
-- ---------------------------------------------------------------
create table public.placement_eligibility_rules (
  id                  uuid primary key default gen_random_uuid(),
  tenant_id           uuid not null references public.tenants (id),
  drive_id            uuid not null unique references public.placement_drives (id) on delete cascade,
  allowed_departments text[] not null default '{}',
  allowed_programs    text[] not null default '{}',
  allowed_batches     text[] not null default '{}',
  graduation_years    integer[] not null default '{}',
  min_cgpa            numeric(4, 2) not null default 0 check (min_cgpa >= 0 and min_cgpa <= 10),
  max_backlogs        integer not null default 0 check (max_backlogs >= 0 and max_backlogs <= 50),
  additional_notes    text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index placement_eligibility_tenant_drive_idx
  on public.placement_eligibility_rules (tenant_id, drive_id);

alter table public.placement_eligibility_rules enable row level security;

create policy placement_eligibility_select_tenant on public.placement_eligibility_rules
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and exists (
      select 1
        from public.placement_drives d
       where d.id = drive_id
         and d.tenant_id = (select app.tenant_id())
         and d.deleted_at is null
         and (
           (select app.user_role()) in ('placement_officer', 'institution_admin')
           or d.status in ('published', 'closed')
         )
    )
  );

create policy placement_eligibility_insert_officer on public.placement_eligibility_rules
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.is_placement_officer())
    and exists (
      select 1
        from public.placement_drives d
       where d.id = drive_id
         and d.tenant_id = (select app.tenant_id())
         and d.deleted_at is null
    )
  );

create policy placement_eligibility_update_officer on public.placement_eligibility_rules
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.is_placement_officer())
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.is_placement_officer())
  );

-- ---------------------------------------------------------------
-- 4. placement_applications: student applications to drives
-- ---------------------------------------------------------------
create table public.placement_applications (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null references public.tenants (id),
  drive_id          uuid not null references public.placement_drives (id),
  student_id        uuid not null references auth.users (id),
  status            text not null default 'applied'
                      check (status in (
                        'applied',
                        'shortlisted',
                        'assessment',
                        'interview',
                        'selected',
                        'rejected',
                        'withdrawn'
                      )),
  student_note      text,
  officer_note      text,
  offer_ctc         text,
  applied_at        timestamptz not null default now(),
  withdrawn_at      timestamptz,
  status_updated_at timestamptz not null default now(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create unique index placement_applications_unique_student_drive_idx
  on public.placement_applications (tenant_id, drive_id, student_id);

create index placement_applications_tenant_drive_status_idx
  on public.placement_applications (tenant_id, drive_id, status);

create index placement_applications_tenant_student_idx
  on public.placement_applications (tenant_id, student_id, applied_at desc);

alter table public.placement_applications enable row level security;

-- Privacy rule: students see ONLY their own applications; faculty do not read individual rows.
create policy placement_applications_select_authorized on public.placement_applications
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      (select app.is_placement_oversight())
      or (
        (select app.user_role()) = 'student'
        and student_id = (select auth.uid())
      )
    )
  );

create policy placement_applications_insert_student on public.placement_applications
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) = 'student'
    and student_id = (select auth.uid())
    and status = 'applied'
    and exists (
      select 1
        from public.placement_drives d
       where d.id = drive_id
         and d.tenant_id = (select app.tenant_id())
         and d.deleted_at is null
         and d.status = 'published'
         and now() >= d.application_open_at
         and now() <= d.application_close_at
    )
  );

create policy placement_applications_update_officer on public.placement_applications
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.is_placement_officer())
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.is_placement_officer())
  );

create policy placement_applications_withdraw_student on public.placement_applications
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) = 'student'
    and student_id = (select auth.uid())
    and status in ('applied', 'shortlisted', 'assessment', 'interview')
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) = 'student'
    and student_id = (select auth.uid())
    and status = 'withdrawn'
  );

-- ---------------------------------------------------------------
-- 5. placement_application_history: immutable status audit trail
-- ---------------------------------------------------------------
create table public.placement_application_history (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null references public.tenants (id),
  application_id uuid not null references public.placement_applications (id) on delete cascade,
  from_status    text,
  to_status      text not null check (to_status in (
                   'applied',
                   'shortlisted',
                   'assessment',
                   'interview',
                   'selected',
                   'rejected',
                   'withdrawn'
                 )),
  changed_by     uuid references auth.users (id),
  note           text,
  changed_at     timestamptz not null default now()
);

create index placement_application_history_app_idx
  on public.placement_application_history (tenant_id, application_id, changed_at desc);

alter table public.placement_application_history enable row level security;

create policy placement_application_history_select_authorized on public.placement_application_history
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      (select app.is_placement_oversight())
      or exists (
        select 1
          from public.placement_applications a
         where a.id = application_id
           and a.tenant_id = (select app.tenant_id())
           and a.student_id = (select auth.uid())
      )
    )
  );

-- Inserts into placement_application_history are performed by trigger only.

-- ---------------------------------------------------------------
-- 6. placement_announcements: campus placement updates & notices
-- ---------------------------------------------------------------
create table public.placement_announcements (
  id                   uuid primary key default gen_random_uuid(),
  tenant_id            uuid not null references public.tenants (id),
  drive_id             uuid references public.placement_drives (id) on delete set null,
  title                text not null check (char_length(trim(title)) between 2 and 160),
  body                 text not null check (char_length(trim(body)) >= 5),
  audience_departments text[] not null default '{}',
  published_at         timestamptz not null default now(),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid references auth.users (id),
  deleted_at           timestamptz
);

create index placement_announcements_tenant_pub_idx
  on public.placement_announcements (tenant_id, published_at desc)
  where deleted_at is null;

alter table public.placement_announcements enable row level security;

create policy placement_announcements_select_tenant on public.placement_announcements
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and deleted_at is null
  );

create policy placement_announcements_insert_officer on public.placement_announcements
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.is_placement_officer())
    and created_by = (select auth.uid())
  );

create policy placement_announcements_update_officer on public.placement_announcements
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.is_placement_officer())
    and deleted_at is null
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.is_placement_officer())
  );

-- ---------------------------------------------------------------
-- Triggers: status transition enforcement, history & updated_at
-- ---------------------------------------------------------------
create or replace function app.validate_placement_application_change()
returns trigger
language plpgsql
as $$
declare
  v_allowed boolean := false;
begin
  if new.tenant_id <> old.tenant_id
     or new.drive_id <> old.drive_id
     or new.student_id <> old.student_id then
    raise exception 'IMMUTABLE_APPLICATION_IDENTITY';
  end if;

  if new.status = old.status then
    return new;
  end if;

  if old.status in ('selected', 'rejected', 'withdrawn') then
    raise exception 'INVALID_STATUS_TRANSITION:%->%', old.status, new.status;
  end if;

  if new.status = 'withdrawn' then
    v_allowed := old.status in ('applied', 'shortlisted', 'assessment', 'interview');
  elsif old.status = 'applied' then
    v_allowed := new.status in ('shortlisted', 'assessment', 'interview', 'selected', 'rejected');
  elsif old.status = 'shortlisted' then
    v_allowed := new.status in ('assessment', 'interview', 'selected', 'rejected');
  elsif old.status = 'assessment' then
    v_allowed := new.status in ('interview', 'selected', 'rejected');
  elsif old.status = 'interview' then
    v_allowed := new.status in ('selected', 'rejected');
  end if;

  if not v_allowed then
    raise exception 'INVALID_STATUS_TRANSITION:%->%', old.status, new.status;
  end if;

  new.status_updated_at := now();
  if new.status = 'withdrawn' and new.withdrawn_at is null then
    new.withdrawn_at := now();
  end if;

  return new;
end;
$$;

create trigger placement_applications_validate_change
  before update on public.placement_applications
  for each row execute function app.validate_placement_application_change();

create or replace function app.record_placement_application_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.placement_application_history
      (tenant_id, application_id, from_status, to_status, changed_by, note)
    values
      (new.tenant_id, new.id, null, new.status, coalesce(auth.uid(), new.student_id), new.student_note);
    return null;
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into public.placement_application_history
      (tenant_id, application_id, from_status, to_status, changed_by, note)
    values
      (
        new.tenant_id,
        new.id,
        old.status,
        new.status,
        auth.uid(),
        case when new.status = 'withdrawn' then new.student_note else new.officer_note end
      );
    return null;
  end if;
  return null;
end;
$$;

create trigger placement_applications_history_trigger
  after insert or update on public.placement_applications
  for each row execute function app.record_placement_application_history();

create trigger placement_companies_set_updated_at
  before update on public.placement_companies
  for each row execute function app.set_updated_at();

create trigger placement_drives_set_updated_at
  before update on public.placement_drives
  for each row execute function app.set_updated_at();

create trigger placement_eligibility_rules_set_updated_at
  before update on public.placement_eligibility_rules
  for each row execute function app.set_updated_at();

create trigger placement_applications_set_updated_at
  before update on public.placement_applications
  for each row execute function app.set_updated_at();

create trigger placement_announcements_set_updated_at
  before update on public.placement_announcements
  for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------
-- Least-privilege grants
-- ---------------------------------------------------------------
revoke all on
  public.placement_companies,
  public.placement_drives,
  public.placement_eligibility_rules,
  public.placement_applications,
  public.placement_application_history,
  public.placement_announcements
  from anon;

revoke delete on
  public.placement_companies,
  public.placement_drives,
  public.placement_eligibility_rules,
  public.placement_applications,
  public.placement_application_history,
  public.placement_announcements
  from authenticated;

revoke insert, update on public.placement_application_history from authenticated;
