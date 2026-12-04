-- Faculty workflow: tenant isolation, role and rule tests (pgTAP)
-- Run with: supabase test db   (or paste into the SQL editor of a DEV project)
begin;
create extension if not exists pgtap with schema extensions;
select plan(37);

-- ---------------------------------------------------------------
-- Fixtures (synthetic data only), created as the database owner
-- ---------------------------------------------------------------
insert into public.tenants (id, name, slug, allowed_email_domains) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Tenant A', 'fw-tenant-a', '{a.test}'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Tenant B', 'fw-tenant-b', '{b.test}');

insert into auth.users (id, email, email_confirmed_at) values
  ('a1000000-0000-0000-0000-000000000001', 'admin@a.test',    now()),
  ('a2000000-0000-0000-0000-000000000002', 'hod@a.test',      now()),
  ('a3000000-0000-0000-0000-000000000003', 'faculty@a.test',  now()),
  ('a4000000-0000-0000-0000-000000000004', 'faculty2@a.test', now()),
  ('a5000000-0000-0000-0000-000000000005', 'student@a.test',  now()),
  ('b2000000-0000-0000-0000-000000000002', 'hod@b.test',      now()),
  ('b3000000-0000-0000-0000-000000000003', 'faculty@b.test',  now());

insert into public.profiles (id, tenant_id, full_name, email) values
  ('a1000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Admin A',     'admin@a.test'),
  ('a2000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'HOD A',       'hod@a.test'),
  ('a3000000-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Faculty A',   'faculty@a.test'),
  ('a4000000-0000-0000-0000-000000000004', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Faculty A2',  'faculty2@a.test'),
  ('a5000000-0000-0000-0000-000000000005', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Student A',   'student@a.test'),
  ('b2000000-0000-0000-0000-000000000002', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'HOD B',       'hod@b.test'),
  ('b3000000-0000-0000-0000-000000000003', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Faculty B',   'faculty@b.test');

insert into public.memberships (tenant_id, user_id, role, email, full_name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1000000-0000-0000-0000-000000000001', 'institution_admin', 'admin@a.test',    'Admin A'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a2000000-0000-0000-0000-000000000002', 'hod',               'hod@a.test',      'HOD A'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a3000000-0000-0000-0000-000000000003', 'faculty',           'faculty@a.test',  'Faculty A'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a4000000-0000-0000-0000-000000000004', 'faculty',           'faculty2@a.test', 'Faculty A2'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a5000000-0000-0000-0000-000000000005', 'student',           'student@a.test',  'Student A'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b2000000-0000-0000-0000-000000000002', 'hod',               'hod@b.test',      'HOD B'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b3000000-0000-0000-0000-000000000003', 'faculty',           'faculty@b.test',  'Faculty B');

-- Existing leave: Faculty A2 (pending), HOD A (pending), Faculty B (pending, tenant B)
insert into public.faculty_leave_requests
  (id, tenant_id, faculty_id, leave_type, start_date, end_date, reason, created_by) values
  ('11111111-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
   'a4000000-0000-0000-0000-000000000004', 'medical', current_date + 10, current_date + 11,
   'Medical appointment', 'a4000000-0000-0000-0000-000000000004'),
  ('11111111-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
   'a2000000-0000-0000-0000-000000000002', 'on_duty', current_date + 20, current_date + 20,
   'Curriculum board meeting', 'a2000000-0000-0000-0000-000000000002'),
  ('22222222-0000-0000-0000-000000000001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
   'b3000000-0000-0000-0000-000000000003', 'casual', current_date + 5, current_date + 5,
   'Personal work', 'b3000000-0000-0000-0000-000000000003');

-- Existing assignments: Faculty A2 in tenant A, Faculty B in tenant B
insert into public.course_assignments
  (id, tenant_id, faculty_id, course_code, course_title, section, academic_term, created_by) values
  ('33333333-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
   'a4000000-0000-0000-0000-000000000004', 'CS301', 'Data Structures', 'A', '2026-27 Odd',
   'a1000000-0000-0000-0000-000000000001'),
  ('44444444-0000-0000-0000-000000000001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
   'b3000000-0000-0000-0000-000000000003', 'CS301', 'Data Structures', 'A', '2026-27 Odd',
   'b2000000-0000-0000-0000-000000000002');

-- ---------------------------------------------------------------
-- Faculty A
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"a3000000-0000-0000-0000-000000000003","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"faculty"}', true);
set local role authenticated;

select lives_ok(
  $$insert into public.faculty_leave_requests
      (id, tenant_id, faculty_id, leave_type, start_date, end_date, reason, created_by)
    values ('11111111-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
            'a3000000-0000-0000-0000-000000000003', 'casual', current_date + 3, current_date + 4,
            'Family function', 'a3000000-0000-0000-0000-000000000003')$$,
  'faculty can apply for their own leave');
select throws_ok(
  $$insert into public.faculty_leave_requests
      (tenant_id, faculty_id, leave_type, start_date, end_date, reason, created_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a4000000-0000-0000-0000-000000000004',
            'casual', current_date + 30, current_date + 30, 'Not mine', 'a3000000-0000-0000-0000-000000000003')$$,
  '42501', null, 'faculty cannot apply for leave on behalf of someone else');
select throws_ok(
  $$insert into public.faculty_leave_requests
      (tenant_id, faculty_id, leave_type, start_date, end_date, reason, status, created_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a3000000-0000-0000-0000-000000000003',
            'casual', current_date + 40, current_date + 40, 'Self approved', 'approved',
            'a3000000-0000-0000-0000-000000000003')$$,
  '42501', null, 'faculty cannot create an already-approved request');
select throws_ok(
  $$insert into public.faculty_leave_requests
      (tenant_id, faculty_id, leave_type, start_date, end_date, reason, created_by)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'a3000000-0000-0000-0000-000000000003',
            'casual', current_date + 50, current_date + 50, 'Wrong tenant', 'a3000000-0000-0000-0000-000000000003')$$,
  '42501', null, 'faculty cannot create leave in tenant B');
select throws_ok(
  $$insert into public.faculty_leave_requests
      (tenant_id, faculty_id, leave_type, start_date, end_date, reason, created_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a3000000-0000-0000-0000-000000000003',
            'medical', current_date + 4, current_date + 6, 'Overlaps', 'a3000000-0000-0000-0000-000000000003')$$,
  '23P01', null, 'overlapping live leave requests are rejected');
select throws_ok(
  $$insert into public.faculty_leave_requests
      (tenant_id, faculty_id, leave_type, start_date, end_date, reason, created_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a3000000-0000-0000-0000-000000000003',
            'casual', current_date + 9, current_date + 8, 'Backwards', 'a3000000-0000-0000-0000-000000000003')$$,
  '23514', null, 'end date before start date is rejected');

select is((select count(*)::int from public.faculty_leave_requests), 1,
  'faculty sees only their own leave requests');
select is((select count(*)::int from public.faculty_leave_requests
            where tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0,
  'faculty sees zero leave requests from tenant B');
select throws_ok(
  $$select * from public.review_faculty_leave('11111111-0000-0000-0000-000000000001', 'approved')$$,
  'P0001', 'NOT_AUTHORIZED', 'faculty cannot approve leave');
select throws_ok(
  $$update public.faculty_leave_requests set status = 'approved'
     where id = '11111111-0000-0000-0000-000000000003'$$,
  '42501', null, 'faculty cannot change status directly');
select throws_ok(
  $$select * from public.cancel_faculty_leave('11111111-0000-0000-0000-000000000001')$$,
  'P0001', 'LEAVE_NOT_FOUND', 'faculty cannot cancel someone else''s leave');
select is(
  (select status from public.cancel_faculty_leave('11111111-0000-0000-0000-000000000003')),
  'cancelled', 'faculty can cancel their own pending leave');

select is((select count(*)::int from public.course_assignments), 0,
  'faculty with no assignments sees none (not other people''s)');
select throws_ok(
  $$insert into public.course_assignments
      (tenant_id, faculty_id, course_code, course_title, academic_term, created_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a3000000-0000-0000-0000-000000000003',
            'CS999', 'Self assigned', '2026-27 Odd', 'a3000000-0000-0000-0000-000000000003')$$,
  '42501', null, 'faculty cannot create course assignments');

reset role;

-- ---------------------------------------------------------------
-- Student A
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"a5000000-0000-0000-0000-000000000005","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"student"}', true);
set local role authenticated;

select is((select count(*)::int from public.faculty_leave_requests), 0,
  'student sees no faculty leave');
select is((select count(*)::int from public.course_assignments), 0,
  'student sees no course assignments');
select throws_ok(
  $$insert into public.faculty_leave_requests
      (tenant_id, faculty_id, leave_type, start_date, end_date, reason, created_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a5000000-0000-0000-0000-000000000005',
            'casual', current_date + 2, current_date + 2, 'Student', 'a5000000-0000-0000-0000-000000000005')$$,
  '42501', null, 'student cannot use faculty leave');

reset role;

-- ---------------------------------------------------------------
-- HOD A
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"a2000000-0000-0000-0000-000000000002","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"hod"}', true);
set local role authenticated;

select is((select count(*)::int from public.faculty_leave_requests), 3,
  'HOD sees every leave request of tenant A');
select is((select count(*)::int from public.faculty_leave_requests
            where tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0,
  'HOD sees zero leave requests from tenant B');
select is(
  (select status from public.review_faculty_leave('11111111-0000-0000-0000-000000000001', 'approved', 'Get well soon')),
  'approved', 'HOD can approve a faculty member''s leave');
select is(
  (select reviewer_id from public.faculty_leave_requests where id = '11111111-0000-0000-0000-000000000001'),
  'a2000000-0000-0000-0000-000000000002'::uuid, 'reviewer is recorded');
select throws_ok(
  $$select * from public.review_faculty_leave('11111111-0000-0000-0000-000000000001', 'rejected')$$,
  'P0001', 'LEAVE_NOT_PENDING', 'a decided request cannot be reviewed again');
select throws_ok(
  $$select * from public.review_faculty_leave('11111111-0000-0000-0000-000000000002', 'approved')$$,
  'P0001', 'SELF_REVIEW_NOT_ALLOWED', 'HOD cannot approve their own leave');
select throws_ok(
  $$select * from public.review_faculty_leave('22222222-0000-0000-0000-000000000001', 'approved')$$,
  'P0001', 'LEAVE_NOT_FOUND', 'HOD A cannot review tenant B leave');
select throws_ok(
  $$select * from public.review_faculty_leave('11111111-0000-0000-0000-000000000001', 'maybe')$$,
  'P0001', 'INVALID_DECISION', 'only approved or rejected are valid decisions');

select lives_ok(
  $$insert into public.course_assignments
      (tenant_id, faculty_id, course_code, course_title, section, academic_term, semester, weekly_hours, created_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a3000000-0000-0000-0000-000000000003',
            'cs309', 'Algorithms Lab', 'b', '2026-27 Odd', 5, 4, 'a2000000-0000-0000-0000-000000000002')$$,
  'HOD can assign a course to a faculty member');
select is(
  (select course_code || '/' || section from public.course_assignments
    where faculty_id = 'a3000000-0000-0000-0000-000000000003'),
  'CS309/B', 'course code and section are normalised to upper case');
select throws_ok(
  $$insert into public.course_assignments
      (tenant_id, faculty_id, course_code, course_title, academic_term, created_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a5000000-0000-0000-0000-000000000005',
            'CS310', 'Not for students', '2026-27 Odd', 'a2000000-0000-0000-0000-000000000002')$$,
  'P0001', 'FACULTY_NOT_FOUND', 'a student cannot be assigned a course');
select throws_ok(
  $$insert into public.course_assignments
      (tenant_id, faculty_id, course_code, course_title, academic_term, created_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'b3000000-0000-0000-0000-000000000003',
            'CS311', 'Cross tenant', '2026-27 Odd', 'a2000000-0000-0000-0000-000000000002')$$,
  'P0001', 'FACULTY_NOT_FOUND', 'faculty of tenant B cannot be assigned in tenant A');
select throws_ok(
  $$insert into public.course_assignments
      (tenant_id, faculty_id, course_code, course_title, academic_term, created_by)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b3000000-0000-0000-0000-000000000003',
            'CS312', 'Into tenant B', '2026-27 Odd', 'a2000000-0000-0000-0000-000000000002')$$,
  '42501', null, 'HOD A cannot create assignments in tenant B');
select throws_ok(
  $$insert into public.course_assignments
      (tenant_id, faculty_id, course_code, course_title, section, academic_term, created_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a3000000-0000-0000-0000-000000000003',
            'CS301', 'Data Structures', 'A', '2026-27 Odd', 'a2000000-0000-0000-0000-000000000002')$$,
  '23505', null, 'one faculty member per course section per term');
select is((select count(*)::int from public.course_assignments
            where tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0,
  'HOD A sees zero assignments from tenant B');

reset role;

-- ---------------------------------------------------------------
-- HOD B tries to touch tenant A
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"b2000000-0000-0000-0000-000000000002","role":"authenticated","tenant_id":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","user_role":"hod"}', true);
set local role authenticated;

update public.course_assignments set weekly_hours = 30
 where id = '33333333-0000-0000-0000-000000000001';

reset role;
select is((select weekly_hours::int from public.course_assignments
            where id = '33333333-0000-0000-0000-000000000001'), 3,
  'HOD B cannot edit an assignment of tenant A');

-- ---------------------------------------------------------------
-- Admin A
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"a1000000-0000-0000-0000-000000000001","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"institution_admin"}', true);
set local role authenticated;

select is(
  (select status from public.review_faculty_leave('11111111-0000-0000-0000-000000000002', 'approved')),
  'approved', 'institution admin approves the HOD''s leave');
select throws_ok(
  $$insert into public.faculty_leave_requests
      (tenant_id, faculty_id, leave_type, start_date, end_date, reason, created_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1000000-0000-0000-0000-000000000001',
            'casual', current_date + 2, current_date + 2, 'Admin leave', 'a1000000-0000-0000-0000-000000000001')$$,
  '42501', null, 'institution admin does not apply through faculty leave');
select ok((select count(*) from public.audit_log
            where entity_type = 'faculty_leave_requests') > 0,
  'leave changes are written to the audit log');

reset role;

-- ---------------------------------------------------------------
-- Anonymous
-- ---------------------------------------------------------------
set local role anon;
select throws_ok(
  $$select count(*) from public.faculty_leave_requests$$,
  '42501', null, 'anon has no access to leave requests');

reset role;

select * from finish();
rollback;
