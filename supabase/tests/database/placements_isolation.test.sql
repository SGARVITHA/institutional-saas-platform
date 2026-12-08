-- Placements Module: tenant isolation, role, privacy, and transition tests (pgTAP)
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

-- ---------------------------------------------------------------
-- Fixtures (synthetic data only)
-- ---------------------------------------------------------------
insert into public.tenants (id, name, slug, allowed_email_domains) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Tenant A', 'tenant-a', '{a.test}'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Tenant B', 'tenant-b', '{b.test}');

insert into auth.users (id, email, email_confirmed_at) values
  ('a1000000-0000-0000-0000-000000000001', 'officer@a.test',  now()),
  ('a1000000-0000-0000-0000-000000000002', 'student1@a.test', now()),
  ('a1000000-0000-0000-0000-000000000003', 'student2@a.test', now()),
  ('a1000000-0000-0000-0000-000000000004', 'faculty@a.test',  now()),
  ('a1000000-0000-0000-0000-000000000005', 'hod@a.test',      now()),
  ('a1000000-0000-0000-0000-000000000006', 'admin@a.test',    now()),
  ('b1000000-0000-0000-0000-000000000001', 'officer@b.test',  now()),
  ('b1000000-0000-0000-0000-000000000002', 'student1@b.test', now());

insert into public.profiles (id, tenant_id, full_name, email) values
  ('a1000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Officer A',  'officer@a.test'),
  ('a1000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Student A1', 'student1@a.test'),
  ('a1000000-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Student A2', 'student2@a.test'),
  ('a1000000-0000-0000-0000-000000000004', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Faculty A',  'faculty@a.test'),
  ('a1000000-0000-0000-0000-000000000005', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'HOD A',      'hod@a.test'),
  ('a1000000-0000-0000-0000-000000000006', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Admin A',    'admin@a.test'),
  ('b1000000-0000-0000-0000-000000000001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Officer B',  'officer@b.test'),
  ('b1000000-0000-0000-0000-000000000002', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Student B1', 'student1@b.test');

insert into public.memberships (tenant_id, user_id, role, email, full_name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1000000-0000-0000-0000-000000000001', 'placement_officer', 'officer@a.test',  'Officer A'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1000000-0000-0000-0000-000000000002', 'student',           'student1@a.test', 'Student A1'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1000000-0000-0000-0000-000000000003', 'student',           'student2@a.test', 'Student A2'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1000000-0000-0000-0000-000000000004', 'faculty',           'faculty@a.test',  'Faculty A'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1000000-0000-0000-0000-000000000005', 'hod',               'hod@a.test',      'HOD A'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1000000-0000-0000-0000-000000000006', 'institution_admin', 'admin@a.test',    'Admin A'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b1000000-0000-0000-0000-000000000001', 'placement_officer', 'officer@b.test',  'Officer B'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b1000000-0000-0000-0000-000000000002', 'student',           'student1@b.test', 'Student B1');

insert into public.placement_companies (id, tenant_id, name, industry, location, status, created_by) values
  ('c0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Meridian Systems', 'Software', 'Chennai', 'active', 'a1000000-0000-0000-0000-000000000001'),
  ('c0000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Archived Corp',    'Hardware', 'Pune',    'archived', 'a1000000-0000-0000-0000-000000000001'),
  ('c0000000-0000-0000-0000-000000000003', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Tenant B Corp',    'Cloud',    'Bengaluru', 'active', 'b1000000-0000-0000-0000-000000000001');

insert into public.placement_drives (
  id, tenant_id, company_id, title, job_description, job_type, work_location,
  package_ctc, package_numeric, positions_available,
  application_open_at, application_close_at, status, created_by
) values
  (
    'd0000000-0000-0000-0000-000000000001',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    'c0000000-0000-0000-0000-000000000001',
    'Software Engineer',
    'Full-stack software engineering role for graduating students.',
    'full_time', 'Chennai', '8.5 LPA', 8.5, 10,
    now() - interval '1 day', now() + interval '10 days', 'published',
    'a1000000-0000-0000-0000-000000000001'
  ),
  (
    'd0000000-0000-0000-0000-000000000002',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    'c0000000-0000-0000-0000-000000000001',
    'Draft Role',
    'Internal draft role not yet published to students.',
    'internship', 'Remote', '25k/mo', 3.0, 4,
    now() + interval '1 day', now() + interval '15 days', 'draft',
    'a1000000-0000-0000-0000-000000000001'
  ),
  (
    'd0000000-0000-0000-0000-000000000003',
    'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    'c0000000-0000-0000-0000-000000000003',
    'Cloud Engineer B',
    'Tenant B cloud engineering role for graduating students.',
    'full_time', 'Bengaluru', '10 LPA', 10.0, 5,
    now() - interval '1 day', now() + interval '10 days', 'published',
    'b1000000-0000-0000-0000-000000000001'
  );

insert into public.placement_eligibility_rules (tenant_id, drive_id, allowed_departments, min_cgpa, max_backlogs) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd0000000-0000-0000-0000-000000000001', '{CSE,IT}', 7.0, 0),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd0000000-0000-0000-0000-000000000002', '{CSE}', 8.0, 0),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'd0000000-0000-0000-0000-000000000003', '{CSE}', 7.0, 0);

insert into public.placement_applications (id, tenant_id, drive_id, student_id, status) values
  ('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd0000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000002', 'applied'),
  ('e0000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd0000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000003', 'shortlisted'),
  ('e0000000-0000-0000-0000-000000000003', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'd0000000-0000-0000-0000-000000000003', 'b1000000-0000-0000-0000-000000000002', 'applied');

insert into public.placement_announcements (id, tenant_id, drive_id, title, body, created_by) values
  ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd0000000-0000-0000-0000-000000000001', 'Meridian Pre-Placement Talk', 'Join auditorium A at 10 AM.', 'a1000000-0000-0000-0000-000000000001'),
  ('f0000000-0000-0000-0000-000000000002', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'd0000000-0000-0000-0000-000000000003', 'Tenant B Notice', 'Tenant B announcement body.', 'b1000000-0000-0000-0000-000000000001');

-- ---------------------------------------------------------------
-- 1. Student A1 (Tenant A): isolation, privacy & self-service rules
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"a1000000-0000-0000-0000-000000000002","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"student"}', true);
set local role authenticated;

select is((select count(*)::int from public.placement_companies), 1,
  'student sees only active companies in their own tenant');
select is((select count(*)::int from public.placement_companies where tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0,
  'student sees zero companies from tenant B');
select is((select count(*)::int from public.placement_drives), 1,
  'student sees only published drives in own tenant, never drafts or tenant B');
select is((select count(*)::int from public.placement_eligibility_rules), 1,
  'student sees eligibility rules only for visible drives in own tenant');
select is((select count(*)::int from public.placement_applications), 1,
  'student sees ONLY their own application, never student A2 or tenant B');
select is((select count(*)::int from public.placement_application_history), 1,
  'student sees ONLY their own application history');
select is((select count(*)::int from public.placement_announcements), 1,
  'student sees only announcements from own tenant');

select throws_ok(
  $$insert into public.placement_companies (tenant_id, name, industry, location, created_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Rogue Co', 'IT', 'Chennai', 'a1000000-0000-0000-0000-000000000002')$$,
  '42501', null, 'student cannot insert a company');

select throws_ok(
  $$insert into public.placement_applications (tenant_id, drive_id, student_id, status)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd0000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000003', 'applied')$$,
  '42501', null, 'student cannot apply on behalf of another student');

select throws_ok(
  $$insert into public.placement_applications (tenant_id, drive_id, student_id, status)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd0000000-0000-0000-0000-000000000002', 'a1000000-0000-0000-0000-000000000002', 'applied')$$,
  '42501', null, 'student cannot apply to a draft drive');

select throws_ok(
  $$insert into public.placement_applications (tenant_id, drive_id, student_id, status)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'd0000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000002', 'applied')$$,
  '23505', null, 'duplicate application to the same drive is blocked');

select throws_ok(
  $$update public.placement_applications set status = 'selected'
    where id = 'e0000000-0000-0000-0000-000000000001'$$,
  '42501', null, 'student cannot self-promote application to selected');

select lives_ok(
  $$update public.placement_applications set status = 'withdrawn', student_note = 'Accepted another offer'
    where id = 'e0000000-0000-0000-0000-000000000001'$$,
  'student can withdraw their own active application');

-- ---------------------------------------------------------------
-- 2. Faculty (Tenant A): cannot read individual student applications
-- ---------------------------------------------------------------
reset role;
select set_config('request.jwt.claims',
  '{"sub":"a1000000-0000-0000-0000-000000000004","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"faculty"}', true);
set local role authenticated;

select is((select count(*)::int from public.placement_applications), 0,
  'faculty cannot read individual student placement applications');
select is((select count(*)::int from public.placement_drives), 1,
  'faculty sees only published drives in own tenant');

-- ---------------------------------------------------------------
-- 3. Institution Admin & HOD (Tenant A): oversight read, no mutations
-- ---------------------------------------------------------------
reset role;
select set_config('request.jwt.claims',
  '{"sub":"a1000000-0000-0000-0000-000000000006","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"institution_admin"}', true);
set local role authenticated;

select is((select count(*)::int from public.placement_drives), 2,
  'institution admin sees all drives in tenant A');
select is((select count(*)::int from public.placement_applications), 2,
  'institution admin sees applications in tenant A and zero from tenant B');
select throws_ok(
  $$insert into public.placement_companies (tenant_id, name, industry, location, created_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Admin Co', 'Tech', 'Chennai', 'a1000000-0000-0000-0000-000000000006')$$,
  '42501', null, 'institution admin has oversight only and cannot mutate companies');

-- ---------------------------------------------------------------
-- 4. Placement Officer A: full management in A, zero access in B
-- ---------------------------------------------------------------
reset role;
select set_config('request.jwt.claims',
  '{"sub":"a1000000-0000-0000-0000-000000000001","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"placement_officer"}', true);
set local role authenticated;

select is((select count(*)::int from public.placement_companies), 2,
  'officer A sees active and archived companies in tenant A only');
select is((select count(*)::int from public.placement_applications where tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0,
  'officer A sees zero applications from tenant B');

select throws_ok(
  $$insert into public.placement_companies (tenant_id, name, industry, location, created_by)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Cross Tenant Co', 'IT', 'BLR', 'a1000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'officer A cannot insert company into tenant B');

select throws_ok(
  $$insert into public.placement_drives (
      tenant_id, company_id, title, job_description, job_type, work_location,
      package_ctc, application_open_at, application_close_at, created_by
    ) values (
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'c0000000-0000-0000-0000-000000000003',
      'Cross Company Drive',
      'Attempting to link tenant B company in tenant A drive.',
      'full_time', 'Chennai', '6 LPA',
      now(), now() + interval '5 days',
      'a1000000-0000-0000-0000-000000000001'
    )$$,
  '42501', null, 'officer A cannot associate a tenant B company with a tenant A drive');

-- Invalid transition test: student A1 already withdrew above, cannot move withdrawn -> shortlisted
select throws_ok(
  $$update public.placement_applications set status = 'shortlisted'
    where id = 'e0000000-0000-0000-0000-000000000001'$$,
  'P0001', 'INVALID_STATUS_TRANSITION:withdrawn->shortlisted',
  'withdrawn application cannot transition back to shortlisted');

-- Valid officer transition: student A2 shortlisted -> interview -> selected
select lives_ok(
  $$update public.placement_applications set status = 'interview', officer_note = 'Round 1 cleared'
    where id = 'e0000000-0000-0000-0000-000000000002'$$,
  'officer A can advance shortlisted application to interview');

select lives_ok(
  $$update public.placement_applications set status = 'selected', offer_ctc = '8.5 LPA', officer_note = 'Offer extended'
    where id = 'e0000000-0000-0000-0000-000000000002'$$,
  'officer A can select interviewed student');

reset role;
select is(
  (select count(*)::int from public.placement_application_history where application_id = 'e0000000-0000-0000-0000-000000000002'),
  3,
  'status history trigger automatically recorded applied, interview, and selected transitions'
);

select * from finish();
rollback;
