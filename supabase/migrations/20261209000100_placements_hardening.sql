-- ============================================================================
-- CampusOps Placements Module: Security, Privacy & Lifecycle Hardening
-- Additive migration following 20261209000000_placements_module.sql
--
-- Implements approved integration decisions:
--   1. Column-level privacy: students cannot read sensitive officer/internal
--      fields via direct PostgREST queries. Base tables are staff-only for
--      SELECT; students read dedicated security_barrier views and mutate
--      applications/offers exclusively via SECURITY DEFINER RPCs.
--   2. Preserve history: revoke DELETE grants and drop hard-delete policies.
--   3. Offer re-issue: replace unique(application_id) with a partial unique
--      index enforcing at most one active ('pending' or 'accepted') offer
--      per application, allowing re-issue after 'revoked' / 'expired' /
--      'declined'.
--   4. HOD department isolation: scope HOD reads to department(s) where
--      public.departments.hod_user_id = auth.uid() (fail closed if absent).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. HOD department ownership helpers (SECURITY DEFINER, fail closed)
-- ----------------------------------------------------------------------------
create or replace function app.is_hod_for_student(
  p_tenant_id       uuid,
  p_student_user_id uuid
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_match boolean := false;
begin
  if p_tenant_id is null
     or p_student_user_id is null
     or v_uid is null
     or p_tenant_id is distinct from app.tenant_id()
     or app.user_role() <> 'hod' then
    return false;
  end if;

  if to_regclass('public.departments') is null then
    return false;
  end if;

  -- Authoritative match via Institutional Ops enrollment hierarchy
  if to_regclass('public.student_enrollments') is not null
     and to_regclass('public.batches') is not null
     and to_regclass('public.programs') is not null then
    execute $q$
      select exists (
        select 1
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
         where se.tenant_id = $1
           and se.student_user_id = $2
           and d.hod_user_id = $3
      )
    $q$
      into v_match
      using p_tenant_id, p_student_user_id, v_uid;

    if v_match then
      return true;
    end if;
  end if;

  -- Fallback match for students without an enrollment row (placement profile only)
  execute $q$
    select exists (
      select 1
        from public.placement_student_profiles psp
        join public.departments d
          on d.tenant_id = psp.tenant_id
         and d.hod_user_id = $3
       where psp.tenant_id = $1
         and psp.user_id = $2
         and psp.department is not null
         and (
           lower(trim(psp.department)) = lower(trim(d.code))
           or lower(trim(psp.department)) = lower(trim(d.name))
         )
    )
  $q$
    into v_match
    using p_tenant_id, p_student_user_id, v_uid;

  return coalesce(v_match, false);
end;
$$;

create or replace function app.is_hod_for_application(
  p_tenant_id      uuid,
  p_application_id uuid
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_student_id uuid;
begin
  if p_tenant_id is null
     or p_application_id is null
     or p_tenant_id is distinct from app.tenant_id()
     or app.user_role() <> 'hod' then
    return false;
  end if;

  select a.student_user_id
    into v_student_id
    from public.placement_applications a
   where a.tenant_id = p_tenant_id
     and a.id = p_application_id;

  if v_student_id is null then
    return false;
  end if;

  return app.is_hod_for_student(p_tenant_id, v_student_id);
end;
$$;

revoke execute on function app.is_hod_for_student(uuid, uuid) from public, anon;
grant  execute on function app.is_hod_for_student(uuid, uuid) to authenticated;
revoke execute on function app.is_hod_for_application(uuid, uuid) from public, anon;
grant  execute on function app.is_hod_for_application(uuid, uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 2. Remove broad hard-delete permissions & replace FOR ALL policies
-- ----------------------------------------------------------------------------
revoke delete on
  public.placement_student_profiles,
  public.placement_companies,
  public.placement_drives,
  public.placement_eligibility_rules,
  public.placement_applications,
  public.placement_interviews,
  public.placement_offers
from authenticated, anon, public;

drop policy if exists placement_student_profiles_officer_delete on public.placement_student_profiles;
drop policy if exists placement_companies_officer_delete on public.placement_companies;
drop policy if exists placement_drives_officer_delete on public.placement_drives;
drop policy if exists placement_eligibility_rules_officer_delete on public.placement_eligibility_rules;

-- Replace FOR ALL policies with explicit INSERT + UPDATE (no DELETE)
drop policy if exists placement_applications_officer_all on public.placement_applications;
drop policy if exists placement_applications_student_insert on public.placement_applications;
drop policy if exists placement_applications_student_withdraw on public.placement_applications;

create policy placement_applications_officer_insert on public.placement_applications
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

create policy placement_applications_officer_update on public.placement_applications
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

drop policy if exists placement_interviews_officer_write on public.placement_interviews;

create policy placement_interviews_officer_insert on public.placement_interviews
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

create policy placement_interviews_officer_update on public.placement_interviews
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

drop policy if exists placement_offers_officer_all on public.placement_offers;
drop policy if exists placement_offers_student_respond on public.placement_offers;

create policy placement_offers_officer_insert on public.placement_offers
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

create policy placement_offers_officer_update on public.placement_offers
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin')
  );

-- ----------------------------------------------------------------------------
-- 3. Offer re-issue: one active ('pending' or 'accepted') offer per application
--    Existing statuses: 'pending', 'accepted', 'declined', 'expired', 'revoked'.
-- ----------------------------------------------------------------------------
alter table public.placement_offers
  drop constraint if exists placement_offers_application_id_key;

create unique index if not exists placement_offers_one_active_per_app_idx
  on public.placement_offers (tenant_id, application_id)
  where status in ('pending', 'accepted');

-- ----------------------------------------------------------------------------
-- 4. Tighten base-table SELECT policies (column-level privacy + HOD scoping)
--    Students cannot SELECT directly from tables containing internal/sensitive
--    columns (companies contact info, applications officer notes/rejection
--    reason, history note/changed_by, interviews result/score/feedback, offers
--    notes). They read dedicated security_barrier views below.
-- ----------------------------------------------------------------------------
drop policy if exists placement_student_profiles_select on public.placement_student_profiles;
create policy placement_student_profiles_select on public.placement_student_profiles
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      user_id = (select auth.uid())
      or (select app.user_role()) in ('placement_officer', 'institution_admin')
      or (
        (select app.user_role()) = 'hod'
        and app.is_hod_for_student(tenant_id, user_id)
      )
    )
  );

drop policy if exists placement_companies_select on public.placement_companies;
create policy placement_companies_select on public.placement_companies
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin', 'hod', 'faculty')
  );

drop policy if exists placement_applications_select on public.placement_applications;
create policy placement_applications_select on public.placement_applications
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      (select app.user_role()) in ('placement_officer', 'institution_admin')
      or (
        (select app.user_role()) = 'hod'
        and app.is_hod_for_student(tenant_id, student_user_id)
      )
    )
  );

drop policy if exists placement_app_history_select on public.placement_application_history;
create policy placement_app_history_select on public.placement_application_history
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      (select app.user_role()) in ('placement_officer', 'institution_admin')
      or (
        (select app.user_role()) = 'hod'
        and app.is_hod_for_application(tenant_id, application_id)
      )
    )
  );

drop policy if exists placement_interviews_select on public.placement_interviews;
create policy placement_interviews_select on public.placement_interviews
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      (select app.user_role()) in ('placement_officer', 'institution_admin')
      or (
        (select app.user_role()) = 'hod'
        and app.is_hod_for_application(tenant_id, application_id)
      )
    )
  );

drop policy if exists placement_offers_select on public.placement_offers;
create policy placement_offers_select on public.placement_offers
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      (select app.user_role()) in ('placement_officer', 'institution_admin')
      or (
        (select app.user_role()) = 'hod'
        and app.is_hod_for_student(tenant_id, student_user_id)
      )
    )
  );

-- ----------------------------------------------------------------------------
-- 5. Recreate placement_student_academic_roster with HOD department scoping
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
          or app.user_role() in ('placement_officer', 'institution_admin')
          or (
            app.user_role() = 'hod'
            and app.is_hod_for_student(
              coalesce(le.tenant_id, psp.tenant_id),
              coalesce(le.user_id, psp.user_id)
            )
          )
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
          or app.user_role() in ('placement_officer', 'institution_admin')
        )
    $view$;
  end if;
end $$;

revoke all on public.placement_student_academic_roster from anon, public;
grant select on public.placement_student_academic_roster to authenticated;

-- ----------------------------------------------------------------------------
-- 6. Student-safe security_barrier views (zero sensitive/internal columns)
-- ----------------------------------------------------------------------------
create or replace view public.placement_companies_student
  with (security_barrier = true) as
select
  c.id,
  c.tenant_id,
  c.name,
  c.industry,
  c.description,
  c.location,
  c.website,
  c.tier,
  c.package_range_lpa,
  c.status,
  c.created_at,
  c.updated_at
from public.placement_companies c
where c.tenant_id = app.tenant_id()
  and (
    c.status = 'active'
    or exists (
      select 1
        from public.placement_drives d
       where d.tenant_id = c.tenant_id
         and d.company_id = c.id
         and d.status in ('open', 'closed', 'completed')
    )
  );

create or replace view public.placement_applications_student
  with (security_barrier = true) as
select
  a.id,
  a.tenant_id,
  a.drive_id,
  a.student_user_id,
  a.stage,
  a.resume_url,
  a.cover_note,
  a.applied_at,
  a.withdrawn_at,
  a.updated_at
from public.placement_applications a
where a.tenant_id = app.tenant_id()
  and a.student_user_id = auth.uid();

create or replace view public.placement_application_history_student
  with (security_barrier = true) as
select
  h.id,
  h.tenant_id,
  h.application_id,
  h.from_stage,
  h.to_stage,
  h.created_at
from public.placement_application_history h
join public.placement_applications a
  on a.id = h.application_id
 and a.tenant_id = h.tenant_id
where h.tenant_id = app.tenant_id()
  and a.student_user_id = auth.uid();

create or replace view public.placement_interviews_student
  with (security_barrier = true) as
select
  i.id,
  i.tenant_id,
  i.application_id,
  i.round_number,
  i.round_name,
  i.mode,
  i.scheduled_at,
  i.duration_minutes,
  i.location_or_link,
  case
    when i.result = 'rescheduled' then 'rescheduled'
    when i.result = 'scheduled' then 'scheduled'
    else 'completed'
  end as schedule_status,
  i.created_at,
  i.updated_at
from public.placement_interviews i
join public.placement_applications a
  on a.id = i.application_id
 and a.tenant_id = i.tenant_id
where i.tenant_id = app.tenant_id()
  and a.student_user_id = auth.uid();

create or replace view public.placement_offers_student
  with (security_barrier = true) as
select
  o.id,
  o.tenant_id,
  o.application_id,
  o.drive_id,
  o.company_id,
  o.student_user_id,
  o.offered_role,
  o.package_ctc_lpa,
  o.joining_date,
  o.offer_deadline,
  o.offer_reference,
  o.status,
  o.issued_at,
  o.responded_at,
  o.created_at,
  o.updated_at
from public.placement_offers o
where o.tenant_id = app.tenant_id()
  and o.student_user_id = auth.uid();

revoke all on
  public.placement_companies_student,
  public.placement_applications_student,
  public.placement_application_history_student,
  public.placement_interviews_student,
  public.placement_offers_student
from anon, public;

grant select on
  public.placement_companies_student,
  public.placement_applications_student,
  public.placement_application_history_student,
  public.placement_interviews_student,
  public.placement_offers_student
to authenticated;

-- ----------------------------------------------------------------------------
-- 7. Student SECURITY DEFINER mutation RPCs (safe projections returned)
-- ----------------------------------------------------------------------------
create or replace function public.placement_student_apply_to_drive(
  p_drive_id   uuid,
  p_resume_url text default null,
  p_cover_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant_id uuid := app.tenant_id();
  v_uid       uuid := auth.uid();
  v_drive     record;
  v_created   record;
begin
  if v_tenant_id is null or v_uid is null or app.user_role() <> 'student' then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  select d.id, d.status, d.application_open_at, d.application_deadline
    into v_drive
    from public.placement_drives d
   where d.tenant_id = v_tenant_id
     and d.id = p_drive_id;

  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_drive.status <> 'open'
     or now() < v_drive.application_open_at
     or now() > v_drive.application_deadline then
    raise exception 'DRIVE_CLOSED' using errcode = 'P0001';
  end if;

  insert into public.placement_applications (
    tenant_id,
    drive_id,
    student_user_id,
    stage,
    resume_url,
    cover_note
  )
  values (
    v_tenant_id,
    p_drive_id,
    v_uid,
    'applied',
    nullif(trim(coalesce(p_resume_url, '')), ''),
    nullif(trim(coalesce(p_cover_note, '')), '')
  )
  returning id, drive_id, student_user_id, stage, resume_url, cover_note,
            applied_at, withdrawn_at, updated_at
    into v_created;

  return jsonb_build_object(
    'id', v_created.id,
    'drive_id', v_created.drive_id,
    'student_user_id', v_created.student_user_id,
    'stage', v_created.stage,
    'resume_url', v_created.resume_url,
    'cover_note', v_created.cover_note,
    'applied_at', v_created.applied_at,
    'withdrawn_at', v_created.withdrawn_at,
    'updated_at', v_created.updated_at
  );
end;
$$;

create or replace function public.placement_student_withdraw_application(
  p_application_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant_id uuid := app.tenant_id();
  v_uid       uuid := auth.uid();
  v_existing  record;
  v_updated   record;
begin
  if v_tenant_id is null or v_uid is null or app.user_role() <> 'student' then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  select a.id, a.student_user_id, a.stage
    into v_existing
    from public.placement_applications a
   where a.tenant_id = v_tenant_id
     and a.id = p_application_id
   for update;

  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_existing.student_user_id <> v_uid then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if v_existing.stage not in ('applied', 'under_review', 'shortlisted') then
    raise exception 'WITHDRAW_NOT_ALLOWED' using errcode = 'P0001';
  end if;

  update public.placement_applications
     set stage = 'withdrawn',
         withdrawn_at = coalesce(withdrawn_at, now())
   where tenant_id = v_tenant_id
     and id = p_application_id
   returning id, drive_id, student_user_id, stage, resume_url, cover_note,
             applied_at, withdrawn_at, updated_at
     into v_updated;

  return jsonb_build_object(
    'id', v_updated.id,
    'drive_id', v_updated.drive_id,
    'student_user_id', v_updated.student_user_id,
    'stage', v_updated.stage,
    'resume_url', v_updated.resume_url,
    'cover_note', v_updated.cover_note,
    'applied_at', v_updated.applied_at,
    'withdrawn_at', v_updated.withdrawn_at,
    'updated_at', v_updated.updated_at
  );
end;
$$;

create or replace function public.placement_student_respond_offer(
  p_offer_id uuid,
  p_status   text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant_id       uuid := app.tenant_id();
  v_uid             uuid := auth.uid();
  v_existing        record;
  v_allow_multiple  boolean := false;
  v_has_accepted    boolean := false;
  v_updated         record;
begin
  if v_tenant_id is null or v_uid is null or app.user_role() <> 'student' then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if p_status is null or p_status not in ('accepted', 'declined') then
    raise exception 'INVALID_OFFER_TRANSITION' using errcode = 'P0001';
  end if;

  select o.id, o.drive_id, o.student_user_id, o.status, o.offer_deadline
    into v_existing
    from public.placement_offers o
   where o.tenant_id = v_tenant_id
     and o.id = p_offer_id
   for update;

  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_existing.student_user_id <> v_uid then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if v_existing.status <> 'pending' then
    raise exception 'INVALID_OFFER_TRANSITION' using errcode = 'P0001';
  end if;

  if p_status = 'accepted' then
    if v_existing.offer_deadline is not null
       and (now() at time zone 'UTC')::date > v_existing.offer_deadline then
      raise exception 'OFFER_EXPIRED' using errcode = 'P0001';
    end if;

    select coalesce(r.allow_already_placed, false)
      into v_allow_multiple
      from public.placement_eligibility_rules r
     where r.tenant_id = v_tenant_id
       and r.drive_id = v_existing.drive_id;

    select exists (
      select 1
        from public.placement_offers o2
       where o2.tenant_id = v_tenant_id
         and o2.student_user_id = v_uid
         and o2.status = 'accepted'
         and o2.id <> p_offer_id
    ) into v_has_accepted;

    if v_has_accepted and not coalesce(v_allow_multiple, false) then
      raise exception 'ALREADY_PLACED' using errcode = 'P0001';
    end if;
  end if;

  update public.placement_offers
     set status = p_status,
         responded_at = now()
   where tenant_id = v_tenant_id
     and id = p_offer_id
   returning id, application_id, drive_id, company_id, student_user_id,
             offered_role, package_ctc_lpa, joining_date, offer_deadline,
             offer_reference, status, issued_at, responded_at, updated_at
     into v_updated;

  return jsonb_build_object(
    'id', v_updated.id,
    'application_id', v_updated.application_id,
    'drive_id', v_updated.drive_id,
    'company_id', v_updated.company_id,
    'student_user_id', v_updated.student_user_id,
    'offered_role', v_updated.offered_role,
    'package_ctc_lpa', v_updated.package_ctc_lpa,
    'joining_date', v_updated.joining_date,
    'offer_deadline', v_updated.offer_deadline,
    'offer_reference', v_updated.offer_reference,
    'status', v_updated.status,
    'issued_at', v_updated.issued_at,
    'responded_at', v_updated.responded_at,
    'updated_at', v_updated.updated_at
  );
end;
$$;

revoke execute on function public.placement_student_apply_to_drive(uuid, text, text) from public, anon;
grant  execute on function public.placement_student_apply_to_drive(uuid, text, text) to authenticated;

revoke execute on function public.placement_student_withdraw_application(uuid) from public, anon;
grant  execute on function public.placement_student_withdraw_application(uuid) to authenticated;

revoke execute on function public.placement_student_respond_offer(uuid, text) from public, anon;
grant  execute on function public.placement_student_respond_offer(uuid, text) to authenticated;