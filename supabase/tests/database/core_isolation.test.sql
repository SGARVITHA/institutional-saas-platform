-- Platform core: tenant isolation, role and invite tests (pgTAP)
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

-- ---------------------------------------------------------------
-- Fixtures (synthetic data only), created as the database owner
-- ---------------------------------------------------------------
insert into public.tenants (id, name, slug, allowed_email_domains) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Tenant A', 'tenant-a', '{a.test}'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Tenant B', 'tenant-b', '{b.test}');

insert into auth.users (id, email, email_confirmed_at) values
  ('a1111111-1111-1111-1111-111111111111', 'admin@a.test',      now()),
  ('a2222222-2222-2222-2222-222222222222', 'student@a.test',    now()),
  ('b1111111-1111-1111-1111-111111111111', 'admin@b.test',      now()),
  ('b2222222-2222-2222-2222-222222222222', 'student@b.test',    now()),
  ('c1111111-1111-1111-1111-111111111111', 'newhire@a.test',    now()),
  ('d1111111-1111-1111-1111-111111111111', 'platform@ours.test', now()),
  ('e1111111-1111-1111-1111-111111111111', 'other@a.test',      now()),
  ('f1111111-1111-1111-1111-111111111111', 'person@gmail.test', now()),
  ('91111111-1111-1111-1111-111111111111', 'unverified@a.test', null);

insert into public.platform_admins (user_id) values
  ('d1111111-1111-1111-1111-111111111111');

insert into public.profiles (id, tenant_id, full_name, email) values
  ('a1111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Admin A',   'admin@a.test'),
  ('a2222222-2222-2222-2222-222222222222', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Student A', 'student@a.test'),
  ('b1111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Admin B',   'admin@b.test'),
  ('b2222222-2222-2222-2222-222222222222', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Student B', 'student@b.test');

insert into public.memberships (tenant_id, user_id, role, email, full_name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a1111111-1111-1111-1111-111111111111', 'institution_admin', 'admin@a.test',   'Admin A'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a2222222-2222-2222-2222-222222222222', 'student',           'student@a.test', 'Student A'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b1111111-1111-1111-1111-111111111111', 'institution_admin', 'admin@b.test',   'Admin B'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b2222222-2222-2222-2222-222222222222', 'student',           'student@b.test', 'Student B');

-- Invites: the token is the text after "token-", stored as sha256 hex
insert into public.invites (tenant_id, email, role, token_hash) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'newhire@a.test',    'faculty', encode(extensions.digest('token-a-1', 'sha256'), 'hex')),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'second@a.test',     'student', encode(extensions.digest('token-a-2', 'sha256'), 'hex')),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'person@gmail.test', 'student', encode(extensions.digest('token-a-3', 'sha256'), 'hex')),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'unverified@a.test', 'student', encode(extensions.digest('token-a-4', 'sha256'), 'hex')),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'x@b.test',          'student', encode(extensions.digest('token-b-1', 'sha256'), 'hex'));

insert into public.access_requests (institution_name, contact_name, contact_email)
values ('Some College', 'Someone', 'someone@example.test');

-- ---------------------------------------------------------------
-- A student (tenant A)
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"a2222222-2222-2222-2222-222222222222","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"student"}', true);
set local role authenticated;

select is((select count(*)::int from public.tenants), 1,
  'student sees only their own tenant');
select is((select count(*)::int from public.profiles where tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0,
  'student sees zero profiles from tenant B');
select is((select count(*)::int from public.profiles), 1,
  'student sees only their own profile');
select is((select count(*)::int from public.invites), 0,
  'student cannot see invites');
select is((select count(*)::int from public.audit_log), 0,
  'student cannot see the audit log');
select throws_ok(
  $$select count(*) from public.access_requests$$,
  '42501', null, 'student has no access to access requests');
select throws_ok(
  $$insert into public.profiles (id, tenant_id, full_name, email)
    values ('99999999-9999-9999-9999-999999999999', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'x', 'x@b.test')$$,
  '42501', null, 'student cannot insert a profile into tenant B');
select throws_ok(
  $$update public.profiles set tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
    where id = 'a2222222-2222-2222-2222-222222222222'$$,
  '42501', null, 'student cannot move their own profile to tenant B');

-- Attempted privilege escalation: affects zero rows
update public.memberships set role = 'institution_admin'
 where user_id = 'a2222222-2222-2222-2222-222222222222';

reset role;
select is((select role from public.memberships where user_id = 'a2222222-2222-2222-2222-222222222222'),
  'student', 'student cannot promote themselves');

-- ---------------------------------------------------------------
-- A admin (tenant A)
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"a1111111-1111-1111-1111-111111111111","role":"authenticated","tenant_id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","user_role":"institution_admin"}', true);
set local role authenticated;

select is((select count(*)::int from public.invites), 4,
  'admin A sees only the four invites of tenant A');
select throws_ok(
  $$insert into public.invites (tenant_id, email, role, token_hash, created_by)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'y@b.test', 'student', 'hash-y',
            'a1111111-1111-1111-1111-111111111111')$$,
  '42501', null, 'admin A cannot create an invite in tenant B');
select is((select count(*)::int from public.memberships where tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0,
  'admin A sees zero memberships from tenant B');
select is((select count(*)::int from public.audit_log where tenant_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0,
  'admin A sees zero audit entries from tenant B');
select ok((select count(*) from public.audit_log) > 0,
  'admin A sees audit entries of tenant A');

update public.memberships set status = 'suspended'
 where user_id = 'a2222222-2222-2222-2222-222222222222';
update public.memberships set status = 'suspended'
 where user_id = 'b2222222-2222-2222-2222-222222222222';

reset role;
select is((select status from public.memberships where user_id = 'a2222222-2222-2222-2222-222222222222'),
  'suspended', 'admin A can suspend a member of tenant A');
select is((select status from public.memberships where user_id = 'b2222222-2222-2222-2222-222222222222'),
  'active', 'admin A cannot suspend a member of tenant B');

-- ---------------------------------------------------------------
-- Access token hook (runs as the database owner here)
-- ---------------------------------------------------------------
select is(
  (public.custom_access_token_hook(jsonb_build_object('user_id', 'a1111111-1111-1111-1111-111111111111', 'claims', '{}'::jsonb))
     -> 'claims' ->> 'tenant_id')::uuid,
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid,
  'hook adds tenant_id for a member');
select is(
  public.custom_access_token_hook(jsonb_build_object('user_id', 'a1111111-1111-1111-1111-111111111111', 'claims', '{}'::jsonb))
     -> 'claims' ->> 'user_role',
  'institution_admin', 'hook adds user_role for a member');
select is(
  public.custom_access_token_hook(jsonb_build_object('user_id', 'a2222222-2222-2222-2222-222222222222', 'claims', '{}'::jsonb))
     -> 'claims' ->> 'tenant_id',
  null::text, 'hook adds no tenant_id for a suspended member');
select is(
  public.custom_access_token_hook(jsonb_build_object('user_id', 'd1111111-1111-1111-1111-111111111111', 'claims', '{}'::jsonb))
     -> 'claims' ->> 'user_role',
  'platform_admin', 'hook marks platform admins');
select is(
  public.custom_access_token_hook(jsonb_build_object('user_id', 'd1111111-1111-1111-1111-111111111111', 'claims', '{}'::jsonb))
     -> 'claims' ->> 'tenant_id',
  null::text, 'platform admins get no tenant_id');
select is(
  public.custom_access_token_hook(jsonb_build_object('user_id', 'e1111111-1111-1111-1111-111111111111', 'claims', '{}'::jsonb))
     -> 'claims' ->> 'tenant_id',
  null::text, 'a user with no membership gets no tenant_id');

-- ---------------------------------------------------------------
-- claim_invite
-- ---------------------------------------------------------------
select set_config('request.jwt.claims',
  '{"sub":"c1111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$select * from public.claim_invite('wrong-token', 'New Hire')$$,
  'P0001', 'INVITE_INVALID', 'an unknown token is rejected');
select lives_ok(
  $$select * from public.claim_invite('token-a-1', 'New Hire')$$,
  'a valid token is accepted');

reset role;
select is((select role from public.memberships where user_id = 'c1111111-1111-1111-1111-111111111111'),
  'faculty', 'claiming creates the membership with the invited role');

select set_config('request.jwt.claims',
  '{"sub":"c1111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$select * from public.claim_invite('token-a-1', 'New Hire')$$,
  'P0001', 'INVITE_INVALID', 'a claimed token cannot be reused');

reset role;
select set_config('request.jwt.claims',
  '{"sub":"e1111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$select * from public.claim_invite('token-a-2', 'Other')$$,
  'P0001', 'INVITE_EMAIL_MISMATCH', 'an invite cannot be claimed by a different email');

reset role;
select set_config('request.jwt.claims',
  '{"sub":"f1111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$select * from public.claim_invite('token-a-3', 'Person')$$,
  'P0001', 'EMAIL_DOMAIN_NOT_ALLOWED', 'an email outside the allowed domains is rejected');

reset role;
select set_config('request.jwt.claims',
  '{"sub":"91111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$select * from public.claim_invite('token-a-4', 'Unverified')$$,
  'P0001', 'EMAIL_NOT_VERIFIED', 'an unverified email is rejected');

reset role;
select is((select count(*)::int from public.audit_log
            where action = 'invites.update'
              and tenant_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  1, 'claiming an invite is audited');

select * from finish();
rollback;
