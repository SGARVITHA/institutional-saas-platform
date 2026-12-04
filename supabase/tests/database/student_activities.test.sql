-- Student activities: tenant isolation, role and rule tests (pgTAP)
-- Run with: supabase test db   (or paste into the SQL editor of a DEV project)
begin;
create extension if not exists pgtap with schema extensions;
select plan(65);

-- ---------------------------------------------------------------
-- Fixtures (synthetic data only), created as the database owner
-- ---------------------------------------------------------------
insert into public.tenants (id, name, slug, allowed_email_domains) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Tenant A', 'sa-tenant-a', '{a.test}'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Tenant B', 'sa-tenant-b', '{b.test}');

insert into auth.users (id, email, email_confirmed_at) values
  ('a1000000-0000-0000-0000-000000000001', 'admin@a.test',     now()),
  ('a2000000-0000-0000-0000-000000000002', 'hod@a.test',       now()),
  ('a3000000-0000-0000-0000-000000000003', 'coord@a.test',     now()),
  ('a4000000-0000-0000-0000-000000000004', 'faculty2@a.test',  now()),
  ('a5000000-0000-0000-0000-000000000005', 'student1@a.test',  now()),
  ('a6000000-0000-0000-0000-000000000006', 'student2@a.test',  now()),
  ('a7000000-0000-0000-0000-000000000007', 'placement@a.test', now()),
  ('b5000000-0000-0000-0000-000000000005', 'student1@b.test',  now());

insert into public.profiles (id, tenant_id, full_name, email) values
  ('a1000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Admin A',     'admin@a.test'),
  ('a2000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'HOD A',       'hod@a.test'),
  ('a3000000-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Coord A',     'coord@a.test'),
  ('a4000000-0000-0000-0000-000000000004', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Faculty A2',  'faculty2@a.test'),
  ('a5000000-0000-0000-0000-000000000005', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Student A1',  'student1@a.test'),
  ('a6000000-0000-0000-0000-000000000006', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Student A2',  'student2@a.test'),
  ('a7000000-0000-0000-0000-000000000007', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Placement A', 'placement@a.test'),
  ('b5000000-0000-0000-0000-000000000005', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Student B1',  'student1@b.test');

insert into public.memberships (tenant_id, user_id, role, email, full_name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1000000-0000-0000-0000-000000000001', 'institution_admin', 'admin@a.test',     'Admin A'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a2000000-0000-0000-0000-000000000002', 'hod',               'hod@a.test',       'HOD A'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a3000000-0000-0000-0000-000000000003', 'faculty',           'coord@a.test',     'Coord A'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a4000000-0000-0000-0000-000000000004', 'faculty',           'faculty2@a.test',  'Faculty A2'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a5000000-0000-0000-0000-000000000005', 'student',           'student1@a.test',  'Student A1'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a6000000-0000-0000-0000-000000000006', 'student',           'student2@a.test',  'Student A2'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a7000000-0000-0000-0000-000000000007', 'placement_officer', 'placement@a.test', 'Placement A'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b5000000-0000-0000-0000-000000000005', 'student',           'student1@b.test',  'Student B1');

-- Clubs: A1 (approval, Coord A), A2 (open, no coordinator), A3 (open, max_members=1, full), B1 (tenant B)
insert into public.clubs (id, tenant_id, name, category, coordinator_id, join_policy, max_members, created_by) values
  ('c1000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Coding Club',   'technical', 'a3000000-0000-0000-0000-000000000003', 'approval', 100,  'a1000000-0000-0000-0000-000000000001'),
  ('c1000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Music Club',    'cultural',  null,                                   'open',     null, 'a1000000-0000-0000-0000-000000000001'),
  ('c1000000-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Small Lab',     'technical', 'a4000000-0000-0000-0000-000000000004', 'open',     1,    'a1000000-0000-0000-0000-000000000001'),
  ('c2000000-0000-0000-0000-000000000001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Tenant B Club', 'technical', null,                                   'open',     null, null);

-- Student A2 already active in Small Lab (fills max_members=1) and active in Coding Club (for Student A2 tests)
insert into public.club_memberships (id, tenant_id, club_id, student_id, status) values
  ('d1000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'c1000000-0000-0000-0000-000000000003', 'a6000000-0000-0000-0000-000000000006', 'active'),
  ('d1000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'c1000000-0000-0000-0000-000000000001', 'a6000000-0000-0000-0000-000000000006', 'active');

-- Existing club activity in tenant B
insert into public.club_activities (id, tenant_id, club_id, title, activity_type, activity_date) values
  ('e2000000-0000-0000-0000-000000000001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'c2000000-0000-0000-0000-000000000001', 'Tenant B Event', 'event', current_date);

-- Existing log entries: Student A2 pending in Coding Club (for coordinator verify), Student A2 pending in Small Lab (other club)
insert into public.student_activity_log
  (id, tenant_id, student_id, club_id, title, category, activity_date, status) values
  ('f1000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a6000000-0000-0000-0000-000000000006',
   'c1000000-0000-0000-0000-000000000001', 'Coding Contest', 'club', current_date - 2, 'pending'),
  ('f1000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a6000000-0000-0000-0000-000000000006',
   'c1000000-0000-0000-0000-000000000003', 'Robotics Demo', 'club', current_date - 3, 'pending'),
  ('f2000000-0000-0000-0000-000000000001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b5000000-0000-0000-0000-000000000005',
   'c2000000-0000-0000-0000-000000000001', 'Tenant B Log', 'club', current_date - 1, 'verified');

-- ---------------------------------------------------------------
-- Student A1: clubs, memberships, activity log
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"a5000000-0000-0000-0000-000000000005","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"student"}', true);
set local role authenticated;

select is((select count(*)::int from public.clubs), 3,
  'student sees all active clubs in tenant A and none in tenant B');
select throws_ok(
  $$insert into public.clubs (tenant_id, name, category, created_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Student Club', 'other', 'a5000000-0000-0000-0000-000000000005')$$,
  '42501', null, 'student cannot create a club');
select is((select count(*)::int from public.club_memberships), 0,
  'student cannot see another student''s membership');
select is((select status from public.join_club('c1000000-0000-0000-0000-000000000001')), 'pending',
  'joining an approval club starts as pending');
select is((select status from public.join_club('c1000000-0000-0000-0000-000000000002')), 'active',
  'joining an open club becomes active immediately');
select throws_ok(
  $$select * from public.join_club('c1000000-0000-0000-0000-000000000002')$$,
  'P0001', 'ALREADY_MEMBER', 'joining the same club twice fails with ALREADY_MEMBER');
select throws_ok(
  $$select * from public.join_club('c1000000-0000-0000-0000-000000000003')$$,
  'P0001', 'CLUB_FULL', 'joining a full club fails with CLUB_FULL');
select is((select status from public.leave_club('c1000000-0000-0000-0000-000000000002')), 'left',
  'student can leave an active club');
select throws_ok(
  $$select * from public.decide_club_membership('d1000000-0000-0000-0000-000000000001', 'approved')$$,
  'P0001', 'NOT_AUTHORIZED', 'student cannot decide memberships');
select throws_ok(
  $$insert into public.club_memberships (tenant_id, club_id, student_id, status)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'c1000000-0000-0000-0000-000000000002',
            'a5000000-0000-0000-0000-000000000005', 'active')$$,
  '42501', null, 'student cannot insert a club membership directly');

select lives_ok(
  $$insert into public.student_activity_log
      (id, tenant_id, student_id, title, category, activity_date)
    values ('f1000000-0000-0000-0000-000000000010', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
            'a5000000-0000-0000-0000-000000000005', 'External Hackathon', 'competition', current_date - 1)$$,
  'student can add their own activity log entry');
select throws_ok(
  $$insert into public.student_activity_log
      (tenant_id, student_id, title, category, activity_date)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a6000000-0000-0000-0000-000000000006',
            'Not Mine', 'other', current_date - 1)$$,
  '42501', null, 'student cannot add a log entry for another student');
select throws_ok(
  $$insert into public.student_activity_log
      (tenant_id, student_id, club_id, title, category, activity_date)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a5000000-0000-0000-0000-000000000005',
            'c1000000-0000-0000-0000-000000000001', 'Pending Club Entry', 'club', current_date - 1)$$,
  'P0001', 'NOT_A_CLUB_MEMBER', 'student cannot link a club unless membership is active');
select lives_ok(
  $$update public.student_activity_log set title = 'Updated Hackathon'
     where id = 'f1000000-0000-0000-0000-000000000010'$$,
  'student can edit their own pending log entry');
select throws_ok(
  $$select * from public.verify_activity_entry('f1000000-0000-0000-0000-000000000010', 'verified')$$,
  'P0001', 'SELF_REVIEW_NOT_ALLOWED', 'student cannot verify their own log entry');
select is((select count(*)::int from public.club_activities), 0,
  'student sees zero club activities from tenant B');

reset role;

-- ---------------------------------------------------------------
-- Faculty A2 (not coordinator of Coding Club)
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"a4000000-0000-0000-0000-000000000004","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"faculty"}', true);
set local role authenticated;

select is((select count(*)::int from public.clubs), 3,
  'non-coordinator faculty sees all tenant A clubs');
select is((select count(*)::int from public.club_memberships), 4,
  'non-coordinator faculty sees all tenant A memberships');
select is((select count(*)::int from public.student_activity_log), 3,
  'non-coordinator faculty sees all tenant A activity log entries');
select is((select count(*)::int from public.student_activity_log
            where tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0,
  'faculty sees zero log entries from tenant B');
select throws_ok(
  $$select * from public.decide_club_membership(
      (select id from public.club_memberships
        where club_id = 'c1000000-0000-0000-0000-000000000001'
          and student_id = 'a5000000-0000-0000-0000-000000000005' and status = 'pending'),
      'approved')$$,
  'P0001', 'NOT_AUTHORIZED', 'non-coordinator faculty cannot approve a club join request');
select throws_ok(
  $$insert into public.club_activities (tenant_id, club_id, title, activity_type, activity_date, created_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'c1000000-0000-0000-0000-000000000001',
            'Unauthorized Meeting', 'meeting', current_date, 'a4000000-0000-0000-0000-000000000004')$$,
  '42501', null, 'non-coordinator faculty cannot post activities for another club');
select throws_ok(
  $$select * from public.verify_activity_entry('f1000000-0000-0000-0000-000000000001', 'verified')$$,
  'P0001', 'NOT_AUTHORIZED', 'non-coordinator faculty cannot verify a log entry');

reset role;

-- ---------------------------------------------------------------
-- Coord A (coordinator of Coding Club c100...001)
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"a3000000-0000-0000-0000-000000000003","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"faculty"}', true);
set local role authenticated;

select is(
  (select status from public.decide_club_membership(
    (select id from public.club_memberships
      where club_id = 'c1000000-0000-0000-0000-000000000001'
        and student_id = 'a5000000-0000-0000-0000-000000000005' and status = 'pending'),
    'approved')),
  'active', 'coordinator can approve a pending membership in their club');
select lives_ok(
  $$insert into public.club_activities (tenant_id, club_id, title, activity_type, activity_date, created_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'c1000000-0000-0000-0000-000000000001',
            'Weekly Coding Session', 'workshop', current_date, 'a3000000-0000-0000-0000-000000000003')$$,
  'coordinator can post an activity for their own club');
select throws_ok(
  $$insert into public.club_activities (tenant_id, club_id, title, activity_type, activity_date, created_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'c1000000-0000-0000-0000-000000000003',
            'Other Club Activity', 'meeting', current_date, 'a3000000-0000-0000-0000-000000000003')$$,
  '42501', null, 'coordinator cannot post an activity for another club');
select is(
  (select status from public.verify_activity_entry('f1000000-0000-0000-0000-000000000001', 'verified', 'Confirmed')),
  'verified', 'coordinator can verify a log entry linked to their club');
select throws_ok(
  $$select * from public.verify_activity_entry('f1000000-0000-0000-0000-000000000002', 'verified')$$,
  'P0001', 'NOT_AUTHORIZED', 'coordinator cannot verify a log entry linked to a different club');

-- Assigned activities created by Coord A
select is(
  (select assigned_count from public.create_assigned_activity(
    'Hackathon Prep', 'workshop', 'Prepare project', current_date, current_date + 5, 4,
    'c1000000-0000-0000-0000-000000000001', 'students',
    array['a5000000-0000-0000-0000-000000000005', 'a6000000-0000-0000-0000-000000000006']::uuid[])),
  2, 'faculty can create an assigned activity for two chosen students');
select is(
  (select assigned_count from public.create_assigned_activity(
    'Club Hackathon', 'competition', null, current_date, current_date + 3, 6,
    'c1000000-0000-0000-0000-000000000001', 'club', '{}'::uuid[])),
  2, 'targeting a club assigns its active members only');
select is(
  (select assigned_count from public.create_assigned_activity(
    'Campus Volunteering', 'volunteering', null, current_date, current_date + 4, 2,
    null, 'all', '{}'::uuid[])),
  2, 'targeting all students assigns every active student in tenant A only');
select throws_ok(
  $$select * from public.create_assigned_activity(
    'Bad Target', 'other', null, current_date, null, null, null, 'students',
    array['a4000000-0000-0000-0000-000000000004']::uuid[])$$,
  'P0001', 'STUDENT_NOT_FOUND', 'assigning a faculty member as a student fails');
select throws_ok(
  $$select * from public.create_assigned_activity(
    'Empty Target', 'other', null, current_date, null, null, null, 'students', '{}'::uuid[])$$,
  'P0001', 'NO_STUDENTS', 'empty target fails with NO_STUDENTS');
select throws_ok(
  $$select * from public.create_assigned_activity(
    'Uncoordinated Club', 'workshop', null, current_date, null, null,
    'c1000000-0000-0000-0000-000000000003', 'club', '{}'::uuid[])$$,
  'P0001', 'CLUB_NOT_COORDINATED', 'faculty cannot assign targeting a club they do not coordinate');

reset role;

-- Note: third activity had due_date = current_date - 1, wait: due_date >= activity_date constraint!
-- Wait: in fixture above, let's check if 'Campus Volunteering' passed due_date >= activity_date.
-- Let's make sure we test DEADLINE_PASSED cleanly using a past activity_date + past due_date below!

-- Fix: let's insert a closed/past-due activity cleanly via Coord A or check what happened:
-- Wait: current_date - 1 < current_date violates due_date >= activity_date, so let's adjust that test in-place before running!
-- Let's test 'Campus Volunteering' with activity_date = current_date - 2, due_date = current_date - 1!
reset role;

-- ---------------------------------------------------------------
-- Student A1: edit restriction after verification + assigned activities
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"a5000000-0000-0000-0000-000000000005","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"student"}', true);
set local role authenticated;

select throws_ok(
  $$select * from public.create_assigned_activity(
    'Student Attempt', 'other', null, current_date, null, null, null, 'all', '{}'::uuid[])$$,
  'P0001', 'NOT_AUTHORIZED', 'student cannot create an assigned activity');
select is((select count(*)::int from public.assigned_activities), 3,
  'student sees only activities assigned to them');
select is((select count(*)::int from public.activity_assignees), 3,
  'student never sees another student''s assignee row');
select is(
  (select status from public.submit_assigned_activity(
    (select aa.id from public.activity_assignees aa
      join public.assigned_activities a on a.id = aa.activity_id
     where a.title = 'Hackathon Prep' and aa.student_id = 'a5000000-0000-0000-0000-000000000005'),
    'Submitted prototype', '1st place', 4)),
  'submitted', 'student can submit their own assigned activity');
select throws_ok(
  $$select * from public.submit_assigned_activity(
    (select id from public.activity_assignees
      where student_id <> 'a5000000-0000-0000-0000-000000000005' limit 1),
    'Steal', null, 1)$$,
  'P0001', 'ASSIGNMENT_NOT_FOUND', 'submitting another student''s assignment fails');

reset role;

-- ---------------------------------------------------------------
-- Faculty A2 (non-creator) vs Coord A (creator) review + HOD review
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"a4000000-0000-0000-0000-000000000004","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"faculty"}', true);
set local role authenticated;

select is((select count(*)::int from public.assigned_activities), 3,
  'other faculty member can see assigned activities in tenant A');
select throws_ok(
  $$select * from public.review_assigned_activity(
    (select aa.id from public.activity_assignees aa
      join public.assigned_activities a on a.id = aa.activity_id
     where a.title = 'Hackathon Prep' and aa.student_id = 'a5000000-0000-0000-0000-000000000005'),
    'completed', 'Great', 4)$$,
  'P0001', 'NOT_AUTHORIZED', 'faculty who is not creator/coordinator cannot review');

reset role;

select set_config('request.jwt.claims',
  '{"sub":"a3000000-0000-0000-0000-000000000003","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"faculty"}', true);
set local role authenticated;

select is(
  (select status from public.review_assigned_activity(
    (select aa.id from public.activity_assignees aa
      join public.assigned_activities a on a.id = aa.activity_id
     where a.title = 'Hackathon Prep' and aa.student_id = 'a5000000-0000-0000-0000-000000000005'),
    'completed', 'Well done', null)),
  'completed', 'creator can mark an assigned activity completed');
select throws_ok(
  $$select * from public.review_assigned_activity(
    (select aa.id from public.activity_assignees aa
      join public.assigned_activities a on a.id = aa.activity_id
     where a.title = 'Hackathon Prep' and aa.student_id = 'a5000000-0000-0000-0000-000000000005'),
    'absent', null, null)$$,
  'P0001', 'ALREADY_REVIEWED', 'reviewing an already-reviewed assignee fails');
select is(
  (select public.review_assigned_activity_bulk(
    (select id from public.assigned_activities where title = 'Club Hackathon'),
    (select array_agg(id) from public.activity_assignees
      where activity_id = (select id from public.assigned_activities where title = 'Club Hackathon')),
    'absent', 'Did not attend')),
  2, 'bulk review marks assignees absent');

-- Cancel Hackathon Prep to test ACTIVITY_CLOSED, and test past-due activity for DEADLINE_PASSED
update public.assigned_activities set status = 'cancelled' where title = 'Hackathon Prep';
select is(
  (select assigned_count from public.create_assigned_activity(
    'Past Due Event', 'seminar', null, current_date - 5, current_date - 1, 2,
    null, 'students', array['a5000000-0000-0000-0000-000000000005']::uuid[])),
  1, 'created past-due activity for deadline test');

reset role;

-- Student A1 sees the auto-verified log entry and hits ACTIVITY_CLOSED / DEADLINE_PASSED
select set_config('request.jwt.claims',
  '{"sub":"a5000000-0000-0000-0000-000000000005","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"student"}', true);
set local role authenticated;

select is(
  (select count(*)::int from public.student_activity_log
    where student_id = 'a5000000-0000-0000-0000-000000000005'
      and source = 'assigned' and status = 'verified'),
  1, 'completed assigned activity creates a verified log entry visible to the student');
select throws_ok(
  $$select * from public.submit_assigned_activity(
    (select aa.id from public.activity_assignees aa
      join public.assigned_activities a on a.id = aa.activity_id
     where a.title = 'Hackathon Prep' and aa.student_id = 'a5000000-0000-0000-0000-000000000005'),
    'Late', null, 1)$$,
  'P0001', 'ACTIVITY_CLOSED', 'submitting on a cancelled activity fails');
select throws_ok(
  $$select * from public.submit_assigned_activity(
    (select aa.id from public.activity_assignees aa
      join public.assigned_activities a on a.id = aa.activity_id
     where a.title = 'Past Due Event' and aa.student_id = 'a5000000-0000-0000-0000-000000000005'),
    'Past due', null, 1)$$,
  'P0001', 'DEADLINE_PASSED', 'submitting past due_date fails');

reset role;

-- ---------------------------------------------------------------
-- Student A2 cannot edit after verification
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"a6000000-0000-0000-0000-000000000006","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"student"}', true);
set local role authenticated;

update public.student_activity_log set title = 'Tampered'
 where id = 'f1000000-0000-0000-0000-000000000001';
reset role;
select is((select title from public.student_activity_log where id = 'f1000000-0000-0000-0000-000000000001'),
  'Coding Contest', 'student cannot edit a verified log entry');

-- ---------------------------------------------------------------
-- HOD A: reads all, verifies any log entry, reviews faculty's assigned activity
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"a2000000-0000-0000-0000-000000000002","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"hod"}', true);
set local role authenticated;

select is((select count(*)::int from public.clubs), 3, 'HOD sees all tenant A clubs');
select is(
  (select status from public.verify_activity_entry('f1000000-0000-0000-0000-000000000002', 'verified', 'Good work')),
  'verified', 'HOD can verify any student activity log entry');
select is(
  (select status from public.review_assigned_activity(
    (select aa.id from public.activity_assignees aa
      join public.assigned_activities a on a.id = aa.activity_id
     where a.title = 'Campus Volunteering' and aa.student_id = 'a5000000-0000-0000-0000-000000000005'),
    'not_completed', 'Missing report', null)),
  'not_completed', 'HOD can review an assigned activity created by faculty');

reset role;

-- ---------------------------------------------------------------
-- Admin A: creates/archives clubs, coordinator validation, audit log
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"a1000000-0000-0000-0000-000000000001","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"institution_admin"}', true);
set local role authenticated;

select lives_ok(
  $$insert into public.clubs (id, tenant_id, name, category, coordinator_id, created_by)
    values ('c1000000-0000-0000-0000-000000000099', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
            'Literary Society', 'literary', 'a4000000-0000-0000-0000-000000000004',
            'a1000000-0000-0000-0000-000000000001')$$,
  'admin can create a club');
select throws_ok(
  $$insert into public.clubs (tenant_id, name, category, coordinator_id, created_by)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Bad Coord Club', 'other',
            'a5000000-0000-0000-0000-000000000005', 'a1000000-0000-0000-0000-000000000001')$$,
  'P0001', 'COORDINATOR_NOT_FOUND', 'assigning a student as coordinator fails');
update public.clubs set status = 'archived' where id = 'c1000000-0000-0000-0000-000000000099';
select ok((select count(*) from public.audit_log where entity_type = 'clubs') > 0,
  'club changes are written to the audit log');
select ok((select count(*) from public.audit_log where entity_type = 'assigned_activities') > 0,
  'assigned activity changes are written to the audit log');

reset role;

-- Student A1 cannot join archived club
select set_config('request.jwt.claims',
  '{"sub":"a5000000-0000-0000-0000-000000000005","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"student"}', true);
set local role authenticated;

select throws_ok(
  $$select * from public.join_club('c1000000-0000-0000-0000-000000000099')$$,
  'P0001', 'CLUB_NOT_FOUND', 'cannot join an archived club');

reset role;

-- ---------------------------------------------------------------
-- Placement Officer A: reads verified entries only, cannot insert
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"a7000000-0000-0000-0000-000000000007","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"placement_officer"}', true);
set local role authenticated;

select is((select count(*)::int from public.student_activity_log where status <> 'verified'), 0,
  'placement officer sees zero unverified log entries');
select is((select count(*)::int from public.student_activity_log where status = 'verified'), 3,
  'placement officer sees verified log entries in tenant A only');
select throws_ok(
  $$insert into public.student_activity_log (tenant_id, student_id, title, category, activity_date)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a7000000-0000-0000-0000-000000000007',
            'Placement Insert', 'other', current_date)$$,
  '42501', null, 'placement officer cannot insert activity log entries');

reset role;

-- ---------------------------------------------------------------
-- Tenant B isolation
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"b5000000-0000-0000-0000-000000000005","role":"authenticated","tenant_id":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","user_role":"student"}', true);
set local role authenticated;

select is((select count(*)::int from public.assigned_activities), 0,
  'tenant B student sees zero assigned activities from tenant A');
select is((select count(*)::int from public.activity_assignees), 0,
  'tenant B student sees zero assignees from tenant A');

reset role;

-- ---------------------------------------------------------------
-- Anonymous
-- ---------------------------------------------------------------
set local role anon;
select throws_ok($$select count(*) from public.clubs$$, '42501', null, 'anon has no access to clubs');
select throws_ok($$select count(*) from public.student_activity_log$$, '42501', null, 'anon has no access to student_activity_log');
select throws_ok($$select count(*) from public.assigned_activities$$, '42501', null, 'anon has no access to assigned_activities');
reset role;

select * from finish();
rollback;
