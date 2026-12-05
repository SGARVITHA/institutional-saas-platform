-- Institutional Operations & Student Activities seed for the demo tenant
-- SYNTHETIC DATA ONLY. Never run this on the pilot project.
--
-- Prerequisites:
--   Run supabase/seed/seed_demo.sql first so the 'rmkec-demo' tenant exists.
--
-- Safe to run more than once (idempotent).

do $$
declare
  v_tenant_id uuid;

  -- Optional demo user IDs from public.profiles (falls back to synthetic UUIDs)
  v_hod_id      uuid;
  v_faculty_id  uuid;
  v_student1_id uuid;
  v_student2_id uuid;

  -- Departments
  v_dept_cse_id  uuid;
  v_dept_ece_id  uuid;
  v_dept_it_id   uuid;
  v_dept_aids_id uuid;

  -- Programs
  v_prog_cse_id  uuid;
  v_prog_ece_id  uuid;
  v_prog_it_id   uuid;
  v_prog_aids_id uuid;

  -- Batches
  v_batch_cse_a_id  uuid;
  v_batch_cse_b_id  uuid;
  v_batch_aids_a_id uuid;
  v_batch_aids_b_id uuid;

  -- Academic Term
  v_term_id uuid;

  -- Clubs
  v_club_coding_id   uuid;
  v_club_cultural_id uuid;
  v_club_sports_id   uuid;
  v_club_ieee_id     uuid;

  -- Synthetic student IDs (using demo profile IDs for the first two when present)
  v_s1  uuid;
  v_s2  uuid;
  v_s3  uuid := '11111111-b001-4000-8000-000000000003';
  v_s4  uuid := '11111111-b001-4000-8000-000000000004';
  v_s5  uuid := '11111111-b001-4000-8000-000000000005';
  v_s6  uuid := '11111111-b001-4000-8000-000000000006';
  v_s7  uuid := '11111111-b001-4000-8000-000000000007';
  v_s8  uuid := '11111111-b001-4000-8000-000000000008';
  v_s9  uuid := '11111111-b001-4000-8000-000000000009';
  v_s10 uuid := '11111111-b001-4000-8000-000000000010';
begin
  -- Look up RMKEC Demo tenant created by seed_demo.sql
  select id into v_tenant_id
  from public.tenants
  where slug = 'rmkec-demo'
  limit 1;

  if v_tenant_id is null then
    raise notice 'SKIPPED: tenant with slug ''rmkec-demo'' not found. Run supabase/seed/seed_demo.sql first.';
    return;
  end if;

  -- Look up demo user IDs if auth users + profiles have been seeded
  select id into v_hod_id      from public.profiles where tenant_id = v_tenant_id and email = 'hod@demo.rmkec.test'      limit 1;
  select id into v_faculty_id  from public.profiles where tenant_id = v_tenant_id and email = 'faculty@demo.rmkec.test'  limit 1;
  select id into v_student1_id from public.profiles where tenant_id = v_tenant_id and email = 'student@demo.rmkec.test'  limit 1;
  select id into v_student2_id from public.profiles where tenant_id = v_tenant_id and email = 'student2@demo.rmkec.test' limit 1;

  v_s1 := coalesce(v_student1_id, '11111111-b001-4000-8000-000000000001'::uuid);
  v_s2 := coalesce(v_student2_id, '11111111-b001-4000-8000-000000000002'::uuid);

  -- --------------------------------------------------------------------------
  -- 1. Departments (CSE, ECE, IT, AI&DS)
  -- --------------------------------------------------------------------------
  insert into public.departments (tenant_id, name, code, hod_user_id)
  values
    (v_tenant_id, 'Computer Science and Engineering',          'CSE',   coalesce(v_hod_id, '11111111-a001-4000-8000-000000000001'::uuid)),
    (v_tenant_id, 'Electronics and Communication Engineering', 'ECE',   '11111111-a001-4000-8000-000000000002'::uuid),
    (v_tenant_id, 'Information Technology',                    'IT',    '11111111-a001-4000-8000-000000000003'::uuid),
    (v_tenant_id, 'Artificial Intelligence and Data Science',  'AI&DS', '11111111-a001-4000-8000-000000000004'::uuid)
  on conflict (tenant_id, code) do nothing;

  select id into v_dept_cse_id  from public.departments where tenant_id = v_tenant_id and code = 'CSE';
  select id into v_dept_ece_id  from public.departments where tenant_id = v_tenant_id and code = 'ECE';
  select id into v_dept_it_id   from public.departments where tenant_id = v_tenant_id and code = 'IT';
  select id into v_dept_aids_id from public.departments where tenant_id = v_tenant_id and code = 'AI&DS';

  -- --------------------------------------------------------------------------
  -- 2. B.E. Programs (one per department)
  -- --------------------------------------------------------------------------
  insert into public.programs (tenant_id, department_id, name, degree_type, duration_years)
  values
    (v_tenant_id, v_dept_cse_id,  'B.E. Computer Science and Engineering',          'B.E.', 4),
    (v_tenant_id, v_dept_ece_id,  'B.E. Electronics and Communication Engineering', 'B.E.', 4),
    (v_tenant_id, v_dept_it_id,   'B.E. Information Technology',                    'B.E.', 4),
    (v_tenant_id, v_dept_aids_id, 'B.E. Artificial Intelligence and Data Science',  'B.E.', 4)
  on conflict (tenant_id, department_id, name) do nothing;

  select id into v_prog_cse_id  from public.programs where tenant_id = v_tenant_id and department_id = v_dept_cse_id  and name = 'B.E. Computer Science and Engineering';
  select id into v_prog_ece_id  from public.programs where tenant_id = v_tenant_id and department_id = v_dept_ece_id  and name = 'B.E. Electronics and Communication Engineering';
  select id into v_prog_it_id   from public.programs where tenant_id = v_tenant_id and department_id = v_dept_it_id   and name = 'B.E. Information Technology';
  select id into v_prog_aids_id from public.programs where tenant_id = v_tenant_id and department_id = v_dept_aids_id and name = 'B.E. Artificial Intelligence and Data Science';

  -- --------------------------------------------------------------------------
  -- 3. Batches (2024-2028 Semester 6, Section A & B)
  -- --------------------------------------------------------------------------
  insert into public.batches (tenant_id, program_id, name, academic_year, semester, section)
  values
    (v_tenant_id, v_prog_cse_id,  'CSE 2024-2028 Sem 6 - Section A',   '2024-2028', 6, 'A'),
    (v_tenant_id, v_prog_cse_id,  'CSE 2024-2028 Sem 6 - Section B',   '2024-2028', 6, 'B'),
    (v_tenant_id, v_prog_aids_id, 'AI&DS 2024-2028 Sem 6 - Section A', '2024-2028', 6, 'A'),
    (v_tenant_id, v_prog_aids_id, 'AI&DS 2024-2028 Sem 6 - Section B', '2024-2028', 6, 'B')
  on conflict (tenant_id, program_id, academic_year, semester, section) do nothing;

  select id into v_batch_cse_a_id  from public.batches where tenant_id = v_tenant_id and program_id = v_prog_cse_id  and academic_year = '2024-2028' and semester = 6 and section = 'A';
  select id into v_batch_cse_b_id  from public.batches where tenant_id = v_tenant_id and program_id = v_prog_cse_id  and academic_year = '2024-2028' and semester = 6 and section = 'B';
  select id into v_batch_aids_a_id from public.batches where tenant_id = v_tenant_id and program_id = v_prog_aids_id and academic_year = '2024-2028' and semester = 6 and section = 'A';
  select id into v_batch_aids_b_id from public.batches where tenant_id = v_tenant_id and program_id = v_prog_aids_id and academic_year = '2024-2028' and semester = 6 and section = 'B';

  -- --------------------------------------------------------------------------
  -- 4. Courses (6 Semester 6 courses)
  -- --------------------------------------------------------------------------
  insert into public.courses (tenant_id, department_id, code, title, semester, credits)
  values
    (v_tenant_id, v_dept_cse_id,  'CS3601', 'Compiler Design',                    6, 4.0),
    (v_tenant_id, v_dept_cse_id,  'CS3602', 'Distributed Systems',                6, 3.0),
    (v_tenant_id, v_dept_ece_id,  'EC3601', 'VLSI Design',                        6, 4.0),
    (v_tenant_id, v_dept_it_id,   'IT3601', 'Cloud Computing and Virtualization', 6, 3.0),
    (v_tenant_id, v_dept_aids_id, 'AD3601', 'Deep Learning Architectures',        6, 4.0),
    (v_tenant_id, v_dept_aids_id, 'AD3602', 'Big Data Analytics',                 6, 3.0)
  on conflict (tenant_id, code) do nothing;

  -- --------------------------------------------------------------------------
  -- 5. Student Enrollments (10 synthetic students)
  -- --------------------------------------------------------------------------
  insert into public.student_enrollments (tenant_id, student_user_id, batch_id, roll_number, cgpa)
  values
    (v_tenant_id, v_s1,  v_batch_cse_a_id,  '111724104001', 9.42),
    (v_tenant_id, v_s2,  v_batch_cse_a_id,  '111724104002', 8.95),
    (v_tenant_id, v_s3,  v_batch_cse_a_id,  '111724104003', 8.34),
    (v_tenant_id, v_s4,  v_batch_cse_b_id,  '111724104061', 9.18),
    (v_tenant_id, v_s5,  v_batch_cse_b_id,  '111724104062', 8.67),
    (v_tenant_id, v_s6,  v_batch_cse_b_id,  '111724104063', 7.89),
    (v_tenant_id, v_s7,  v_batch_aids_a_id, '111724243001', 9.54),
    (v_tenant_id, v_s8,  v_batch_aids_a_id, '111724243002', 8.81),
    (v_tenant_id, v_s9,  v_batch_aids_b_id, '111724243061', 9.05),
    (v_tenant_id, v_s10, v_batch_aids_b_id, '111724243062', 8.12)
  on conflict (tenant_id, roll_number) do nothing;

  -- --------------------------------------------------------------------------
  -- 6. Active Academic Term + 3 Holidays
  -- --------------------------------------------------------------------------
  insert into public.academic_terms (tenant_id, name, start_date, end_date, is_active)
  values (
    v_tenant_id,
    'Even Semester 2026-27',
    '2026-12-01',
    '2027-04-30',
    not exists (
      select 1 from public.academic_terms where tenant_id = v_tenant_id and is_active = true
    )
  )
  on conflict (tenant_id, name) do nothing;

  select id into v_term_id
  from public.academic_terms
  where tenant_id = v_tenant_id and name = 'Even Semester 2026-27';

  insert into public.holidays (tenant_id, term_id, holiday_date, title)
  values
    (v_tenant_id, v_term_id, '2027-01-14', 'Pongal'),
    (v_tenant_id, v_term_id, '2027-01-26', 'Republic Day'),
    (v_tenant_id, v_term_id, '2027-04-14', 'Tamil New Year')
  on conflict (tenant_id, term_id, holiday_date, title) do nothing;

  -- --------------------------------------------------------------------------
  -- 7. Campus Clubs (4 clubs across all 4 categories)
  -- --------------------------------------------------------------------------
  insert into public.clubs (tenant_id, name, category, description, banner_url, faculty_coordinator_id)
  values
    (
      v_tenant_id,
      'RMKEC Coding & AI Guild',
      'Technical',
      'Peer-led algorithmic coding, open-source sprints, and applied machine learning workshops.',
      'https://cdn.campusops.io/tenants/rmkec/clubs/coding-ai-guild.jpg',
      coalesce(v_faculty_id, '11111111-a002-4000-8000-000000000001'::uuid)
    ),
    (
      v_tenant_id,
      'Sargam Cultural Society',
      'Cultural',
      'Performing arts, classical music, theatre, and annual inter-collegiate cultural showcases.',
      'https://cdn.campusops.io/tenants/rmkec/clubs/sargam.jpg',
      '11111111-a002-4000-8000-000000000002'::uuid
    ),
    (
      v_tenant_id,
      'RMKEC Athletics & Sports Club',
      'Sports',
      'Intramural tournaments, track and field training, and university sports representation.',
      'https://cdn.campusops.io/tenants/rmkec/clubs/athletics.jpg',
      '11111111-a002-4000-8000-000000000003'::uuid
    ),
    (
      v_tenant_id,
      'IEEE RMKEC Student Branch',
      'Professional Societies',
      'Technical paper colloquia, standards seminars, and industry mentorship chapters.',
      'https://cdn.campusops.io/tenants/rmkec/clubs/ieee-sb.jpg',
      '11111111-a002-4000-8000-000000000004'::uuid
    )
  on conflict (tenant_id, name) do nothing;

  select id into v_club_coding_id   from public.clubs where tenant_id = v_tenant_id and name = 'RMKEC Coding & AI Guild';
  select id into v_club_cultural_id from public.clubs where tenant_id = v_tenant_id and name = 'Sargam Cultural Society';
  select id into v_club_sports_id   from public.clubs where tenant_id = v_tenant_id and name = 'RMKEC Athletics & Sports Club';
  select id into v_club_ieee_id     from public.clubs where tenant_id = v_tenant_id and name = 'IEEE RMKEC Student Branch';

  -- --------------------------------------------------------------------------
  -- 8. Club Memberships
  -- --------------------------------------------------------------------------
  insert into public.club_memberships (tenant_id, club_id, student_user_id, role, status)
  values
    -- Club 1: RMKEC Coding & AI Guild
    (v_tenant_id, v_club_coding_id, v_s1,  'president',      'active'),
    (v_tenant_id, v_club_coding_id, v_s7,  'vice_president', 'active'),
    (v_tenant_id, v_club_coding_id, v_s2,  'member',         'active'),
    (v_tenant_id, v_club_coding_id, v_s8,  'member',         'pending'),

    -- Club 2: Sargam Cultural Society
    (v_tenant_id, v_club_cultural_id, v_s4, 'president',      'active'),
    (v_tenant_id, v_club_cultural_id, v_s5, 'vice_president', 'active'),
    (v_tenant_id, v_club_cultural_id, v_s3, 'member',         'active'),

    -- Club 3: RMKEC Athletics & Sports Club
    (v_tenant_id, v_club_sports_id, v_s6,  'president',      'active'),
    (v_tenant_id, v_club_sports_id, v_s10, 'vice_president', 'active'),
    (v_tenant_id, v_club_sports_id, v_s9,  'member',         'active'),

    -- Club 4: IEEE RMKEC Student Branch
    (v_tenant_id, v_club_ieee_id, v_s9, 'president',      'active'),
    (v_tenant_id, v_club_ieee_id, v_s2, 'vice_president', 'active'),
    (v_tenant_id, v_club_ieee_id, v_s1, 'member',         'active')
  on conflict (tenant_id, club_id, student_user_id) do nothing;

  -- --------------------------------------------------------------------------
  -- 9. Verified Student Activity Logs (5 verified logs)
  -- --------------------------------------------------------------------------
  insert into public.student_activity_logs (tenant_id, student_user_id, club_id, title, activity_type, activity_date, verified_by)
  select v.tenant_id, v.student_user_id, v.club_id, v.title, v.activity_type, v.activity_date, v.verified_by
  from (
    values
      (v_tenant_id, v_s1, v_club_coding_id,   'CampusOps Smart Campus 24-Hour Hackathon',         'Hackathon',    date '2026-12-12', coalesce(v_faculty_id, '11111111-a002-4000-8000-000000000001'::uuid)),
      (v_tenant_id, v_s7, v_club_coding_id,   'Hands-on PyTorch & Transformer Fine-Tuning Lab',   'Workshop',     date '2026-12-19', coalesce(v_faculty_id, '11111111-a002-4000-8000-000000000001'::uuid)),
      (v_tenant_id, v_s9, v_club_ieee_id,     'IEEE Seminar on Edge AI and 6G Architectures',     'Seminar',      date '2027-01-09', '11111111-a002-4000-8000-000000000004'::uuid),
      (v_tenant_id, v_s4, v_club_cultural_id, 'Annual Cultural Fest Stage Management Drive',     'Volunteering', date '2027-01-23', '11111111-a002-4000-8000-000000000002'::uuid),
      (v_tenant_id, v_s2, v_club_ieee_id,     'PostgreSQL Row-Level Security Deep Dive Workshop', 'Workshop',     date '2027-02-06', '11111111-a002-4000-8000-000000000004'::uuid)
  ) as v(tenant_id, student_user_id, club_id, title, activity_type, activity_date, verified_by)
  where not exists (
    select 1
    from public.student_activity_logs l
    where l.tenant_id = v.tenant_id
      and l.student_user_id = v.student_user_id
      and l.title = v.title
      and l.activity_date = v.activity_date
  );
end $$;
