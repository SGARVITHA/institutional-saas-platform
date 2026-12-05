-- Attendance and Events: roles and tenant isolation (pgTAP)
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into public.tenants (id, name, slug, allowed_email_domains) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Tenant A', 'tenant-a', '{a.test}'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Tenant B', 'tenant-b', '{b.test}');
insert into auth.users (id, email) values
  ('a3333333-3333-3333-3333-333333333333', 'faculty@a.test'),
  ('a4444444-4444-4444-4444-444444444444', 'student@a.test'),
  ('b2222222-2222-2222-2222-222222222222', 'student@b.test'),
  ('a1111111-1111-1111-1111-111111111111', 'admin@a.test'),
  ('a6666666-6666-6666-6666-666666666666', 'po@a.test');
-- Roles come from active memberships. No profile rows for A: same as CSV onboarding.
insert into public.memberships (tenant_id, user_id, role, email, full_name)
select t::uuid, u::uuid, r, e, n from (values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','a3333333-3333-3333-3333-333333333333','faculty','faculty@a.test','Faculty A'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','a4444444-4444-4444-4444-444444444444','student','student@a.test','Student A'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','a1111111-1111-1111-1111-111111111111','institution_admin','admin@a.test','Admin A'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','a6666666-6666-6666-6666-666666666666','placement_officer','po@a.test','Officer A'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','b2222222-2222-2222-2222-222222222222','student','student@b.test','Student B')
) v(t,u,r,e,n);
insert into public.course_assignments (id, tenant_id, course_code, course_title, section, academic_term, faculty_id) values
  ('c1111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'MA101', 'Maths', 'A', '2026-ODD', 'a3333333-3333-3333-3333-333333333333');
insert into public.course_students values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'c1111111-1111-1111-1111-111111111111', 'a4444444-4444-4444-4444-444444444444');

select set_config('request.jwt.claims', '{"sub":"a3333333-3333-3333-3333-333333333333","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"faculty"}', true);
set local role authenticated;
select lives_ok($$select public.submit_attendance('c1111111-1111-1111-1111-111111111111', current_date - 1, 1,
  '[{"studentId":"a4444444-4444-4444-4444-444444444444","status":"A"}]')$$, 'faculty submits');
select throws_ok($$select public.submit_attendance('c1111111-1111-1111-1111-111111111111', current_date - 1, 1,
  '[{"studentId":"a4444444-4444-4444-4444-444444444444","status":"P"}]')$$, '23505', null, 'duplicate session blocked');
select throws_ok($$select public.submit_attendance('c1111111-1111-1111-1111-111111111111', current_date - 1, 2, '[]')$$,
  'P0001', null, 'incomplete list blocked');
insert into public.events (id, tenant_id, title, starts_at, ends_at, registration_closes_at, capacity, created_by) values
  ('e1111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Fest', now() + interval '2 days',
   now() + interval '3 days', now() + interval '1 day', 5, 'a3333333-3333-3333-3333-333333333333');
update public.events set status = 'published' where id = 'e1111111-1111-1111-1111-111111111111';

select set_config('request.jwt.claims', '{"sub":"a4444444-4444-4444-4444-444444444444","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"student"}', true);
select is((select shortage from public.my_attendance()), true, 'student sees shortage');
select throws_ok($$update public.attendance_records set status = 'P'$$, '42501', null, 'student cannot edit attendance');
select lives_ok($$select public.register_for_event('e1111111-1111-1111-1111-111111111111')$$, 'student registers');
select throws_ok($$select public.register_for_event('e1111111-1111-1111-1111-111111111111')$$, '23505', null, 'no duplicate registration');
select throws_ok($$select public.check_in('e1111111-1111-1111-1111-111111111111', gen_random_uuid())$$, '42501', null, 'student cannot check in');

select set_config('request.jwt.claims', '{"sub":"b2222222-2222-2222-2222-222222222222","role":"authenticated","tenant_id":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","user_role":"student"}', true);
select is((select count(*)::int from public.events), 0, 'other tenant sees no events');
select is((select count(*)::int from public.attendance_records), 0, 'other tenant sees no records');
select is((select count(*)::int from public.course_students), 0, 'other tenant sees no class lists');
select throws_ok($$select public.register_for_event('e1111111-1111-1111-1111-111111111111')$$, 'P0002', null, 'other tenant cannot register');

select set_config('request.jwt.claims', '{"sub":"a3333333-3333-3333-3333-333333333333","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"faculty"}', true);
select is((select full_name from public.course_roster('c1111111-1111-1111-1111-111111111111')), 'Student A', 'faculty sees roster without profiles');
select is((select count(*)::int from public.event_registrants('e1111111-1111-1111-1111-111111111111')), 1, 'organiser sees registrants');
select set_config('request.jwt.claims', '{"sub":"a1111111-1111-1111-1111-111111111111","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"institution_admin"}', true);
select is((select count(*)::int from public.course_roster('c1111111-1111-1111-1111-111111111111')), 1, 'admin sees roster');
select throws_ok($$select public.submit_attendance('c1111111-1111-1111-1111-111111111111', current_date - 2, 1, '[]')$$, '42501', null, 'admin cannot mark attendance');
select is((select count(*)::int from public.event_registrants('e1111111-1111-1111-1111-111111111111')), 1, 'admin can manage any event');
select set_config('request.jwt.claims', '{"sub":"a6666666-6666-6666-6666-666666666666","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"placement_officer"}', true);
select is((select count(*)::int from public.attendance_records), 0, 'placement officer sees no attendance');
select throws_ok($$select public.register_for_event('e1111111-1111-1111-1111-111111111111')$$, '42501', null, 'placement officer cannot register');
select throws_ok($$select * from public.event_registrants('e1111111-1111-1111-1111-111111111111')$$, '42501', null, 'placement officer cannot see registrants');

select * from finish();
rollback;
