-- Placements Module Demo Seed for "RMKEC Demo"
-- SYNTHETIC DATA ONLY. Safe to run multiple times after seed_demo.sql.

do $$
declare
  v_tenant_id    uuid;
  v_officer_id   uuid;
  v_student1_id  uuid;
  v_student2_id  uuid;
  v_co_meridian  uuid;
  v_co_northstar uuid;
  v_co_veridian  uuid;
  v_co_crestline uuid;
  v_drive_1      uuid;
  v_drive_2      uuid;
  v_drive_3      uuid;
begin
  select id into v_tenant_id from public.tenants where slug = 'rmkec-demo' and deleted_at is null limit 1;
  if v_tenant_id is null then
    raise notice 'SKIPPED: run seed_demo.sql first to create RMKEC Demo tenant.';
    return;
  end if;

  select user_id into v_officer_id
    from public.memberships
   where tenant_id = v_tenant_id and role = 'placement_officer' and deleted_at is null
   limit 1;

  select user_id into v_student1_id
    from public.memberships
   where tenant_id = v_tenant_id and lower(email) = 'student@demo.rmkec.test' and deleted_at is null
   limit 1;

  select user_id into v_student2_id
    from public.memberships
   where tenant_id = v_tenant_id and lower(email) = 'student2@demo.rmkec.test' and deleted_at is null
   limit 1;

  -- Companies (synthetic fictional organizations)
  insert into public.placement_companies (tenant_id, name, industry, website, location, description, contact_name, contact_email, contact_phone, status, created_by)
  values
    (v_tenant_id, 'Meridian Systems', 'Enterprise Software', 'https://meridian-systems.example.test', 'Chennai, TN', 'Cloud-native enterprise workflow and analytics platforms.', 'Ananya Rao', 'campus@meridian-systems.example.test', '+91-44-4000-1101', 'active', v_officer_id),
    (v_tenant_id, 'Northstar Analytics', 'Data & Analytics', 'https://northstar-analytics.example.test', 'Bengaluru, KA', 'Applied data engineering and BI solutions for manufacturing.', 'Vikram Menon', 'talent@northstar-analytics.example.test', '+91-80-4000-2202', 'active', v_officer_id),
    (v_tenant_id, 'Veridian Cloud', 'Cloud Infrastructure', 'https://veridian-cloud.example.test', 'Hyderabad, TS', 'Distributed storage and reliability engineering services.', 'Priya Subramanian', 'university@veridian-cloud.example.test', '+91-40-4000-3303', 'active', v_officer_id),
    (v_tenant_id, 'Crestline Engineering', 'Core Engineering', 'https://crestline-eng.example.test', 'Coimbatore, TN', 'Embedded systems and industrial automation hardware.', 'Karthik Iyer', 'hr@crestline-eng.example.test', '+91-422-4000-4404', 'active', v_officer_id)
  on conflict (tenant_id, lower(trim(name))) where deleted_at is null do nothing;

  select id into v_co_meridian from public.placement_companies where tenant_id = v_tenant_id and lower(trim(name)) = 'meridian systems' and deleted_at is null limit 1;
  select id into v_co_northstar from public.placement_companies where tenant_id = v_tenant_id and lower(trim(name)) = 'northstar analytics' and deleted_at is null limit 1;
  select id into v_co_veridian from public.placement_companies where tenant_id = v_tenant_id and lower(trim(name)) = 'veridian cloud' and deleted_at is null limit 1;
  select id into v_co_crestline from public.placement_companies where tenant_id = v_tenant_id and lower(trim(name)) = 'crestline engineering' and deleted_at is null limit 1;

  -- Drives
  if not exists (select 1 from public.placement_drives where tenant_id = v_tenant_id and title = 'Associate Software Engineer' and deleted_at is null) then
    insert into public.placement_drives (
      tenant_id, company_id, title, job_description, job_type, work_location,
      package_ctc, package_numeric, positions_available,
      application_open_at, application_close_at, drive_date, interview_date, status, created_by
    ) values (
      v_tenant_id, v_co_meridian, 'Associate Software Engineer',
      'Build scalable TypeScript and PostgreSQL services across Meridian enterprise products. Includes structured 12-week onboarding.',
      'full_time', 'Chennai (Hybrid)', '8.5 LPA', 8.5, 18,
      now() - interval '5 days', now() + interval '14 days', now() + interval '18 days', now() + interval '20 days',
      'published', v_officer_id
    ) returning id into v_drive_1;

    insert into public.placement_eligibility_rules (
      tenant_id, drive_id, allowed_departments, allowed_programs, allowed_batches, graduation_years, min_cgpa, max_backlogs, additional_notes
    ) values (
      v_tenant_id, v_drive_1, '{CSE,IT,ECE}', '{B.E.,B.Tech}', '{2023-2027,2022-2026}', '{2026,2027}', 7.00, 0,
      'No active arrears at the time of assessment.'
    );
  end if;

  if not exists (select 1 from public.placement_drives where tenant_id = v_tenant_id and title = 'Data Engineering Intern (PPO)' and deleted_at is null) then
    insert into public.placement_drives (
      tenant_id, company_id, title, job_description, job_type, work_location,
      package_ctc, package_numeric, positions_available,
      application_open_at, application_close_at, drive_date, interview_date, status, created_by
    ) values (
      v_tenant_id, v_co_northstar, 'Data Engineering Intern (PPO)',
      'Six-month paid internship building SQL pipelines and quality checks with full-time conversion opportunity.',
      'internship_to_ppo', 'Bengaluru', '₹35,000/mo · 9.0 LPA PPO', 9.0, 10,
      now() - interval '3 days', now() + interval '10 days', now() + interval '14 days', now() + interval '16 days',
      'published', v_officer_id
    ) returning id into v_drive_2;

    insert into public.placement_eligibility_rules (
      tenant_id, drive_id, allowed_departments, allowed_programs, allowed_batches, graduation_years, min_cgpa, max_backlogs, additional_notes
    ) values (
      v_tenant_id, v_drive_2, '{CSE,IT,AIDS}', '{B.E.,B.Tech}', '{}', '{2026,2027}', 7.50, 0,
      'Strong SQL and Python fundamentals preferred.'
    );
  end if;

  if not exists (select 1 from public.placement_drives where tenant_id = v_tenant_id and title = 'Embedded Systems Trainee' and deleted_at is null) then
    insert into public.placement_drives (
      tenant_id, company_id, title, job_description, job_type, work_location,
      package_ctc, package_numeric, positions_available,
      application_open_at, application_close_at, drive_date, interview_date, status, created_by
    ) values (
      v_tenant_id, v_co_crestline, 'Embedded Systems Trainee',
      'Firmware verification and industrial controller testing on ARM Cortex hardware.',
      'full_time', 'Coimbatore', '6.2 LPA', 6.2, 12,
      now() - interval '20 days', now() - interval '5 days', now() - interval '3 days', now() - interval '1 day',
      'closed', v_officer_id
    ) returning id into v_drive_3;

    insert into public.placement_eligibility_rules (
      tenant_id, drive_id, allowed_departments, allowed_programs, allowed_batches, graduation_years, min_cgpa, max_backlogs, additional_notes
    ) values (
      v_tenant_id, v_drive_3, '{ECE,EEE,MECH}', '{B.E.}', '{}', '{2026,2027}', 6.50, 1,
      'Core electronics or mechanical background.'
    );
  end if;

  -- Announcements
  if not exists (select 1 from public.placement_announcements where tenant_id = v_tenant_id and deleted_at is null) then
    insert into public.placement_announcements (tenant_id, drive_id, title, body, audience_departments, created_by)
    values
      (v_tenant_id, v_drive_1, 'Meridian Systems Pre-Placement Briefing', 'All eligible CSE, IT, and ECE students should attend the briefing in Main Auditorium on Friday at 10:30 AM.', '{CSE,IT,ECE}', v_officer_id),
      (v_tenant_id, null, 'Semester Placement Readiness Checklist', 'Ensure your academic transcripts and resume PDF are verified with your department coordinator before drive deadlines.', '{}', v_officer_id);
  end if;

  -- Sample applications for demo students if they exist
  if v_student1_id is not null and v_drive_1 is not null then
    insert into public.placement_applications (tenant_id, drive_id, student_id, status, student_note)
    values (v_tenant_id, v_drive_1, v_student1_id, 'shortlisted', 'Interested in backend systems and database engineering.')
    on conflict (tenant_id, drive_id, student_id) do nothing;
  end if;

  if v_student2_id is not null and v_drive_1 is not null then
    insert into public.placement_applications (tenant_id, drive_id, student_id, status, student_note)
    values (v_tenant_id, v_drive_1, v_student2_id, 'applied', 'Excited to apply for the Associate Software Engineer role.')
    on conflict (tenant_id, drive_id, student_id) do nothing;
  end if;
end $$;
