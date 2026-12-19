-- Synthetic Demo Seed for Placements Module (RMKEC Demo)
-- SYNTHETIC DATA ONLY. Never run against production or pilot databases.
-- Safe to run more than once after applying all three Placements migrations in order:
--   1. 20261209000000_placements_module.sql
--   2. 20261209000100_placements_hardening.sql
--   3. 20261209000200_placements_security_fixes.sql

do $$
declare
  v_tenant_id uuid;
  v_officer_id uuid;
  v_student1_id uuid;
  v_student2_id uuid;
  v_co_meridian uuid;
  v_co_northstar uuid;
  v_drive_sde uuid;
  v_drive_data uuid;
  v_app_id uuid;
begin
  select id into v_tenant_id from public.tenants where slug = 'rmkec-demo' limit 1;
  if v_tenant_id is null then
    raise notice 'SKIPPED: rmkec-demo tenant not found.';
    return;
  end if;

  select user_id into v_officer_id
    from public.memberships
   where tenant_id = v_tenant_id and role = 'placement_officer' and deleted_at is null
   limit 1;

  select user_id into v_student1_id
    from public.memberships
   where tenant_id = v_tenant_id and role = 'student' and email = 'student@demo.rmkec.test' and deleted_at is null
   limit 1;

  select user_id into v_student2_id
    from public.memberships
   where tenant_id = v_tenant_id and role = 'student' and email = 'student2@demo.rmkec.test' and deleted_at is null
   limit 1;

  if v_student1_id is not null then
    insert into public.placement_student_profiles
      (tenant_id, user_id, roll_number, department, program, batch, graduation_year, cgpa, active_backlogs, academic_standing, skills, created_by)
    values
      (v_tenant_id, v_student1_id, '24CS082', 'CSE', 'B.Tech', '2027', 2027, 8.65, 0, 'good', '{TypeScript,React,PostgreSQL}', v_officer_id)
    on conflict (tenant_id, user_id) do nothing;
  end if;

  if v_student2_id is not null then
    insert into public.placement_student_profiles
      (tenant_id, user_id, roll_number, department, program, batch, graduation_year, cgpa, active_backlogs, academic_standing, skills, created_by)
    values
      (v_tenant_id, v_student2_id, '24IT041', 'IT', 'B.Tech', '2027', 2027, 7.90, 0, 'good', '{Python,SQL,Data Analysis}', v_officer_id)
    on conflict (tenant_id, user_id) do nothing;
  end if;

  insert into public.placement_companies
    (tenant_id, name, industry, description, location, website, tier, package_range_lpa, contact_name, contact_email, status, created_by)
  values
    (v_tenant_id, 'Meridian Systems', 'Enterprise Cloud', 'Cloud-native infrastructure and developer tooling.', 'Chennai', 'https://meridian.example.test', 'dream', '10 - 14 LPA', 'Ananya Krishnan', 'campus@meridian.example.test', 'active', v_officer_id)
  on conflict (tenant_id, lower(trim(name))) do update set updated_at = now()
  returning id into v_co_meridian;

  insert into public.placement_companies
    (tenant_id, name, industry, description, location, website, tier, package_range_lpa, contact_name, contact_email, status, created_by)
  values
    (v_tenant_id, 'Northstar Analytics', 'Data Engineering', 'Applied analytics and data platform engineering.', 'Bengaluru', 'https://northstar.example.test', 'core', '7.5 - 9.5 LPA', 'Karthik Subramanian', 'talent@northstar.example.test', 'active', v_officer_id)
  on conflict (tenant_id, lower(trim(name))) do update set updated_at = now()
  returning id into v_co_northstar;

  select id into v_drive_sde
    from public.placement_drives
   where tenant_id = v_tenant_id and company_id = v_co_meridian and title = 'Meridian Campus Drive 2027'
   limit 1;

  if v_drive_sde is null then
    insert into public.placement_drives
      (tenant_id, company_id, title, role_title, employment_type, work_mode, job_description, work_location, ctc_lpa, openings_count, application_open_at, application_deadline, drive_date, status, created_by)
    values
      (v_tenant_id, v_co_meridian, 'Meridian Campus Drive 2027', 'Software Engineer I', 'full_time', 'hybrid', 'Build distributed backend services and React web applications.', 'Chennai', 12.00, 8, now() - interval '2 days', now() + interval '21 days', now() + interval '28 days', 'open', v_officer_id)
    returning id into v_drive_sde;

    insert into public.placement_eligibility_rules
      (tenant_id, drive_id, min_cgpa, max_active_backlogs, allowed_departments, allowed_programs, allowed_graduation_years, allow_already_placed, created_by)
    values
      (v_tenant_id, v_drive_sde, 7.50, 0, '{CSE,IT,ECE}', '{B.Tech}', '{2027}', false, v_officer_id);
  end if;

  select id into v_drive_data
    from public.placement_drives
   where tenant_id = v_tenant_id and company_id = v_co_northstar and title = 'Northstar Analyst Internship'
   limit 1;

  if v_drive_data is null then
    insert into public.placement_drives
      (tenant_id, company_id, title, role_title, employment_type, work_mode, job_description, work_location, ctc_lpa, stipend_monthly, openings_count, application_open_at, application_deadline, drive_date, status, created_by)
    values
      (v_tenant_id, v_co_northstar, 'Northstar Analyst Internship', 'Associate Data Analyst', 'internship_ppo', 'on_site', 'Analyze operational datasets and build SQL reporting pipelines.', 'Bengaluru', 8.50, 35000, 6, now() - interval '1 day', now() + interval '18 days', now() + interval '25 days', 'open', v_officer_id)
    returning id into v_drive_data;

    insert into public.placement_eligibility_rules
      (tenant_id, drive_id, min_cgpa, max_active_backlogs, allowed_departments, allowed_programs, allowed_graduation_years, allow_already_placed, created_by)
    values
      (v_tenant_id, v_drive_data, 7.00, 1, '{CSE,IT}', '{B.Tech}', '{2027}', false, v_officer_id);
  end if;

  if v_student2_id is not null and v_drive_data is not null then
    select id into v_app_id
      from public.placement_applications
     where tenant_id = v_tenant_id and drive_id = v_drive_data and student_user_id = v_student2_id and stage <> 'withdrawn'
     limit 1;

    if v_app_id is null then
      insert into public.placement_applications
        (tenant_id, drive_id, student_user_id, stage, cover_note)
      values
        (v_tenant_id, v_drive_data, v_student2_id, 'shortlisted', 'Interested in SQL analytics and reporting pipelines.')
      returning id into v_app_id;

      insert into public.placement_interviews
        (tenant_id, application_id, round_number, round_name, mode, scheduled_at, duration_minutes, location_or_link, interviewer_name, result, created_by)
      values
        (v_tenant_id, v_app_id, 1, 'Technical Screening', 'online', now() + interval '4 days', 45, 'https://meet.example.test/northstar-r1', 'Raghav Menon', 'scheduled', v_officer_id);
    end if;
  end if;
end $$;
