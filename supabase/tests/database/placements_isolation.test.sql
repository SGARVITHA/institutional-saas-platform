-- CampusOps Placements Module: tenant isolation & RBAC verification (pgTAP)
-- Run in staging/local Supabase with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

-- Synthetic fixtures created as database owner
insert into public.tenants (id, name, slug, allowed_email_domains) values
  ('11111111-1111-4111-8111-111111111111', 'RMKEC Demo', 'rmkec-test', '{rmkec.test}'),
  ('22222222-2222-4222-8222-222222222222', 'Other College', 'other-test', '{other.test}');

insert into auth.users (id, email, email_confirmed_at) values
  ('11111111-aaaa-4aaa-8aaa-111111111111', 'tpo@rmkec.test', now()),
  ('11111111-bbbb-4bbb-8bbb-111111111111', 'stu1@rmkec.test', now()),
  ('11111111-cccc-4ccc-8ccc-111111111111', 'stu2@rmkec.test', now()),
  ('22222222-aaaa-4aaa-8aaa-222222222222', 'tpo@other.test', now());

insert into public.profiles (id, tenant_id, full_name, email) values
  ('11111111-aaaa-4aaa-8aaa-111111111111', '11111111-1111-4111-8111-111111111111', 'Officer A', 'tpo@rmkec.test'),
  ('11111111-bbbb-4bbb-8bbb-111111111111', '11111111-1111-4111-8111-111111111111', 'Student A1', 'stu1@rmkec.test'),
  ('11111111-cccc-4ccc-8ccc-111111111111', '11111111-1111-4111-8111-111111111111', 'Student A2', 'stu2@rmkec.test'),
  ('22222222-aaaa-4aaa-8aaa-222222222222', '22222222-2222-4222-8222-222222222222', 'Officer B', 'tpo@other.test');

insert into public.memberships (tenant_id, user_id, role, email, full_name, status) values
  ('11111111-1111-4111-8111-111111111111', '11111111-aaaa-4aaa-8aaa-111111111111', 'placement_officer', 'tpo@rmkec.test', 'Officer A', 'active'),
  ('11111111-1111-4111-8111-111111111111', '11111111-bbbb-4bbb-8bbb-111111111111', 'student', 'stu1@rmkec.test', 'Student A1', 'active'),
  ('11111111-1111-4111-8111-111111111111', '11111111-cccc-4ccc-8ccc-111111111111', 'student', 'stu2@rmkec.test', 'Student A2', 'active'),
  ('22222222-2222-4222-8222-222222222222', '22222222-aaaa-4aaa-8aaa-222222222222', 'placement_officer', 'tpo@other.test', 'Officer B', 'active');

insert into public.placement_student_profiles (tenant_id, user_id, roll_number, department, program, batch, graduation_year, cgpa, active_backlogs) values
  ('11111111-1111-4111-8111-111111111111', '11111111-bbbb-4bbb-8bbb-111111111111', 'RMK001', 'CSE', 'B.Tech', '2027', 2027, 8.75, 0),
  ('11111111-1111-4111-8111-111111111111', '11111111-cccc-4ccc-8ccc-111111111111', 'RMK002', 'IT', 'B.Tech', '2027', 2027, 8.10, 0);

insert into public.placement_companies (id, tenant_id, name, industry, location, contact_name, contact_email, status) values
  ('c1111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'Acme Cloud', 'Cloud', 'Chennai', 'Recruiter A', 'hr@acme.test', 'active'),
  ('c2222222-2222-4222-8222-222222222222', '22222222-2222-4222-8222-222222222222', 'Beta Corp', 'Software', 'Pune', 'Recruiter B', 'hr@beta.test', 'active');

insert into public.placement_drives (id, tenant_id, company_id, title, role_title, job_description, work_location, ctc_lpa, openings_count, application_deadline, status) values
  ('d1111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'c1111111-1111-4111-8111-111111111111', 'Acme Drive', 'SDE I', 'Backend role', 'Chennai', 12.0, 5, now() + interval '7 days', 'open'),
  ('d1111111-1111-4111-8111-111111111112', '11111111-1111-4111-8111-111111111111', 'c1111111-1111-4111-8111-111111111111', 'Acme Draft', 'SDE II', 'Draft role', 'Chennai', 15.0, 2, now() + interval '7 days', 'draft'),
  ('d2222222-2222-4222-8222-222222222222', '22222222-2222-4222-8222-222222222222', 'c2222222-2222-4222-8222-222222222222', 'Beta Drive', 'Analyst', 'Data role', 'Pune', 9.0, 3, now() + interval '7 days', 'open');

insert into public.placement_eligibility_rules (tenant_id, drive_id, min_cgpa, max_active_backlogs, allowed_departments) values
  ('11111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111', 7.50, 0, '{CSE,IT}');

insert into public.placement_applications (id, tenant_id, drive_id, student_user_id, stage) values
  ('a1111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111', '11111111-bbbb-4bbb-8bbb-111111111111', 'applied'),
  ('a1111111-1111-4111-8111-111111111112', '11111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111', '11111111-cccc-4ccc-8ccc-111111111111', 'shortlisted');

insert into public.placement_interviews (id, tenant_id, application_id, round_number, round_name, scheduled_at) values
  ('i1111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'a1111111-1111-4111-8111-111111111111', 1, 'Tech Round 1', now() + interval '2 days'),
  ('i1111111-1111-4111-8111-111111111112', '11111111-1111-4111-8111-111111111111', 'a1111111-1111-4111-8111-111111111112', 1, 'Tech Round 1', now() + interval '3 days');

insert into public.placement_offers (id, tenant_id, application_id, drive_id, company_id, student_user_id, offered_role, package_ctc_lpa, status) values
  ('o1111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'a1111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111', 'c1111111-1111-4111-8111-111111111111', '11111111-bbbb-4bbb-8bbb-111111111111', 'SDE I', 12.0, 'pending');

-- ---------------------------------------------------------------
-- Student A1 tests
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"11111111-bbbb-4bbb-8bbb-111111111111","role":"authenticated","tenant_id":"11111111-1111-4111-8111-111111111111","user_role":"student"}', true);
set local role authenticated;

select is((select count(*)::int from public.placement_companies), 1, 'student sees only active companies in own tenant');
select is((select count(*)::int from public.placement_drives), 1, 'student sees only non-draft drives in own tenant');
select is((select count(*)::int from public.placement_student_profiles), 1, 'student sees only own placement profile');
select is((select count(*)::int from public.placement_applications), 1, 'student sees only own applications');
select is((select count(*)::int from public.placement_interviews), 1, 'student sees only own interviews');
select is((select count(*)::int from public.placement_offers), 1, 'student sees only own offers');

select throws_ok(
  $$insert into public.placement_companies (tenant_id, name, industry, location, contact_name, contact_email)
    values ('11111111-1111-4111-8111-111111111111', 'Hack Co', 'IT', 'BLR', 'X', 'x@x.test')$$,
  '42501', null, 'student cannot create a company');

select throws_ok(
  $$update public.placement_student_profiles set cgpa = 9.99
    where user_id = '11111111-bbbb-4bbb-8bbb-111111111111'$$,
  '42501', null, 'student cannot alter their own CGPA');

select throws_ok(
  $$update public.placement_offers set package_ctc_lpa = 99.0, status = 'accepted'
    where id = 'o1111111-1111-4111-8111-111111111111'$$,
  '42501', null, 'student cannot alter offer package CTC');

select lives_ok(
  $$update public.placement_offers set status = 'accepted'
    where id = 'o1111111-1111-4111-8111-111111111111'$$,
  'student can accept their own pending offer');

select lives_ok(
  $$update public.placement_applications set stage = 'withdrawn'
    where id = 'a1111111-1111-4111-8111-111111111111'$$,
  'student can withdraw their own applied application');

-- ---------------------------------------------------------------
-- Placement Officer A tests
-- ---------------------------------------------------------------
reset role;
select set_config('request.jwt.claims',
  '{"sub":"11111111-aaaa-4aaa-8aaa-111111111111","role":"authenticated","tenant_id":"11111111-1111-4111-8111-111111111111","user_role":"placement_officer"}', true);
set local role authenticated;

select is((select count(*)::int from public.placement_drives), 2, 'officer sees open and draft drives in own tenant');
select is((select count(*)::int from public.placement_drives where tenant_id = '22222222-2222-4222-8222-222222222222'), 0, 'officer sees zero drives from tenant B');
select is((select count(*)::int from public.placement_applications), 2, 'officer sees all applications in own tenant');

select throws_ok(
  $$insert into public.placement_companies (tenant_id, name, industry, location, contact_name, contact_email)
    values ('22222222-2222-4222-8222-222222222222', 'Cross Co', 'IT', 'BLR', 'X', 'x@x.test')$$,
  '42501', null, 'officer A cannot insert company into tenant B');

select lives_ok(
  $$insert into public.placement_companies (tenant_id, name, industry, location, contact_name, contact_email)
    values ('11111111-1111-4111-8111-111111111111', 'Delta Tech', 'SaaS', 'Chennai', 'Recruiter D', 'd@delta.test')$$,
  'officer A can register a company in own tenant');

-- ---------------------------------------------------------------
-- Officer B (cross-tenant isolation) & Anonymous
-- ---------------------------------------------------------------
reset role;
select set_config('request.jwt.claims',
  '{"sub":"22222222-aaaa-4aaa-8aaa-222222222222","role":"authenticated","tenant_id":"22222222-2222-4222-8222-222222222222","user_role":"placement_officer"}', true);
set local role authenticated;

select is((select count(*)::int from public.placement_applications), 0, 'officer B sees zero applications from tenant A');
select is((select count(*)::int from public.placement_offers), 0, 'officer B sees zero offers from tenant A');
select is((select count(*)::int from public.placement_student_profiles), 0, 'officer B sees zero student profiles from tenant A');

reset role;
set local role anon;
select throws_ok($$select count(*) from public.placement_companies$$, '42501', null, 'anon cannot read placement_companies');

select * from finish();
rollback;
