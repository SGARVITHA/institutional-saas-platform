-- CampusOps Placements Module: tenant isolation, composite FK & RBAC verification (pgTAP)
-- Run in staging/local Supabase after 20261209000000_placements_module.sql with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(39);

-- Synthetic fixtures created as database owner
insert into public.tenants (id, name, slug, allowed_email_domains) values
  ('11111111-1111-4111-8111-111111111111', 'RMKEC Demo', 'rmkec-test', '{rmkec.test}'),
  ('22222222-2222-4222-8222-222222222222', 'Other College', 'other-test', '{other.test}');

insert into auth.users (id, email, email_confirmed_at) values
  ('11111111-aaaa-4aaa-8aaa-111111111111', 'tpo@rmkec.test', now()),
  ('11111111-bbbb-4bbb-8bbb-111111111111', 'stu1@rmkec.test', now()),
  ('11111111-cccc-4ccc-8ccc-111111111111', 'stu2@rmkec.test', now()),
  ('11111111-dddd-4ddd-8ddd-111111111111', 'hod@rmkec.test', now()),
  ('22222222-aaaa-4aaa-8aaa-222222222222', 'tpo@other.test', now());

insert into public.profiles (id, tenant_id, full_name, email) values
  ('11111111-aaaa-4aaa-8aaa-111111111111', '11111111-1111-4111-8111-111111111111', 'Officer A', 'tpo@rmkec.test'),
  ('11111111-bbbb-4bbb-8bbb-111111111111', '11111111-1111-4111-8111-111111111111', 'Student A1', 'stu1@rmkec.test'),
  ('11111111-cccc-4ccc-8ccc-111111111111', '11111111-1111-4111-8111-111111111111', 'Student A2', 'stu2@rmkec.test'),
  ('11111111-dddd-4ddd-8ddd-111111111111', '11111111-1111-4111-8111-111111111111', 'HOD A', 'hod@rmkec.test'),
  ('22222222-aaaa-4aaa-8aaa-222222222222', '22222222-2222-4222-8222-222222222222', 'Officer B', 'tpo@other.test');

insert into public.memberships (tenant_id, user_id, role, email, full_name, status) values
  ('11111111-1111-4111-8111-111111111111', '11111111-aaaa-4aaa-8aaa-111111111111', 'placement_officer', 'tpo@rmkec.test', 'Officer A', 'active'),
  ('11111111-1111-4111-8111-111111111111', '11111111-bbbb-4bbb-8bbb-111111111111', 'student', 'stu1@rmkec.test', 'Student A1', 'active'),
  ('11111111-1111-4111-8111-111111111111', '11111111-cccc-4ccc-8ccc-111111111111', 'student', 'stu2@rmkec.test', 'Student A2', 'active'),
  ('11111111-1111-4111-8111-111111111111', '11111111-dddd-4ddd-8ddd-111111111111', 'hod', 'hod@rmkec.test', 'HOD A', 'active'),
  ('22222222-2222-4222-8222-222222222222', '22222222-aaaa-4aaa-8aaa-222222222222', 'placement_officer', 'tpo@other.test', 'Officer B', 'active');

insert into public.placement_student_profiles (tenant_id, user_id, roll_number, department, program, batch, graduation_year, cgpa, active_backlogs) values
  ('11111111-1111-4111-8111-111111111111', '11111111-bbbb-4bbb-8bbb-111111111111', 'RMK001', 'CSE', 'B.Tech', '2027', 2027, 8.75, 0),
  ('11111111-1111-4111-8111-111111111111', '11111111-cccc-4ccc-8ccc-111111111111', 'RMK002', 'IT', 'B.Tech', '2027', 2027, 8.10, 0);

insert into public.placement_companies (id, tenant_id, name, industry, location, contact_name, contact_email, status) values
  ('c1111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'Acme Cloud', 'Cloud', 'Chennai', 'Recruiter A', 'hr@acme.test', 'active'),
  ('c2222222-2222-4222-8222-222222222222', '22222222-2222-4222-8222-222222222222', 'Beta Corp', 'Software', 'Pune', 'Recruiter B', 'hr@beta.test', 'active');

insert into public.placement_drives (id, tenant_id, company_id, title, role_title, job_description, work_location, ctc_lpa, openings_count, application_open_at, application_deadline, status) values
  ('d1111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'c1111111-1111-4111-8111-111111111111', 'Acme Drive', 'SDE I', 'Backend role', 'Chennai', 12.0, 5, now() - interval '1 day', now() + interval '7 days', 'open'),
  ('d1111111-1111-4111-8111-111111111112', '11111111-1111-4111-8111-111111111111', 'c1111111-1111-4111-8111-111111111111', 'Acme Draft', 'SDE II', 'Draft role', 'Chennai', 15.0, 2, now() - interval '1 day', now() + interval '7 days', 'draft'),
  ('d2222222-2222-4222-8222-222222222222', '22222222-2222-4222-8222-222222222222', 'c2222222-2222-4222-8222-222222222222', 'Beta Drive', 'Analyst', 'Data role', 'Pune', 9.0, 3, now() - interval '1 day', now() + interval '7 days', 'open');

insert into public.placement_eligibility_rules (tenant_id, drive_id, min_cgpa, max_active_backlogs, allowed_departments) values
  ('11111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111', 7.50, 0, '{CSE,IT}'),
  ('11111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111112', 8.00, 0, '{CSE}');

-- ---------------------------------------------------------------
-- Database-level cross-tenant FK & duplicate name guards
-- ---------------------------------------------------------------
select throws_ok(
  $$insert into public.placement_companies (tenant_id, name, industry, location, contact_name, contact_email)
    values ('11111111-1111-4111-8111-111111111111', '  acme cloud ', 'Cloud', 'Chennai', 'HR', 'hr2@acme.test')$$,
  '23505', null, 'case-insensitive duplicate company name rejected within tenant');

select throws_ok(
  $$insert into public.placement_drives (tenant_id, company_id, title, role_title, job_description, work_location, ctc_lpa, application_deadline)
    values ('11111111-1111-4111-8111-111111111111', 'c2222222-2222-4222-8222-222222222222', 'Cross Drive', 'SDE', 'Desc', 'BLR', 10.0, now() + interval '5 days')$$,
  '23503', null, 'cross-tenant company_id rejected by composite FK on placement_drives');

select throws_ok(
  $$insert into public.placement_eligibility_rules (tenant_id, drive_id, min_cgpa)
    values ('11111111-1111-4111-8111-111111111111', 'd2222222-2222-4222-8222-222222222222', 6.0)$$,
  '23503', null, 'cross-tenant drive_id rejected by composite FK on placement_eligibility_rules');

select throws_ok(
  $$insert into public.placement_applications (tenant_id, drive_id, student_user_id)
    values ('22222222-2222-4222-8222-222222222222', 'd2222222-2222-4222-8222-222222222222', '11111111-bbbb-4bbb-8bbb-111111111111')$$,
  '23503', null, 'student from tenant A rejected on tenant B application by membership trigger');

select throws_ok(
  $$insert into public.placement_applications (tenant_id, drive_id, student_user_id)
    values ('11111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111', '11111111-aaaa-4aaa-8aaa-111111111111')$$,
  '23503', null, 'non-student role rejected by membership trigger on placement_applications');

-- Seed an application, interview, and offer for Student A1
insert into public.placement_applications (id, tenant_id, drive_id, student_user_id, stage) values
  ('a1111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111', '11111111-bbbb-4bbb-8bbb-111111111111', 'selected');

insert into public.placement_interviews (id, tenant_id, application_id, round_number, round_name, scheduled_at) values
  ('e1111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'a1111111-1111-4111-8111-111111111111', 1, 'Tech Round 1', now() + interval '2 days');

select throws_ok(
  $$insert into public.placement_offers (tenant_id, application_id, drive_id, company_id, student_user_id, offered_role, package_ctc_lpa)
    values ('11111111-1111-4111-8111-111111111111', 'a1111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111', 'c1111111-1111-4111-8111-111111111111', '11111111-cccc-4ccc-8ccc-111111111111', 'SDE I', 12.0)$$,
  '23503', null, 'mismatched student_user_id rejected by composite FK on placement_offers');

insert into public.placement_offers (id, tenant_id, application_id, drive_id, company_id, student_user_id, offered_role, package_ctc_lpa, status) values
  ('f1111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'a1111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111', 'c1111111-1111-4111-8111-111111111111', '11111111-bbbb-4bbb-8bbb-111111111111', 'SDE I', 12.0, 'pending');

-- ---------------------------------------------------------------
-- Impersonate Officer A (Tenant 1)
-- ---------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-aaaa-4aaa-8aaa-111111111111","tenant_id":"11111111-1111-4111-8111-111111111111","user_role":"placement_officer"}', true);

select is((select count(*)::int from public.placement_companies), 1, 'officer A sees only tenant A companies');
select is((select count(*)::int from public.placement_drives), 2, 'officer A sees draft and open drives in tenant A');
select is((select count(*)::int from public.placement_student_profiles), 2, 'officer A sees tenant A student profiles');
select is((select count(*)::int from public.placement_application_history), 1, 'application history recorded automatically on insert');
select is((select count(*)::int from public.placement_student_academic_roster), 2, 'officer A sees tenant A roster view');

select throws_ok(
  $$insert into public.placement_companies (tenant_id, name, industry, location, contact_name, contact_email)
    values ('22222222-2222-4222-8222-222222222222', 'Spoofed', 'IT', 'Pune', 'HR', 'hr@spoof.test')$$,
  '42501', null, 'officer A cannot insert into tenant B');

-- ---------------------------------------------------------------
-- Impersonate Student A1 (Tenant 1)
-- ---------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-bbbb-4bbb-8bbb-111111111111","tenant_id":"11111111-1111-4111-8111-111111111111","user_role":"student"}', true);

select is((select count(*)::int from public.placement_drives), 1, 'student A1 only sees open/closed/completed drives, not draft');
select is((select count(*)::int from public.placement_student_profiles), 1, 'student A1 sees only own profile');
select is((select count(*)::int from public.placement_applications), 1, 'student A1 sees only own applications');
select is((select count(*)::int from public.placement_interviews), 1, 'student A1 sees only own interviews');
select is((select count(*)::int from public.placement_offers), 1, 'student A1 sees only own offers');

select throws_ok(
  $$update public.placement_student_profiles set cgpa = 9.99 where user_id = '11111111-bbbb-4bbb-8bbb-111111111111'$$,
  '42501', null, 'student cannot tamper with cgpa on own placement profile');

select lives_ok(
  $$update public.placement_student_profiles set skills = '{TypeScript,PostgreSQL}', resume_url = 'https://example.test/cv.pdf' where user_id = '11111111-bbbb-4bbb-8bbb-111111111111'$$,
  'student can update own resume_url and skills');

select throws_ok(
  $$insert into public.placement_companies (name, industry, location, contact_name, contact_email)
    values ('Student Co', 'IT', 'Chennai', 'HR', 'hr@stu.test')$$,
  '42501', null, 'student cannot create companies');

select throws_ok(
  $$insert into public.placement_applications (drive_id, student_user_id)
    values ('d1111111-1111-4111-8111-111111111111', '11111111-bbbb-4bbb-8bbb-111111111111')$$,
  '23505', null, 'student A1 cannot submit duplicate active application for same drive');

select throws_ok(
  $$update public.placement_offers set package_ctc_lpa = 99.0, status = 'accepted' where id = 'f1111111-1111-4111-8111-111111111111'$$,
  '42501', null, 'student cannot alter offer compensation when responding');

select lives_ok(
  $$update public.placement_offers set status = 'accepted' where id = 'f1111111-1111-4111-8111-111111111111'$$,
  'student A1 can accept own pending offer');

update public.placement_offers set status = 'declined' where id = 'f1111111-1111-4111-8111-111111111111';
select is(
  (select status from public.placement_offers where id = 'f1111111-1111-4111-8111-111111111111'),
  'accepted',
  'student A1 cannot change an already accepted offer');

-- ---------------------------------------------------------------
-- Impersonate Student A2 (Tenant 1) — verify peer privacy & apply/withdraw
-- ---------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-cccc-4ccc-8ccc-111111111111","tenant_id":"11111111-1111-4111-8111-111111111111","user_role":"student"}', true);

select is((select count(*)::int from public.placement_student_profiles), 1, 'student A2 sees only own profile');
select is((select count(*)::int from public.placement_applications), 0, 'student A2 cannot see student A1 applications');
select is((select count(*)::int from public.placement_interviews), 0, 'student A2 cannot see student A1 interviews');
select is((select count(*)::int from public.placement_offers), 0, 'student A2 cannot see student A1 offers');
select is((select count(*)::int from public.placement_application_history), 0, 'student A2 cannot see student A1 history');

select lives_ok(
  $$insert into public.placement_applications (drive_id, student_user_id)
    values ('d1111111-1111-4111-8111-111111111111', '11111111-cccc-4ccc-8ccc-111111111111')$$,
  'student A2 can apply to open drive');

select throws_ok(
  $$update public.placement_applications set stage = 'selected' where student_user_id = '11111111-cccc-4ccc-8ccc-111111111111'$$,
  '42501', null, 'student A2 cannot self-promote application to selected');

select lives_ok(
  $$update public.placement_applications set stage = 'withdrawn' where student_user_id = '11111111-cccc-4ccc-8ccc-111111111111'$$,
  'student A2 can withdraw own applied application');

-- ---------------------------------------------------------------
-- Impersonate HOD A (Tenant 1) — read-only department visibility
-- ---------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-dddd-4ddd-8ddd-111111111111","tenant_id":"11111111-1111-4111-8111-111111111111","user_role":"hod"}', true);

select is((select count(*)::int from public.placement_offers), 1, 'HOD A can view tenant A offers');
select throws_ok(
  $$insert into public.placement_companies (name, industry, location, contact_name, contact_email)
    values ('HOD Co', 'IT', 'Chennai', 'HR', 'hr@hod.test')$$,
  '42501', null, 'HOD cannot mutate placement_companies');

-- ---------------------------------------------------------------
-- Impersonate Officer B (Tenant 2) — verify zero cross-tenant leakage
-- ---------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"22222222-aaaa-4aaa-8aaa-222222222222","tenant_id":"22222222-2222-4222-8222-222222222222","user_role":"placement_officer"}', true);

select is((select count(*)::int from public.placement_companies), 1, 'officer B sees only tenant B companies');
select is((select count(*)::int from public.placement_applications), 0, 'officer B cannot see tenant A applications');
select is((select count(*)::int from public.placement_offers), 0, 'officer B cannot see tenant A offers');
select is((select count(*)::int from public.placement_student_profiles), 0, 'officer B cannot see tenant A student profiles');

reset role;
set local role anon;
select throws_ok($$select count(*) from public.placement_companies$$, '42501', null, 'anon cannot read placement_companies');

select * from finish();
rollback;
