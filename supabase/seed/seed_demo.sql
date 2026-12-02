-- Step 3: demo institution for development ("RMKEC Demo")
-- SYNTHETIC DATA ONLY. Never run this on the pilot project.
--
-- Before running:
--   Dashboard > Authentication > Users > Add user > Create new user
--   (tick "Auto Confirm User") for each of these six emails:
--     admin@demo.rmkec.test        hod@demo.rmkec.test
--     faculty@demo.rmkec.test      student@demo.rmkec.test
--     student2@demo.rmkec.test     placement@demo.rmkec.test
--   Use one shared dev password that you keep in your password manager.
--
-- Safe to run more than once.

do $$
declare
  t_id     uuid;
  admin_id uuid;
  u_id     uuid;
  r        record;
begin
  insert into public.tenants (name, slug, allowed_email_domains)
  values ('RMKEC Demo', 'rmkec-demo', '{demo.rmkec.test}')
  on conflict (slug) do update set name = excluded.name
  returning id into t_id;

  for r in
    select * from (values
      ('admin@demo.rmkec.test',     'Demo Admin',     'institution_admin'),
      ('hod@demo.rmkec.test',       'Demo HOD',       'hod'),
      ('faculty@demo.rmkec.test',   'Demo Faculty',   'faculty'),
      ('student@demo.rmkec.test',   'Demo Student',   'student'),
      ('student2@demo.rmkec.test',  'Demo Student Two', 'student'),
      ('placement@demo.rmkec.test', 'Demo Placement Officer', 'placement_officer')
    ) as v(email, full_name, role)
  loop
    select id into u_id from auth.users where email = r.email;

    if u_id is null then
      raise notice 'SKIPPED: create % in Authentication > Users first', r.email;
      continue;
    end if;

    if r.role = 'institution_admin' then
      admin_id := u_id;
    end if;

    insert into public.profiles (id, tenant_id, full_name, email)
    values (u_id, t_id, r.full_name, r.email)
    on conflict (id) do update set full_name = excluded.full_name;

    insert into public.memberships (tenant_id, user_id, role)
    values (t_id, u_id, r.role)
    on conflict (user_id) do update set role = excluded.role, status = 'active';
  end loop;

  -- Two pending invites for testing the claim flow (step 5 and 7).
  -- Dev-only tokens, visible here on purpose. Never reuse this pattern for real invites.
  insert into public.invites (tenant_id, email, role, token_hash, payload, created_by)
  values
    (t_id, 'newstudent@demo.rmkec.test', 'student',
     encode(extensions.digest('demo-token-student-1', 'sha256'), 'hex'),
     '{"fullName":"New Demo Student"}', admin_id),
    (t_id, 'newfaculty@demo.rmkec.test', 'faculty',
     encode(extensions.digest('demo-token-faculty-1', 'sha256'), 'hex'),
     '{"fullName":"New Demo Faculty"}', admin_id)
  on conflict (token_hash) do nothing;
end $$;

-- Make YOURSELF a platform admin (replace the email with the account you log in with):
-- insert into public.platform_admins (user_id)
-- select id from auth.users where email = 'YOUR_EMAIL_HERE'
-- on conflict do nothing;
