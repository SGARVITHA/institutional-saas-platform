-- Profile privacy and the public.people view (pgTAP)
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

-- Fixtures (synthetic)
insert into public.tenants (id, name, slug, allowed_email_domains) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Tenant A', 'tenant-a', '{a.test}'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Tenant B', 'tenant-b', '{b.test}');

insert into auth.users (id, email, email_confirmed_at) values
  ('a1111111-1111-1111-1111-111111111111', 'admin@a.test',    now()),
  ('a3333333-3333-3333-3333-333333333333', 'faculty@a.test',  now()),
  ('a4444444-4444-4444-4444-444444444444', 'student1@a.test', now()),
  ('a5555555-5555-5555-5555-555555555555', 'student2@a.test', now()),
  ('b2222222-2222-2222-2222-222222222222', 'student@b.test',  now()),
  ('e1111111-1111-1111-1111-111111111111', 'nobody@x.test',   now());

insert into public.profiles (id, tenant_id, full_name, email) values
  ('a1111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Admin A',    'admin@a.test'),
  ('a3333333-3333-3333-3333-333333333333', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Faculty A',  'faculty@a.test'),
  ('a4444444-4444-4444-4444-444444444444', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Student A1', 'student1@a.test'),
  ('a5555555-5555-5555-5555-555555555555', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Student A2', 'student2@a.test'),
  ('b2222222-2222-2222-2222-222222222222', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Student B',  'student@b.test');

insert into public.memberships (tenant_id, user_id, role, email, full_name, status) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1111111-1111-1111-1111-111111111111', 'institution_admin', 'admin@a.test',    'Admin A',    'active'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a3333333-3333-3333-3333-333333333333', 'faculty',           'faculty@a.test',  'Faculty A',  'active'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a4444444-4444-4444-4444-444444444444', 'student',           'student1@a.test', 'Student A1', 'active'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a5555555-5555-5555-5555-555555555555', 'student',           'student2@a.test', 'Student A2', 'suspended'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b2222222-2222-2222-2222-222222222222', 'student',           'student@b.test',  'Student B',  'active');

-- ---------------------------------------------------------------
-- Student A1
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"a4444444-4444-4444-4444-444444444444","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"student"}', true);
set local role authenticated;

select is((select count(*)::int from public.people), 3,
  'student sees the 3 active people of their institution (suspended hidden)');
select is((select count(*)::int from public.people where tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0,
  'student sees nobody from another institution');
select is((select count(*)::int from information_schema.columns
            where table_schema = 'public' and table_name = 'people' and column_name = 'email'), 0,
  'people view has no email column');
select is((select count(*)::int from public.profiles), 1,
  'student can read only their own profile row');
select is((select count(*)::int from public.memberships), 1,
  'student can read only their own membership');

update public.profiles set full_name = 'Student A1 Renamed'
 where id = 'a4444444-4444-4444-4444-444444444444';

reset role;
select is((select full_name from public.profiles where id = 'a4444444-4444-4444-4444-444444444444'),
  'Student A1 Renamed', 'student can still edit their own name');

-- ---------------------------------------------------------------
-- Faculty A (staff role)
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"a3333333-3333-3333-3333-333333333333","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"faculty"}', true);
set local role authenticated;

select is((select count(*)::int from public.profiles), 4,
  'faculty can read every profile (including emails) in their institution');
select is((select count(*)::int from public.profiles where tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0,
  'faculty cannot read profiles of another institution');

-- Soft-deleted people disappear from the directory
reset role;
update public.profiles set deleted_at = now() where id = 'a4444444-4444-4444-4444-444444444444';
select set_config('request.jwt.claims',
  '{"sub":"a3333333-3333-3333-3333-333333333333","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"faculty"}', true);
set local role authenticated;
select is((select count(*)::int from public.people), 2,
  'soft-deleted people are hidden from the directory');

-- ---------------------------------------------------------------
-- Student B (other institution)
-- ---------------------------------------------------------------
reset role;
select set_config('request.jwt.claims',
  '{"sub":"b2222222-2222-2222-2222-222222222222","role":"authenticated","tenant_id":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","user_role":"student"}', true);
set local role authenticated;
select is((select count(*)::int from public.people), 1,
  'student B sees only people of institution B');

-- ---------------------------------------------------------------
-- User with no institution claim, and anonymous
-- ---------------------------------------------------------------
reset role;
select set_config('request.jwt.claims',
  '{"sub":"e1111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.people), 0,
  'a user with no institution sees nobody');
select is((select count(*)::int from public.profiles), 0,
  'a user with no institution reads no profiles');

reset role;
set local role anon;
select throws_ok($$select count(*) from public.people$$, '42501', null,
  'anonymous users cannot read the directory');

select * from finish();
rollback;
