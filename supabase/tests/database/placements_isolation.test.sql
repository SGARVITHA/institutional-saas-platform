-- CampusOps Placements Module: comprehensive tenant isolation, privacy,
-- eligibility RPC, finalized-offer, cascade-restrict, HOD enrollment scoping,
-- and role-matrix verification (pgTAP).
-- Run in staging/local Supabase after 20261209000000 + 20261209000100 + 20261209000200
-- with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(94);

-- Synthetic fixtures created as database owner
insert into public.tenants (id, name, slug, allowed_email_domains) values
  ('11111111-1111-4111-8111-111111111111', 'RMKEC Demo', 'rmkec-test', '{rmkec.test}'),
  ('22222222-2222-4222-8222-222222222222', 'Other College', 'other-test', '{other.test}');

insert into auth.users (id, email, email_confirmed_at) values
  ('11111111-aaaa-4aaa-8aaa-111111111111', 'tpo@rmkec.test', now()),
  ('11111111-a111-4aaa-8aaa-111111111111', 'admin@rmkec.test', now()),
  ('11111111-bbbb-4bbb-8bbb-111111111111', 'stu1@rmkec.test', now()),
  ('11111111-cccc-4ccc-8ccc-111111111111', 'stu2@rmkec.test', now()),
  ('11111111-eeee-4eee-8eee-111111111111', 'stu3@rmkec.test', now()),
  ('11111111-dddd-4ddd-8ddd-111111111111', 'hod@rmkec.test', now()),
  ('11111111-f000-4fff-8fff-111111111111', 'fac@rmkec.test', now()),
  ('22222222-aaaa-4aaa-8aaa-222222222222', 'tpo@other.test', now()),
  ('22222222-bbbb-4bbb-8bbb-222222222222', 'stu@other.test', now()),
  ('99999999-9999-4999-8999-999999999999', 'plat@campusops.test', now());

insert into public.platform_admins (user_id) values
  ('99999999-9999-4999-8999-999999999999');

insert into public.profiles (id, tenant_id, full_name, email) values
  ('11111111-aaaa-4aaa-8aaa-111111111111', '11111111-1111-4111-8111-111111111111', 'Officer A', 'tpo@rmkec.test'),
  ('11111111-a111-4aaa-8aaa-111111111111', '11111111-1111-4111-8111-111111111111', 'Admin A', 'admin@rmkec.test'),
  ('11111111-bbbb-4bbb-8bbb-111111111111', '11111111-1111-4111-8111-111111111111', 'Student A1', 'stu1@rmkec.test'),
  ('11111111-cccc-4ccc-8ccc-111111111111', '11111111-1111-4111-8111-111111111111', 'Student A2', 'stu2@rmkec.test'),
  ('11111111-eeee-4eee-8eee-111111111111', '11111111-1111-4111-8111-111111111111', 'Student A3', 'stu3@rmkec.test'),
  ('11111111-dddd-4ddd-8ddd-111111111111', '11111111-1111-4111-8111-111111111111', 'HOD A', 'hod@rmkec.test'),
  ('11111111-f000-4fff-8fff-111111111111', '11111111-1111-4111-8111-111111111111', 'Faculty A', 'fac@rmkec.test'),
  ('22222222-aaaa-4aaa-8aaa-222222222222', '22222222-2222-4222-8222-222222222222', 'Officer B', 'tpo@other.test'),
  ('22222222-bbbb-4bbb-8bbb-222222222222', '22222222-2222-4222-8222-222222222222', 'Student B', 'stu@other.test');

insert into public.memberships (tenant_id, user_id, role, email, full_name, status) values
  ('11111111-1111-4111-8111-111111111111', '11111111-aaaa-4aaa-8aaa-111111111111', 'placement_officer', 'tpo@rmkec.test', 'Officer A', 'active'),
  ('11111111-1111-4111-8111-111111111111', '11111111-a111-4aaa-8aaa-111111111111', 'institution_admin', 'admin@rmkec.test', 'Admin A', 'active'),
  ('11111111-1111-4111-8111-111111111111', '11111111-bbbb-4bbb-8bbb-111111111111', 'student', 'stu1@rmkec.test', 'Student A1', 'active'),
  ('11111111-1111-4111-8111-111111111111', '11111111-cccc-4ccc-8ccc-111111111111', 'student', 'stu2@rmkec.test', 'Student A2', 'active'),
  ('11111111-1111-4111-8111-111111111111', '11111111-eeee-4eee-8eee-111111111111', 'student', 'stu3@rmkec.test', 'Student A3', 'active'),
  ('11111111-1111-4111-8111-111111111111', '11111111-dddd-4ddd-8ddd-111111111111', 'hod', 'hod@rmkec.test', 'HOD A', 'active'),
  ('11111111-1111-4111-8111-111111111111', '11111111-f000-4fff-8fff-111111111111', 'faculty', 'fac@rmkec.test', 'Faculty A', 'active'),
  ('22222222-2222-4222-8222-222222222222', '22222222-aaaa-4aaa-8aaa-222222222222', 'placement_officer', 'tpo@other.test', 'Officer B', 'active'),
  ('22222222-2222-4222-8222-222222222222', '22222222-bbbb-4bbb-8bbb-222222222222', 'student', 'stu@other.test', 'Student B', 'active');

-- Seed Institutional Ops hierarchy when deployed (exercises authoritative HOD & eligibility paths)
do $$
begin
  if to_regclass('public.departments') is not null then
    insert into public.departments (id, tenant_id, name, code, hod_user_id) values
      ('de111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'Computer Science', 'CSE', '11111111-dddd-4ddd-8ddd-111111111111'),
      ('de222222-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'Information Technology', 'IT', null)
    on conflict do nothing;

    if to_regclass('public.programs') is not null
       and to_regclass('public.batches') is not null
       and to_regclass('public.student_enrollments') is not null then
      insert into public.programs (id, tenant_id, department_id, name, degree_type, duration_years) values
        ('0a111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'de111111-1111-4111-8111-111111111111', 'B.Tech CSE', 'UG', 4),
        ('0a222222-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'de222222-1111-4111-8111-111111111111', 'B.Tech IT', 'UG', 4)
      on conflict do nothing;

      insert into public.batches (id, tenant_id, program_id, name, academic_year, semester, section) values
        ('ba111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', '0a111111-1111-4111-8111-111111111111', '2027', '2023-2027', 7, 'A'),
        ('ba222222-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', '0a222222-1111-4111-8111-111111111111', '2027', '2023-2027', 7, 'A')
      on conflict do nothing;

      -- Student A1 enrolled in CSE; Student A2 enrolled in IT (even with stale profile dept='CSE')
      insert into public.student_enrollments (id, tenant_id, student_user_id, batch_id, roll_number, cgpa) values
        ('0e111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', '11111111-bbbb-4bbb-8bbb-111111111111', 'ba111111-1111-4111-8111-111111111111', 'RMK001', 8.75),
        ('0e222222-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', '11111111-cccc-4ccc-8ccc-111111111111', 'ba222222-1111-4111-8111-111111111111', 'RMK002', 8.10)
      on conflict do nothing;
    end if;
  end if;
end $$;

-- Student A2 intentionally has stale department='CSE' on profile to test M3 fix
insert into public.placement_student_profiles (tenant_id, user_id, roll_number, department, program, batch, graduation_year, cgpa, active_backlogs) values
  ('11111111-1111-4111-8111-111111111111', '11111111-bbbb-4bbb-8bbb-111111111111', 'RMK001', 'CSE', 'B.Tech CSE', '2027', 2027, 8.75, 0),
  ('11111111-1111-4111-8111-111111111111', '11111111-cccc-4ccc-8ccc-111111111111', 'RMK002', case when to_regclass('public.student_enrollments') is not null then 'CSE' else 'IT' end, 'B.Tech IT', '2027', 2027, 8.10, 0);

insert into public.placement_companies (id, tenant_id, name, industry, location, website, contact_name, contact_email, contact_phone, notes, status) values
  ('c1111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'Acme Cloud', 'Cloud', 'Chennai', 'https://acme.test', 'Recruiter A', 'hr@acme.test', '+91-90000-00001', 'Private note', 'active'),
  ('c2222222-2222-4222-8222-222222222222', '22222222-2222-4222-8222-222222222222', 'Beta Corp', 'Software', 'Pune', 'https://beta.test', 'Recruiter B', 'hr@beta.test', null, null, 'active');

insert into public.placement_drives (id, tenant_id, company_id, title, role_title, job_description, work_location, ctc_lpa, openings_count, application_open_at, application_deadline, status) values
  ('d1111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'c1111111-1111-4111-8111-111111111111', 'Acme Drive', 'SDE I', 'Backend role', 'Chennai', 12.0, 5, now() - interval '1 day', now() + interval '7 days', 'open'),
  ('d1111111-1111-4111-8111-111111111112', '11111111-1111-4111-8111-111111111111', 'c1111111-1111-4111-8111-111111111111', 'Acme Draft', 'SDE II', 'Draft role', 'Chennai', 15.0, 2, now() - interval '1 day', now() + interval '7 days', 'draft'),
  ('d1111111-1111-4111-8111-111111111113', '11111111-1111-4111-8111-111111111111', 'c1111111-1111-4111-8111-111111111111', 'Strict Drive', 'Principal SDE', 'High bar role', 'Chennai', 20.0, 1, now() - interval '1 day', now() + interval '7 days', 'open'),
  ('d1111111-1111-4111-8111-111111111114', '11111111-1111-4111-8111-111111111111', 'c1111111-1111-4111-8111-111111111111', 'Second Offer Drive', 'Platform SDE', 'Second offer test', 'Chennai', 14.0, 1, now() - interval '1 day', now() + interval '7 days', 'open'),
  ('d2222222-2222-4222-8222-222222222222', '22222222-2222-4222-8222-222222222222', 'c2222222-2222-4222-8222-222222222222', 'Beta Drive', 'Analyst', 'Data role', 'Pune', 9.0, 3, now() - interval '1 day', now() + interval '7 days', 'open');

insert into public.placement_eligibility_rules (tenant_id, drive_id, min_cgpa, max_active_backlogs, allowed_departments, allowed_graduation_years, allow_already_placed) values
  ('11111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111', 7.50, 0, '{CSE,IT}', '{2027}', false),
  ('11111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111112', 8.00, 0, '{CSE}', '{2027}', false),
  ('11111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111113', 9.50, 0, '{CSE}', '{2028}', false),
  ('11111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111114', 7.00, 0, '{CSE,IT}', '{2027}', false);

-- ---------------------------------------------------------------
-- 1. Metadata: student views omit sensitive cols & advisory lock present
-- ---------------------------------------------------------------
select is((select count(*)::int from information_schema.columns where table_schema = 'public' and table_name = 'placement_companies_student' and column_name in ('contact_name','contact_email','contact_phone','notes')), 0, 'companies student view omits contact/notes');
select is((select count(*)::int from information_schema.columns where table_schema = 'public' and table_name = 'placement_applications_student' and column_name in ('officer_notes','rejection_reason','updated_by')), 0, 'applications student view omits officer notes');
select is((select count(*)::int from information_schema.columns where table_schema = 'public' and table_name = 'placement_application_history_student' and column_name in ('note','changed_by')), 0, 'history student view omits note and changed_by');
select is((select count(*)::int from information_schema.columns where table_schema = 'public' and table_name = 'placement_interviews_student' and column_name in ('result','score','feedback','interviewer_name')), 0, 'interviews student view omits internal evaluation fields');
select is((select count(*)::int from information_schema.columns where table_schema = 'public' and table_name = 'placement_offers_student' and column_name in ('notes','created_by')), 0, 'offers student view omits internal notes');
select ok((select pg_get_functiondef('public.placement_student_respond_offer(uuid,text)'::regprocedure) like '%pg_advisory_xact_lock%'), 'offer response RPC uses per-student advisory lock');
select ok((select pg_get_functiondef('public.placement_student_apply_to_drive(uuid,text,text)'::regprocedure) like '%check_student_drive_eligibility%'), 'apply RPC enforces DB-side eligibility check');

-- ---------------------------------------------------------------
-- 2. Cross-tenant FK, duplicate company name & URL CHECK constraints
-- ---------------------------------------------------------------
select throws_ok(
  $$insert into public.placement_companies (tenant_id, name, industry, location, contact_name, contact_email)
    values ('11111111-1111-4111-8111-111111111111', 'acme cloud', 'Cloud', 'Chennai', 'HR', 'hr@acme2.test')$$,
  '23505', null, 'duplicate normalized company name blocked inside tenant');

select throws_ok(
  $$insert into public.placement_companies (tenant_id, name, industry, location, website, contact_name, contact_email)
    values ('11111111-1111-4111-8111-111111111111', 'Bad URL Co', 'Cloud', 'Chennai', 'javascript:alert(1)', 'HR', 'hr@bad.test')$$,
  '23514', null, 'invalid website URL scheme rejected');

select throws_ok(
  $$insert into public.placement_drives (tenant_id, company_id, title, role_title, job_description, work_location, ctc_lpa, openings_count, application_open_at, application_deadline)
    values ('11111111-1111-4111-8111-111111111111', 'c2222222-2222-4222-8222-222222222222', 'Cross', 'Dev', 'Desc', 'Pune', 8.0, 1, now(), now() + interval '3 days')$$,
  '23503', null, 'composite FK blocks cross-tenant drive->company link');

select throws_ok(
  $$insert into public.placement_applications (tenant_id, drive_id, student_user_id)
    values ('11111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111', '22222222-aaaa-4aaa-8aaa-222222222222')$$,
  '23503', null, 'trigger blocks application for user from another tenant');

-- ---------------------------------------------------------------
-- 3. Officer A (Tenant 1) — immutable columns, no delete, offer re-issue, history immutability
-- ---------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-aaaa-4aaa-8aaa-111111111111","tenant_id":"11111111-1111-4111-8111-111111111111","user_role":"placement_officer"}', true);
set local role authenticated;

select is((select count(*)::int from public.placement_companies), 1, 'officer A sees only tenant A companies');
select is((select count(*)::int from public.placement_drives), 4, 'officer A sees tenant A open+draft drives');
select throws_ok($$delete from public.placement_companies where id = 'c1111111-1111-4111-8111-111111111111'$$, '42501', null, 'officer cannot hard-delete companies');
select throws_ok($$delete from public.placement_drives where id = 'd1111111-1111-4111-8111-111111111111'$$, '42501', null, 'officer cannot hard-delete drives');
select throws_ok($$update public.placement_companies set created_by = '11111111-bbbb-4bbb-8bbb-111111111111' where id = 'c1111111-1111-4111-8111-111111111111'$$, '42501', null, 'officer cannot alter immutable created_by');

insert into public.placement_applications (id, drive_id, student_user_id, stage, officer_notes) values
  ('a1111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111', '11111111-bbbb-4bbb-8bbb-111111111111', 'selected', 'Secret officer note'),
  ('a1111111-1111-4111-8111-111111111112', 'd1111111-1111-4111-8111-111111111114', '11111111-bbbb-4bbb-8bbb-111111111111', 'selected', 'Second drive note');

insert into public.placement_interviews (id, application_id, round_number, round_name, scheduled_at, result, score, feedback) values
  ('e1111111-1111-4111-8111-111111111111', 'a1111111-1111-4111-8111-111111111111', 1, 'Technical', now() + interval '2 days', 'passed', 90, 'Internal feedback');

select throws_ok($$update public.placement_applications set student_user_id = '11111111-cccc-4ccc-8ccc-111111111111' where id = 'a1111111-1111-4111-8111-111111111111'$$, '42501', null, 'officer cannot reassign application student_user_id');
select throws_ok($$insert into public.placement_application_history (tenant_id, application_id, to_stage) values ('11111111-1111-4111-8111-111111111111', 'a1111111-1111-4111-8111-111111111111', 'selected')$$, '42501', null, 'officer cannot directly insert history');
select throws_ok($$update public.placement_application_history set note = 'tampered'$$, '42501', null, 'history is immutable on update');
select throws_ok($$delete from public.placement_application_history$$, '42501', null, 'history cannot be deleted');

-- Offer lifecycle: duplicate pending blocked, revoke -> re-issue, expire -> re-issue, decline -> re-issue
insert into public.placement_offers (id, application_id, drive_id, company_id, student_user_id, offered_role, package_ctc_lpa, status, notes) values
  ('f1111111-1111-4111-8111-111111111110', 'a1111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111', 'c1111111-1111-4111-8111-111111111111', '11111111-bbbb-4bbb-8bbb-111111111111', 'SDE I', 11.0, 'pending', 'Internal memo');

select throws_ok(
  $$insert into public.placement_offers (application_id, drive_id, company_id, student_user_id, offered_role, package_ctc_lpa, status)
    values ('a1111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111', 'c1111111-1111-4111-8111-111111111111', '11111111-bbbb-4bbb-8bbb-111111111111', 'SDE I', 12.0, 'pending')$$,
  '23505', null, 'cannot have two simultaneously pending offers for same application');

update public.placement_offers set status = 'revoked' where id = 'f1111111-1111-4111-8111-111111111110';

select throws_ok(
  $$update public.placement_offers set package_ctc_lpa = 99.0 where id = 'f1111111-1111-4111-8111-111111111110'$$,
  '42501', null, 'cannot modify terms of a revoked finalized offer');
select throws_ok(
  $$update public.placement_offers set status = 'pending' where id = 'f1111111-1111-4111-8111-111111111110'$$,
  '42501', null, 'cannot revert revoked offer back to pending');

select lives_ok(
  $$insert into public.placement_offers (id, application_id, drive_id, company_id, student_user_id, offered_role, package_ctc_lpa, status)
    values ('f1111111-1111-4111-8111-111111111112', 'a1111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111', 'c1111111-1111-4111-8111-111111111111', '11111111-bbbb-4bbb-8bbb-111111111111', 'SDE I', 12.0, 'pending')$$,
  'can re-issue offer after revoked');

update public.placement_offers set status = 'expired' where id = 'f1111111-1111-4111-8111-111111111112';

select lives_ok(
  $$insert into public.placement_offers (id, application_id, drive_id, company_id, student_user_id, offered_role, package_ctc_lpa, status, notes)
    values ('f1111111-1111-4111-8111-111111111111', 'a1111111-1111-4111-8111-111111111111', 'd1111111-1111-4111-8111-111111111111', 'c1111111-1111-4111-8111-111111111111', '11111111-bbbb-4bbb-8bbb-111111111111', 'SDE I', 12.5, 'pending', 'Revised offer')$$,
  'can re-issue offer after expired');

-- Expired-deadline offer + second pending offer for single-offer policy test
insert into public.placement_offers (id, application_id, drive_id, company_id, student_user_id, offered_role, package_ctc_lpa, offer_deadline, status) values
  ('f1111111-1111-4111-8111-111111111113', 'a1111111-1111-4111-8111-111111111112', 'd1111111-1111-4111-8111-111111111114', 'c1111111-1111-4111-8111-111111111111', '11111111-bbbb-4bbb-8bbb-111111111111', 'Platform SDE', 14.0, (now() at time zone 'UTC')::date - 1, 'pending');

select throws_ok($$delete from public.placement_applications where id = 'a1111111-1111-4111-8111-111111111111'$$, '42501', null, 'officer cannot hard-delete applications');
select throws_ok($$delete from public.placement_interviews where id = 'e1111111-1111-4111-8111-111111111111'$$, '42501', null, 'officer cannot hard-delete interviews');
select throws_ok($$delete from public.placement_offers where id = 'f1111111-1111-4111-8111-111111111111'$$, '42501', null, 'officer cannot hard-delete offers');

-- Owner-level ON DELETE RESTRICT check protects history even from privileged deletes
reset role;
select throws_ok(
  $$delete from public.placement_drives where id = 'd1111111-1111-4111-8111-111111111111'$$,
  '23503', null, 'ON DELETE RESTRICT blocks privileged drive deletion when applications exist');
select throws_ok(
  $$delete from public.placement_applications where id = 'a1111111-1111-4111-8111-111111111111'$$,
  '23503', null, 'ON DELETE RESTRICT blocks privileged application deletion when history/interviews exist');
set local role authenticated;

-- ---------------------------------------------------------------
-- 4. Student A1 (Tenant 1) — privacy views, eligibility RPC, offer policy
-- ---------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-bbbb-4bbb-8bbb-111111111111","tenant_id":"11111111-1111-4111-8111-111111111111","user_role":"student"}', true);

select is((select count(*)::int from public.placement_companies), 0, 'student blocked from base placement_companies');
select is((select count(*)::int from public.placement_applications), 0, 'student blocked from base placement_applications');
select is((select count(*)::int from public.placement_application_history), 0, 'student blocked from base placement_application_history');
select is((select count(*)::int from public.placement_interviews), 0, 'student blocked from base placement_interviews');
select is((select count(*)::int from public.placement_offers), 0, 'student blocked from base placement_offers');

select is((select count(*)::int from public.placement_companies_student), 1, 'student sees tenant A company in safe view');
select is((select count(*)::int from public.placement_applications_student), 2, 'student A1 sees own applications in safe view');
select is((select count(*)::int from public.placement_application_history_student), 2, 'student A1 sees own history rows in safe view');
select is((select count(*)::int from public.placement_interviews_student), 1, 'student A1 sees own interview in safe view');
select is((select schedule_status from public.placement_interviews_student limit 1), 'completed', 'student sees generic completed schedule status');
select is((select count(*)::int from public.placement_offers_student where status = 'pending'), 2, 'student A1 sees own pending offers in safe view');
select is((select count(*)::int from public.placement_drives), 3, 'student sees only open/non-draft drives');

select throws_ok($$update public.placement_student_profiles set cgpa = 10.0 where user_id = '11111111-bbbb-4bbb-8bbb-111111111111'$$, '42501', null, 'student cannot tamper with own CGPA');
select lives_ok($$update public.placement_student_profiles set skills = '{TypeScript,PostgreSQL}', resume_url = 'https://example.test/cv.pdf' where user_id = '11111111-bbbb-4bbb-8bbb-111111111111'$$, 'student can update own resume_url and skills');
select throws_ok($$update public.placement_student_profiles set resume_url = 'javascript:alert(1)' where user_id = '11111111-bbbb-4bbb-8bbb-111111111111'$$, '23514', null, 'student cannot store javascript: resume URL');

-- Eligibility & validation bypass tests on RPC
select throws_ok($$select public.placement_student_apply_to_drive('d1111111-1111-4111-8111-111111111111', null, null)$$, '23505', null, 'duplicate active application blocked via RPC');
select throws_ok($$select public.placement_student_apply_to_drive('d1111111-1111-4111-8111-111111111112', null, null)$$, 'P0001', 'DRIVE_CLOSED', 'cannot apply to draft drive via RPC');
select throws_ok($$select public.placement_student_apply_to_drive('d1111111-1111-4111-8111-111111111113', null, null)$$, 'P0001', null, 'ineligible student blocked by DB eligibility check in RPC');
select throws_ok($$select public.placement_student_apply_to_drive('d1111111-1111-4111-8111-111111111111', 'javascript:evil()', null)$$, '22023', null, 'invalid resume URL scheme rejected by RPC');

-- Expired offer & single-offer policy tests
select throws_ok($$select public.placement_student_respond_offer('f1111111-1111-4111-8111-111111111113', 'accepted')$$, 'P0001', 'OFFER_EXPIRED', 'cannot accept expired offer via RPC');
select lives_ok($$select public.placement_student_respond_offer('f1111111-1111-4111-8111-111111111111', 'accepted')$$, 'student A1 can accept valid pending offer via RPC');
select throws_ok($$select public.placement_student_respond_offer('f1111111-1111-4111-8111-111111111111', 'declined')$$, 'P0001', 'INVALID_OFFER_TRANSITION', 'student A1 cannot change an already accepted offer');

-- Officer extends deadline on second offer; single-offer policy still blocks accepting it
select set_config('request.jwt.claims', '{"sub":"11111111-aaaa-4aaa-8aaa-111111111111","tenant_id":"11111111-1111-4111-8111-111111111111","user_role":"placement_officer"}', true);
update public.placement_offers set offer_deadline = (now() at time zone 'UTC')::date + 7 where id = 'f1111111-1111-4111-8111-111111111113';
select set_config('request.jwt.claims', '{"sub":"11111111-bbbb-4bbb-8bbb-111111111111","tenant_id":"11111111-1111-4111-8111-111111111111","user_role":"student"}', true);
select throws_ok($$select public.placement_student_respond_offer('f1111111-1111-4111-8111-111111111113', 'accepted')$$, 'P0001', 'ALREADY_PLACED', 'single-offer policy blocks accepting second offer');

-- ---------------------------------------------------------------
-- 5. Student A3 — self-insert policy restrictions (M5)
-- ---------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-eeee-4eee-8eee-111111111111","tenant_id":"11111111-1111-4111-8111-111111111111","user_role":"student"}', true);
select throws_ok(
  $$insert into public.placement_student_profiles (user_id, created_by) values ('11111111-eeee-4eee-8eee-111111111111', '11111111-aaaa-4aaa-8aaa-111111111111')$$,
  '42501', null, 'student cannot spoof created_by on profile self-insert');
select throws_ok(
  $$select public.placement_student_apply_to_drive('d1111111-1111-4111-8111-111111111111', null, null)$$,
  'P0001', 'PROFILE_REQUIRED', 'student without academic profile cannot apply via RPC');
select lives_ok(
  $$insert into public.placement_student_profiles (user_id, created_by) values ('11111111-eeee-4eee-8eee-111111111111', '11111111-eeee-4eee-8eee-111111111111')$$,
  'student can self-insert clean empty placement profile');

-- ---------------------------------------------------------------
-- 6. Student A2 (Tenant 1) — peer isolation & cross-student RPC blocks
-- ---------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-cccc-4ccc-8ccc-111111111111","tenant_id":"11111111-1111-4111-8111-111111111111","user_role":"student"}', true);

select is((select count(*)::int from public.placement_student_profiles), 1, 'student A2 sees only own profile');
select is((select count(*)::int from public.placement_applications_student), 0, 'student A2 cannot see student A1 applications');
select is((select count(*)::int from public.placement_interviews_student), 0, 'student A2 cannot see student A1 interviews');
select is((select count(*)::int from public.placement_offers_student), 0, 'student A2 cannot see student A1 offers');
select is((select count(*)::int from public.placement_application_history_student), 0, 'student A2 cannot see student A1 history');
select throws_ok($$select public.placement_student_withdraw_application('a1111111-1111-4111-8111-111111111111')$$, '42501', 'FORBIDDEN', 'student A2 cannot withdraw student A1 application');
select throws_ok($$select public.placement_student_respond_offer('f1111111-1111-4111-8111-111111111113', 'declined')$$, '42501', 'FORBIDDEN', 'student A2 cannot respond to student A1 offer');
select lives_ok($$select public.placement_student_apply_to_drive('d1111111-1111-4111-8111-111111111111', null, 'Interested')$$, 'eligible student A2 can apply via RPC');
select lives_ok($$select public.placement_student_withdraw_application((select id from public.placement_applications_student where student_user_id = '11111111-cccc-4ccc-8ccc-111111111111'))$$, 'student A2 can withdraw own applied application via RPC');

-- ---------------------------------------------------------------
-- 7. HOD A (Tenant 1) — authoritative enrollment scoping (stale profile dept ignored!)
-- ---------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-dddd-4ddd-8ddd-111111111111","tenant_id":"11111111-1111-4111-8111-111111111111","user_role":"hod"}', true);

select is((select count(*)::int from public.placement_student_profiles), case when to_regclass('public.departments') is not null then 1 else 0 end, 'HOD A sees only CSE profile (stale IT profile dept ignored)');
select is((select count(*)::int from public.placement_student_academic_roster), case when to_regclass('public.departments') is not null then 1 else 0 end, 'HOD A roster shows only CSE student');
select is((select count(*)::int from public.placement_applications), case when to_regclass('public.departments') is not null then 2 else 0 end, 'HOD A sees only CSE applications');
select is((select count(*)::int from public.placement_application_history), case when to_regclass('public.departments') is not null then 2 else 0 end, 'HOD A sees only CSE history');
select is((select count(*)::int from public.placement_interviews), case when to_regclass('public.departments') is not null then 1 else 0 end, 'HOD A sees only CSE interviews');
select is((select count(*)::int from public.placement_offers), case when to_regclass('public.departments') is not null then 4 else 0 end, 'HOD A sees only CSE offers');
select throws_ok($$insert into public.placement_companies (name, industry, location, contact_name, contact_email) values ('HOD Co', 'IT', 'Chennai', 'HR', 'hr@hod.test')$$, '42501', null, 'HOD cannot mutate placement_companies');

-- ---------------------------------------------------------------
-- 8. Faculty A — redacted companies only, zero student/application access (M6)
-- ---------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-f000-4fff-8fff-111111111111","tenant_id":"11111111-1111-4111-8111-111111111111","user_role":"faculty"}', true);

select is((select count(*)::int from public.placement_companies), 0, 'faculty blocked from base placement_companies recruiter PII');
select is((select count(*)::int from public.placement_companies_student), 1, 'faculty sees non-PII company catalog via safe view');
select is((select count(*)::int from public.placement_applications), 0, 'faculty cannot read placement applications');
select is((select count(*)::int from public.placement_offers), 0, 'faculty cannot read placement offers');

-- ---------------------------------------------------------------
-- 9. Institution Admin A & Platform Admin & Cross-Tenant B & Anon
-- ---------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-a111-4aaa-8aaa-111111111111","tenant_id":"11111111-1111-4111-8111-111111111111","user_role":"institution_admin"}', true);
select is((select count(*)::int from public.placement_student_profiles), 3, 'institution admin A sees all tenant A profiles');

select set_config('request.jwt.claims', '{"sub":"99999999-9999-4999-8999-999999999999","user_role":"platform_admin"}', true);
select is((select count(*)::int from public.placement_companies), 0, 'platform admin without tenant sees 0 placement companies');

select set_config('request.jwt.claims', '{"sub":"22222222-bbbb-4bbb-8bbb-222222222222","tenant_id":"22222222-2222-4222-8222-222222222222","user_role":"student"}', true);
select is((select count(*)::int from public.placement_companies_student), 1, 'student B sees only tenant B company in safe view');
select is((select count(*)::int from public.placement_applications_student), 0, 'student B sees 0 tenant A applications');
select throws_ok($$select public.placement_student_apply_to_drive('d1111111-1111-4111-8111-111111111111', null, null)$$, 'P0002', 'NOT_FOUND', 'student B cannot apply to tenant A drive');

select set_config('request.jwt.claims', '{"sub":"22222222-aaaa-4aaa-8aaa-222222222222","tenant_id":"22222222-2222-4222-8222-222222222222","user_role":"placement_officer"}', true);
select is((select count(*)::int from public.placement_companies), 1, 'officer B sees only tenant B companies');
select is((select count(*)::int from public.placement_applications), 0, 'officer B cannot see tenant A applications');
select is((select count(*)::int from public.placement_offers), 0, 'officer B cannot see tenant A offers');
select is((select count(*)::int from public.placement_student_profiles), 0, 'officer B cannot see tenant A student profiles');

reset role;
set local role anon;
select throws_ok($$select count(*) from public.placement_companies$$, '42501', null, 'anon denied base placement_companies');
select throws_ok($$select count(*) from public.placement_companies_student$$, '42501', null, 'anon denied placement_companies_student');
select throws_ok($$select count(*) from public.placement_applications_student$$, '42501', null, 'anon denied placement_applications_student');
select throws_ok($$select count(*) from public.placement_interviews_student$$, '42501', null, 'anon denied placement_interviews_student');
select throws_ok($$select count(*) from public.placement_offers_student$$, '42501', null, 'anon denied placement_offers_student');
select throws_ok($$select count(*) from public.placement_student_academic_roster$$, '42501', null, 'anon denied placement_student_academic_roster');
select throws_ok($$select public.placement_student_apply_to_drive('d1111111-1111-4111-8111-111111111111', null, null)$$, '42501', null, 'anon denied apply RPC');
select throws_ok($$select public.placement_student_withdraw_application('a1111111-1111-4111-8111-111111111111')$$, '42501', null, 'anon denied withdraw RPC');
select throws_ok($$select public.placement_student_respond_offer('f1111111-1111-4111-8111-111111111111', 'accepted')$$, '42501', null, 'anon denied respond offer RPC');

select * from finish();
rollback;
