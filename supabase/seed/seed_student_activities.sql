-- Student activities demo data for "RMKEC Demo"
-- SYNTHETIC DATA ONLY. Never run this on the pilot project.
--
-- Run AFTER seed_demo.sql, once the demo faculty and student accounts exist:
--   faculty@demo.rmkec.test   student@demo.rmkec.test   student2@demo.rmkec.test
--
-- Safe to run more than once (it removes and recreates its own rows).

do $$
declare
  t_id     uuid;
  admin_id uuid;
  fac_id   uuid;
  stu1_id  uuid;
  stu2_id  uuid;

  c_coding uuid := gen_random_uuid();
  c_music  uuid := gen_random_uuid();
  c_robo   uuid := gen_random_uuid();
  c_nss    uuid := gen_random_uuid();

  a_hack   uuid := gen_random_uuid();
  a_blood  uuid := gen_random_uuid();

  aa_hack_1 uuid := gen_random_uuid();
  aa_hack_2 uuid := gen_random_uuid();
  aa_blood_1 uuid := gen_random_uuid();
  log_hack_1 uuid := gen_random_uuid();
begin
  select id into t_id from public.tenants where slug = 'rmkec-demo';
  if t_id is null then
    raise notice 'SKIPPED: run seed_demo.sql first (tenant rmkec-demo missing)';
    return;
  end if;

  select m.user_id into admin_id from public.memberships m
   where m.tenant_id = t_id and m.role = 'institution_admin' and m.user_id is not null limit 1;
  select u.id into fac_id from auth.users u
    join public.memberships m on m.user_id = u.id and m.tenant_id = t_id and m.role = 'faculty'
   where u.email = 'faculty@demo.rmkec.test';
  select u.id into stu1_id from auth.users u
    join public.memberships m on m.user_id = u.id and m.tenant_id = t_id and m.role = 'student'
   where u.email = 'student@demo.rmkec.test';
  select u.id into stu2_id from auth.users u
    join public.memberships m on m.user_id = u.id and m.tenant_id = t_id and m.role = 'student'
   where u.email = 'student2@demo.rmkec.test';

  if fac_id is null or stu1_id is null or stu2_id is null then
    raise notice 'SKIPPED: demo faculty or student memberships missing (create student@demo.rmkec.test and student2@demo.rmkec.test)';
    return;
  end if;

  -- Clean up existing tenant rows in FK-safe order
  update public.student_activity_log set assignee_id = null where tenant_id = t_id;
  update public.activity_assignees set log_entry_id = null where tenant_id = t_id;
  delete from public.activity_assignees where tenant_id = t_id;
  delete from public.assigned_activities where tenant_id = t_id;
  delete from public.student_activity_log where tenant_id = t_id;
  delete from public.club_activities where tenant_id = t_id;
  delete from public.club_memberships where tenant_id = t_id;
  delete from public.clubs where tenant_id = t_id;

  -- 4 clubs
  insert into public.clubs
    (id, tenant_id, name, category, description, coordinator_id, join_policy, max_members, status, created_by)
  values
    (c_coding, t_id, 'Coding Club', 'technical',
     'Weekly competitive programming, algorithms and campus hackathons.',
     fac_id, 'approval', 120, 'active', coalesce(admin_id, fac_id)),
    (c_music, t_id, 'Music Club', 'cultural',
     'Choir, instrumental ensembles and cultural fest performances.',
     null, 'open', 80, 'active', coalesce(admin_id, fac_id)),
    (c_robo, t_id, 'Robotics Club', 'technical',
     'Autonomous bots, embedded systems and national robotics challenges.',
     fac_id, 'approval', 60, 'active', coalesce(admin_id, fac_id)),
    (c_nss, t_id, 'NSS', 'social_service',
     'Community outreach, blood donation camps and rural literacy drives.',
     null, 'open', 200, 'active', coalesce(admin_id, fac_id));

  -- Memberships (mix of active, lead and pending)
  insert into public.club_memberships
    (tenant_id, club_id, student_id, member_role, status, decided_at, decided_by)
  values
    (t_id, c_coding, stu1_id, 'lead',   'active',  now() - interval '30 days', fac_id),
    (t_id, c_coding, stu2_id, 'member', 'active',  now() - interval '25 days', fac_id),
    (t_id, c_music,  stu1_id, 'member', 'active',  now() - interval '20 days', null),
    (t_id, c_robo,   stu1_id, 'member', 'pending', null, null),
    (t_id, c_nss,    stu1_id, 'member', 'active',  now() - interval '15 days', null);

  -- 5 club activities
  insert into public.club_activities
    (tenant_id, club_id, title, activity_type, activity_date, description, created_by)
  values
    (t_id, c_coding, 'Dynamic Programming Workshop', 'workshop', current_date - 14,
     'Hands-on session covering memoization and state transitions.', fac_id),
    (t_id, c_coding, 'Mock ICPC Contest', 'competition', current_date - 7,
     'Three-hour team coding contest in the main computer lab.', fac_id),
    (t_id, c_music, 'Acoustic Evening Auditions', 'event', current_date - 5,
     'Auditions for semester cultural showcase.', coalesce(admin_id, fac_id)),
    (t_id, c_robo, 'Line Follower Calibration', 'meeting', current_date - 3,
     'PID sensor tuning ahead of inter-college meet.', fac_id),
    (t_id, c_nss, 'Campus Cleanliness Drive', 'outreach', current_date + 4,
     'Morning volunteering around academic blocks.', coalesce(admin_id, fac_id));

  -- Assigned activities (created before log entries so we can link completed log entry)
  insert into public.assigned_activities
    (id, tenant_id, title, activity_type, description, activity_date, due_date, max_hours, club_id, assigned_by, status)
  values
    (a_hack, t_id, 'Hackathon internal round', 'competition',
     'Submit your team problem statement and prototype repository link.',
     current_date - 4, current_date + 3, 6.0, c_coding, fac_id, 'open'),
    (a_blood, t_id, 'Blood donation camp', 'volunteering',
     'Assist registration and refreshment desks at the campus auditorium.',
     current_date + 5, current_date + 7, 4.0, c_nss, coalesce(admin_id, fac_id), 'open');

  insert into public.activity_assignees
    (id, tenant_id, activity_id, student_id, status, student_note, achievement, hours, submitted_at, reviewed_by, reviewed_at, reviewer_note)
  values
    (aa_hack_1, t_id, a_hack, stu1_id, 'completed',
     'Built campus bus tracker prototype with team.', 'Finalist', 6.0,
     now() - interval '2 days', fac_id, now() - interval '1 day', 'Great demo'),
    (aa_hack_2, t_id, a_hack, stu2_id, 'submitted',
     'Submitted smart library seat counter demo.', 'Top 10', 5.0,
     now() - interval '1 day', null, null, null),
    (aa_blood_1, t_id, a_blood, stu1_id, 'assigned',
     null, null, null, null, null, null, null);

  -- 5 activity log entries (verified self, verified assigned, pending, rejected)
  insert into public.student_activity_log
    (id, tenant_id, student_id, club_id, title, category, activity_date, role_or_position,
     achievement, hours, description, status, verified_by, verified_at, verifier_note, source, assignee_id)
  values
    (log_hack_1, t_id, stu1_id, c_coding, 'Hackathon internal round', 'club', current_date - 4,
     null, 'Finalist', 6.0, 'Built campus bus tracker prototype with team.',
     'verified', fac_id, now() - interval '1 day', 'Great demo', 'assigned', aa_hack_1),
    (gen_random_uuid(), t_id, stu1_id, c_coding, 'Mock ICPC Contest', 'club', current_date - 7,
     'Team Lead', '3rd Place', 3.0, 'Solved 5 out of 8 problems.',
     'verified', fac_id, now() - interval '6 days', 'Verified from scoreboard', 'self', null),
    (gen_random_uuid(), t_id, stu1_id, c_music, 'Inter-college Cultural Fest', 'cultural', current_date - 10,
     'Vocalist', 'Special Mention', 4.5, 'Performed in classical fusion group.',
     'pending', null, null, null, 'self', null),
    (gen_random_uuid(), t_id, stu2_id, c_coding, 'Open Source Sprint', 'technical', current_date - 12,
     'Contributor', '2 merged PRs', 5.0, 'Fixed accessibility bugs in campus repo.',
     'pending', null, null, null, 'self', null),
    (gen_random_uuid(), t_id, stu2_id, null, 'External Seminar', 'workshop', current_date - 18,
     'Attendee', null, 2.0, 'Attended cloud workshop.',
     'rejected', coalesce(admin_id, fac_id), now() - interval '15 days', 'Please attach participation details.', 'self', null);

  update public.activity_assignees
     set log_entry_id = log_hack_1
   where id = aa_hack_1;
end $$;
