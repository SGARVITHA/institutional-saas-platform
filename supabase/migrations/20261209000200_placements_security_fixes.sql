-- ============================================================================
-- CampusOps Placements Module: Follow-up Security & Integrity Fixes
-- Additive migration following:
--   - 20261209000000_placements_module.sql
--   - 20261209000100_placements_hardening.sql
--
-- Addresses:
--   H1. Full DB-side eligibility enforcement in placement_student_apply_to_drive
--   H2. Per-student transaction advisory lock in placement_student_respond_offer
--       (eliminates concurrent double-acceptance race condition)
--   M3. HOD fallback no longer overrides an enrollment in another department
--   M4. Column-level UPDATE grants + finalized offer immutability trigger
--   M5. Student profile self-insert requires enrollment_id IS NULL and valid created_by
--   M6. Faculty excluded from base placement_companies (no recruiter PII/notes)
--   M7. URL scheme (http/https) and length CHECK constraints (NOT VALID for safe rollout)
--   M8. Change placement history/interview/application FKs to ON DELETE RESTRICT
--   L9. Explicit REVOKE EXECUTE on app.* internal trigger/helper functions
--
-- Unavoidable administrative cascades (documented):
--   - references public.tenants (id) on delete cascade (full tenant erasure)
--   - references auth.users (id) on delete cascade on student_user_id/user_id
--     (administrative account deletion / GDPR-DPDP erasure requests)
--   All normal authenticated operations have zero DELETE privileges.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. M3: Fix app.is_hod_for_student() so stale profile department cannot
--    override an authoritative enrollment in a different department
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
  v_uid            uuid := auth.uid();
  v_has_enrollment boolean := false;
  v_match          boolean := false;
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

  -- If the student has ANY enrollment row in this tenant, enrollment department
  -- ownership is authoritative — never fall through to stale profile snapshot.
  if to_regclass('public.student_enrollments') is not null
     and to_regclass('public.batches') is not null
     and to_regclass('public.programs') is not null then
    execute $q$
      select exists (
        select 1
          from public.student_enrollments se
         where se.tenant_id = $1
           and se.student_user_id = $2
      )
    $q$
      into v_has_enrollment
      using p_tenant_id, p_student_user_id;

    if v_has_enrollment then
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

      return coalesce(v_match, false);
    end if;
  end if;

  -- Fallback strictly for students with NO enrollment rows in this tenant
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

-- ----------------------------------------------------------------------------
-- 2. H1: Internal DB-side eligibility evaluator (matches placements.eligibility.ts)
-- ----------------------------------------------------------------------------
create or replace function app.check_student_drive_eligibility(
  p_tenant_id       uuid,
  p_student_user_id uuid,
  p_drive_id        uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_psp            record;
  v_enr            record;
  v_has_enr        boolean := false;
  v_has_psp        boolean := false;
  v_rule           record;
  v_has_rule       boolean := false;
  v_dept_code      text;
  v_dept_name      text;
  v_prog_name      text;
  v_prog_degree    text;
  v_batch_name     text;
  v_acad_year      text;
  v_grad_year      integer;
  v_cgpa           numeric(4, 2);
  v_backlogs       integer;
  v_standing       text;
  v_is_placed      boolean := false;
  v_reasons        text[] := '{}';
  v_year_text      text;
  v_year_int       integer;
begin
  select psp.department, psp.program, psp.batch, psp.graduation_year,
         psp.cgpa, psp.active_backlogs, psp.academic_standing, psp.resume_url
    into v_psp
    from public.placement_student_profiles psp
   where psp.tenant_id = p_tenant_id
     and psp.user_id = p_student_user_id;
  v_has_psp := found;

  if to_regclass('public.student_enrollments') is not null
     and to_regclass('public.batches') is not null
     and to_regclass('public.programs') is not null
     and to_regclass('public.departments') is not null then
    execute $q$
      select se.cgpa,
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
       where se.tenant_id = $1
         and se.student_user_id = $2
       order by b.semester desc, se.created_at desc
       limit 1
    $q$
      into v_enr
      using p_tenant_id, p_student_user_id;
    v_has_enr := found;
  end if;

  if not v_has_enr and not v_has_psp then
    return jsonb_build_object(
      'eligible', false,
      'code', 'PROFILE_REQUIRED',
      'reasons', jsonb_build_array('Academic placement profile is not configured.')
    );
  end if;

  if v_has_enr then
    v_dept_code   := nullif(trim(coalesce(v_enr.department_code, '')), '');
    v_dept_name   := nullif(trim(coalesce(v_enr.department_name, '')), '');
    v_prog_name   := nullif(trim(coalesce(v_enr.program_name, '')), '');
    v_prog_degree := nullif(trim(coalesce(v_enr.degree_type, '')), '');
    v_batch_name  := nullif(trim(coalesce(v_enr.batch_name, '')), '');
    v_acad_year   := nullif(trim(coalesce(v_enr.academic_year, '')), '');
    v_cgpa        := coalesce(v_enr.cgpa, case when v_has_psp then v_psp.cgpa else null end, 0.00);
  else
    v_dept_code   := nullif(trim(coalesce(v_psp.department, '')), '');
    v_dept_name   := v_dept_code;
    v_prog_name   := nullif(trim(coalesce(v_psp.program, '')), '');
    v_prog_degree := v_prog_name;
    v_batch_name  := nullif(trim(coalesce(v_psp.batch, '')), '');
    v_acad_year   := v_batch_name;
    v_cgpa        := coalesce(v_psp.cgpa, 0.00);
  end if;

  if v_has_psp and v_psp.graduation_year is not null then
    v_grad_year := v_psp.graduation_year;
  elsif v_acad_year is not null and v_acad_year ~ '[0-9]{4}\s*$' then
    v_year_text := substring(v_acad_year from '([0-9]{4})\s*$');
    v_year_int  := v_year_text::integer;
    if v_year_int between 2000 and 2100 then
      v_grad_year := v_year_int;
    else
      v_grad_year := extract(year from now())::integer;
    end if;
  else
    v_grad_year := extract(year from now())::integer;
  end if;

  v_backlogs := coalesce(case when v_has_psp then v_psp.active_backlogs else 0 end, 0);
  v_standing := coalesce(case when v_has_psp then v_psp.academic_standing else 'good' end, 'good');

  select r.min_cgpa,
         r.max_active_backlogs,
         r.allowed_departments,
         r.allowed_programs,
         r.allowed_batches,
         r.allowed_graduation_years,
         r.allow_already_placed
    into v_rule
    from public.placement_eligibility_rules r
   where r.tenant_id = p_tenant_id
     and r.drive_id = p_drive_id;
  v_has_rule := found;

  if not v_has_rule then
    select 0.00::numeric(4,2) as min_cgpa,
           0::integer         as max_active_backlogs,
           '{}'::text[]       as allowed_departments,
           '{}'::text[]       as allowed_programs,
           '{}'::text[]       as allowed_batches,
           '{}'::integer[]    as allowed_graduation_years,
           false              as allow_already_placed
      into v_rule;
  end if;

  if v_cgpa < v_rule.min_cgpa then
    v_reasons := array_append(v_reasons, format('Minimum CGPA: expected >= %s, got %s', v_rule.min_cgpa, v_cgpa));
  end if;

  if v_backlogs > v_rule.max_active_backlogs then
    v_reasons := array_append(v_reasons, format('Active Backlogs: expected <= %s, got %s', v_rule.max_active_backlogs, v_backlogs));
  end if;

  if cardinality(v_rule.allowed_departments) > 0 then
    if not exists (
      select 1
        from unnest(v_rule.allowed_departments) as ad
       where lower(trim(ad)) in (lower(coalesce(v_dept_code, '')), lower(coalesce(v_dept_name, '')))
         and lower(trim(ad)) <> ''
    ) then
      v_reasons := array_append(v_reasons, format('Department not eligible: %s', coalesce(v_dept_code, v_dept_name, 'Unknown')));
    end if;
  end if;

  if cardinality(v_rule.allowed_programs) > 0 then
    if not exists (
      select 1
        from unnest(v_rule.allowed_programs) as ap
       where lower(trim(ap)) in (lower(coalesce(v_prog_name, '')), lower(coalesce(v_prog_degree, '')))
         and lower(trim(ap)) <> ''
    ) then
      v_reasons := array_append(v_reasons, format('Program not eligible: %s', coalesce(v_prog_name, v_prog_degree, 'Unknown')));
    end if;
  end if;

  if cardinality(v_rule.allowed_batches) > 0 then
    if not exists (
      select 1
        from unnest(v_rule.allowed_batches) as ab
       where lower(trim(ab)) in (lower(coalesce(v_batch_name, '')), lower(coalesce(v_acad_year, '')))
         and lower(trim(ab)) <> ''
    ) then
      v_reasons := array_append(v_reasons, format('Batch not eligible: %s', coalesce(v_batch_name, v_acad_year, 'Unknown')));
    end if;
  end if;

  if cardinality(v_rule.allowed_graduation_years) > 0 then
    if not (v_grad_year = any (v_rule.allowed_graduation_years)) then
      v_reasons := array_append(v_reasons, format('Graduation Year not eligible: %s', v_grad_year));
    end if;
  end if;

  if v_standing <> 'good' then
    v_reasons := array_append(v_reasons, 'Academic Standing: must be in good standing');
  end if;

  if not v_rule.allow_already_placed then
    select exists (
      select 1
        from public.placement_offers o
       where o.tenant_id = p_tenant_id
         and o.student_user_id = p_student_user_id
         and o.status = 'accepted'
    ) into v_is_placed;

    if v_is_placed then
      v_reasons := array_append(v_reasons, 'Placement Policy: already placed with an accepted offer');
    end if;
  end if;

  return jsonb_build_object(
    'eligible', (cardinality(v_reasons) = 0),
    'code', case when cardinality(v_reasons) = 0 then null else 'NOT_ELIGIBLE' end,
    'reasons', to_jsonb(v_reasons)
  );
end;
$$;

-- Replace placement_student_apply_to_drive with full eligibility + URL/length checks + per-student lock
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
  v_tenant_id    uuid := app.tenant_id();
  v_uid          uuid := auth.uid();
  v_drive        record;
  v_eval         jsonb;
  v_resume       text;
  v_cover        text;
  v_default_res  text;
  v_created      record;
begin
  if v_tenant_id is null or v_uid is null or app.user_role() <> 'student' then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  v_resume := nullif(trim(coalesce(p_resume_url, '')), '');
  v_cover  := nullif(trim(coalesce(p_cover_note, '')), '');

  if v_resume is not null then
    if char_length(v_resume) > 500 or v_resume !~* '^https?://[^\s]+$' then
      raise exception 'INVALID_RESUME_URL' using errcode = '22023';
    end if;
  end if;

  if v_cover is not null and char_length(v_cover) > 2000 then
    raise exception 'INVALID_COVER_NOTE' using errcode = '22023';
  end if;

  -- Serialize per student against concurrent offer acceptance/apply requests
  perform pg_advisory_xact_lock(
    hashtextextended(v_tenant_id::text || ':student:' || v_uid::text, 0)
  );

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

  v_eval := app.check_student_drive_eligibility(v_tenant_id, v_uid, p_drive_id);
  if coalesce((v_eval ->> 'eligible')::boolean, false) = false then
    if (v_eval ->> 'code') = 'PROFILE_REQUIRED' then
      raise exception 'PROFILE_REQUIRED' using errcode = 'P0001';
    end if;
    raise exception 'NOT_ELIGIBLE:%', coalesce(v_eval -> 'reasons' ->> 0, 'Eligibility criteria not met')
      using errcode = 'P0001';
  end if;

  if v_resume is null then
    select nullif(trim(coalesce(psp.resume_url, '')), '')
      into v_default_res
      from public.placement_student_profiles psp
     where psp.tenant_id = v_tenant_id
       and psp.user_id = v_uid;
    v_resume := v_default_res;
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
    v_resume,
    v_cover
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

-- ----------------------------------------------------------------------------
-- 3. H2: Race-free per-student transaction lock in placement_student_respond_offer
-- ----------------------------------------------------------------------------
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

  -- Serialize concurrent offer acceptances/declines for this student in this tenant
  perform pg_advisory_xact_lock(
    hashtextextended(v_tenant_id::text || ':student:' || v_uid::text, 0)
  );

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

-- ----------------------------------------------------------------------------
-- 4. M4: Column-level UPDATE grants & finalized offer immutability trigger
-- ----------------------------------------------------------------------------
revoke update on
  public.placement_student_profiles,
  public.placement_companies,
  public.placement_drives,
  public.placement_eligibility_rules,
  public.placement_applications,
  public.placement_interviews,
  public.placement_offers
from authenticated;

grant update (
  enrollment_id, roll_number, department, program, batch, graduation_year,
  cgpa, active_backlogs, academic_standing, skills, resume_url,
  linkedin_url, portfolio_url, phone
) on public.placement_student_profiles to authenticated;

grant update (
  name, industry, description, location, website, tier, package_range_lpa,
  contact_name, contact_email, contact_phone, status, notes
) on public.placement_companies to authenticated;

grant update (
  company_id, title, role_title, employment_type, work_mode, job_description,
  work_location, ctc_lpa, stipend_monthly, openings_count,
  application_open_at, application_deadline, drive_date, status
) on public.placement_drives to authenticated;

grant update (
  min_cgpa, max_active_backlogs, allowed_departments, allowed_programs,
  allowed_batches, allowed_graduation_years, allow_already_placed,
  additional_requirements
) on public.placement_eligibility_rules to authenticated;

grant update (
  stage, resume_url, cover_note, officer_notes, rejection_reason,
  withdrawn_at, updated_by
) on public.placement_applications to authenticated;

grant update (
  round_number, round_name, mode, scheduled_at, duration_minutes,
  location_or_link, interviewer_name, result, score, feedback
) on public.placement_interviews to authenticated;

grant update (
  offered_role, package_ctc_lpa, joining_date, offer_deadline,
  offer_reference, status, notes, responded_at
) on public.placement_offers to authenticated;

create or replace function app.guard_finalized_offer_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status in ('accepted', 'declined', 'expired', 'revoked') then
    if new.offered_role is distinct from old.offered_role
       or new.package_ctc_lpa is distinct from old.package_ctc_lpa
       or new.joining_date is distinct from old.joining_date
       or new.offer_deadline is distinct from old.offer_deadline
       or new.offer_reference is distinct from old.offer_reference
       or new.responded_at is distinct from old.responded_at then
      raise exception 'Finalized offer terms are immutable'
        using errcode = '42501';
    end if;

    if new.status is distinct from old.status then
      -- Only allow formally revoking an accepted offer; all other finalized
      -- transitions are forbidden (re-issue creates a new offer row).
      if not (old.status = 'accepted' and new.status = 'revoked') then
        raise exception 'Cannot change finalized offer status from % to %', old.status, new.status
          using errcode = '42501';
      end if;
    end if;
  elsif old.status = 'pending' and new.status in ('accepted', 'declined') then
    new.responded_at := coalesce(old.responded_at, now());
  end if;

  return new;
end;
$$;

drop trigger if exists placement_offers_guard_finalized on public.placement_offers;
create trigger placement_offers_guard_finalized
  before update on public.placement_offers
  for each row execute function app.guard_finalized_offer_update();

-- ----------------------------------------------------------------------------
-- 5. M5: Restrict student profile self-insertion (enrollment_id & created_by)
-- ----------------------------------------------------------------------------
drop policy if exists placement_student_profiles_student_insert_own on public.placement_student_profiles;
create policy placement_student_profiles_student_insert_own on public.placement_student_profiles
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) = 'student'
    and user_id = (select auth.uid())
    and enrollment_id is null
    and (created_by is null or created_by = (select auth.uid()))
    and roll_number is null
    and department is null
    and program is null
    and batch is null
    and graduation_year is null
    and cgpa is null
    and active_backlogs = 0
    and academic_standing = 'good'
  );

-- ----------------------------------------------------------------------------
-- 6. M6: Remove faculty access to private recruiter contact details & notes
-- ----------------------------------------------------------------------------
drop policy if exists placement_companies_select on public.placement_companies;
create policy placement_companies_select on public.placement_companies
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) in ('placement_officer', 'institution_admin', 'hod')
  );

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
    app.user_role() = 'faculty'
    or c.status = 'active'
    or exists (
      select 1
        from public.placement_drives d
       where d.tenant_id = c.tenant_id
         and d.company_id = c.id
         and d.status in ('open', 'closed', 'completed')
    )
  );

-- ----------------------------------------------------------------------------
-- 7. M7: URL scheme (http/https) & length CHECK constraints (NOT VALID so
--    existing dev rows cannot block rollout; all new writes are strictly checked)
-- ----------------------------------------------------------------------------
alter table public.placement_student_profiles
  drop constraint if exists placement_student_profiles_resume_url_chk,
  add constraint placement_student_profiles_resume_url_chk
    check (resume_url is null or (char_length(resume_url) <= 500 and resume_url ~* '^https?://[^\s]+$')) not valid;

alter table public.placement_student_profiles
  drop constraint if exists placement_student_profiles_linkedin_url_chk,
  add constraint placement_student_profiles_linkedin_url_chk
    check (linkedin_url is null or (char_length(linkedin_url) <= 500 and linkedin_url ~* '^https?://[^\s]+$')) not valid;

alter table public.placement_student_profiles
  drop constraint if exists placement_student_profiles_portfolio_url_chk,
  add constraint placement_student_profiles_portfolio_url_chk
    check (portfolio_url is null or (char_length(portfolio_url) <= 500 and portfolio_url ~* '^https?://[^\s]+$')) not valid;

alter table public.placement_applications
  drop constraint if exists placement_applications_resume_url_chk,
  add constraint placement_applications_resume_url_chk
    check (resume_url is null or (char_length(resume_url) <= 500 and resume_url ~* '^https?://[^\s]+$')) not valid;

alter table public.placement_applications
  drop constraint if exists placement_applications_cover_note_len_chk,
  add constraint placement_applications_cover_note_len_chk
    check (cover_note is null or char_length(cover_note) <= 2000) not valid;

alter table public.placement_companies
  drop constraint if exists placement_companies_website_url_chk,
  add constraint placement_companies_website_url_chk
    check (website is null or (char_length(website) <= 500 and website ~* '^https?://[^\s]+$')) not valid;

-- ----------------------------------------------------------------------------
-- 8. M8: Change placement drive/application/history/interview FKs from
--    ON DELETE CASCADE to ON DELETE RESTRICT (protect history even from
--    privileged admin/service-role deletes).
-- ----------------------------------------------------------------------------
do $$
declare
  v_conname text;
begin
  -- placement_applications (tenant_id, drive_id) -> placement_drives
  select con.conname into v_conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    join pg_class ref on ref.oid = con.confrelid
   where nsp.nspname = 'public'
     and rel.relname = 'placement_applications'
     and ref.relname = 'placement_drives'
     and con.contype = 'f';
  if v_conname is not null then
    execute format('alter table public.placement_applications drop constraint %I', v_conname);
  end if;
  alter table public.placement_applications
    add constraint placement_applications_drive_fk
    foreign key (tenant_id, drive_id)
    references public.placement_drives (tenant_id, id) on delete restrict;

  -- placement_application_history (tenant_id, application_id) -> placement_applications
  v_conname := null;
  select con.conname into v_conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    join pg_class ref on ref.oid = con.confrelid
   where nsp.nspname = 'public'
     and rel.relname = 'placement_application_history'
     and ref.relname = 'placement_applications'
     and con.contype = 'f';
  if v_conname is not null then
    execute format('alter table public.placement_application_history drop constraint %I', v_conname);
  end if;
  alter table public.placement_application_history
    add constraint placement_app_history_application_fk
    foreign key (tenant_id, application_id)
    references public.placement_applications (tenant_id, id) on delete restrict;

  -- placement_interviews (tenant_id, application_id) -> placement_applications
  v_conname := null;
  select con.conname into v_conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    join pg_class ref on ref.oid = con.confrelid
   where nsp.nspname = 'public'
     and rel.relname = 'placement_interviews'
     and ref.relname = 'placement_applications'
     and con.contype = 'f';
  if v_conname is not null then
    execute format('alter table public.placement_interviews drop constraint %I', v_conname);
  end if;
  alter table public.placement_interviews
    add constraint placement_interviews_application_fk
    foreign key (tenant_id, application_id)
    references public.placement_applications (tenant_id, id) on delete restrict;
end $$;

-- ----------------------------------------------------------------------------
-- 9. L9: Explicit REVOKE EXECUTE on internal app.* trigger/helper functions
-- ----------------------------------------------------------------------------
revoke execute on function app.verify_placement_student_tenant() from public, anon, authenticated;
revoke execute on function app.guard_student_profile_update() from public, anon, authenticated;
revoke execute on function app.guard_student_application_update() from public, anon, authenticated;
revoke execute on function app.record_placement_application_history() from public, anon, authenticated;
revoke execute on function app.guard_student_offer_response() from public, anon, authenticated;
revoke execute on function app.guard_finalized_offer_update() from public, anon, authenticated;
revoke execute on function app.check_student_drive_eligibility(uuid, uuid, uuid) from public, anon, authenticated;

revoke execute on function public.placement_student_apply_to_drive(uuid, text, text) from public, anon;
grant  execute on function public.placement_student_apply_to_drive(uuid, text, text) to authenticated;

revoke insert, update, delete, truncate on public.placement_application_history
  from authenticated, anon, public;
grant select on public.placement_application_history to authenticated;

revoke execute on function public.placement_student_respond_offer(uuid, text) from public, anon;
grant  execute on function public.placement_student_respond_offer(uuid, text) to authenticated;