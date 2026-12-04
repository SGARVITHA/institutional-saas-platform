-- Faculty workflow demo data for "RMKEC Demo"
-- SYNTHETIC DATA ONLY. Never run this on the pilot project.
--
-- Run AFTER seed_demo.sql, once the demo HOD and faculty accounts exist:
--   hod@demo.rmkec.test   faculty@demo.rmkec.test
--
-- Safe to run more than once (it removes and recreates its own rows).

do $$
declare
  t_id     uuid;
  admin_id uuid;
  hod_id   uuid;
  fac_id   uuid;
begin
  select id into t_id from public.tenants where slug = 'rmkec-demo';
  if t_id is null then
    raise notice 'SKIPPED: run seed_demo.sql first (tenant rmkec-demo missing)';
    return;
  end if;

  select m.user_id into admin_id from public.memberships m
   where m.tenant_id = t_id and m.role = 'institution_admin' and m.user_id is not null limit 1;
  select u.id into hod_id from auth.users u
    join public.memberships m on m.user_id = u.id and m.tenant_id = t_id and m.role = 'hod'
   where u.email = 'hod@demo.rmkec.test';
  select u.id into fac_id from auth.users u
    join public.memberships m on m.user_id = u.id and m.tenant_id = t_id and m.role = 'faculty'
   where u.email = 'faculty@demo.rmkec.test';

  if hod_id is null or fac_id is null then
    raise notice 'SKIPPED: demo HOD or faculty membership missing';
    return;
  end if;

  delete from public.course_assignments where tenant_id = t_id;
  delete from public.faculty_leave_requests where tenant_id = t_id;

  insert into public.course_assignments
    (tenant_id, faculty_id, course_code, course_title, section, academic_term,
     semester, weekly_hours, created_by)
  values
    (t_id, fac_id, 'CS301', 'Data Structures',     'A', '2026-27 Odd', 5, 4, hod_id),
    (t_id, fac_id, 'CS309', 'Algorithms Lab',      'B', '2026-27 Odd', 5, 3, hod_id),
    (t_id, fac_id, 'CS402', 'Distributed Systems', 'A', '2026-27 Odd', 7, 3, hod_id),
    (t_id, hod_id, 'CS501', 'Research Methodology','A', '2026-27 Odd', 7, 2, coalesce(admin_id, hod_id));

  insert into public.faculty_leave_requests
    (tenant_id, faculty_id, leave_type, start_date, end_date, reason, status,
     reviewer_id, reviewer_note, reviewed_at, created_by)
  values
    (t_id, fac_id, 'on_duty', current_date + 7,  current_date + 8,
     'Academic conference (synthetic)', 'pending', null, null, null, fac_id),
    (t_id, fac_id, 'medical', current_date - 20, current_date - 19,
     'Medical leave (synthetic)', 'approved', hod_id, 'Approved', now() - interval '21 days', fac_id),
    (t_id, fac_id, 'casual',  current_date - 45, current_date - 45,
     'Personal work (synthetic)', 'rejected', hod_id, 'Lab exams that day, please reschedule',
     now() - interval '47 days', fac_id),
    (t_id, hod_id, 'on_duty', current_date + 14, current_date + 14,
     'University board meeting (synthetic)', 'pending', null, null, null, hod_id);
end $$;
