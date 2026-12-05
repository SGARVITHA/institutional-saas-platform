-- Attendance and Events modules.
-- Reads go through row-level security; all writes go through the functions below.
-- Classes and who teaches them come from public.course_assignments (faculty-workflow).
-- This module adds the list of students in each course assignment.

alter table public.course_assignments add constraint course_assignments_id_tenant_key unique (id, tenant_id);

create table public.course_students (
  tenant_id  uuid not null,
  course_id  uuid not null,
  student_id uuid not null references auth.users (id),
  primary key (course_id, student_id),
  foreign key (course_id, tenant_id) references public.course_assignments (id, tenant_id)
);
create table public.attendance_sessions (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null,
  course_id    uuid not null,
  session_date date not null,
  period       int not null check (period between 1 and 12),
  submitted_by uuid not null references auth.users (id),
  created_at   timestamptz not null default now(),
  unique (course_id, session_date, period),
  unique (id, tenant_id),
  foreign key (course_id, tenant_id) references public.course_assignments (id, tenant_id)
);
create table public.attendance_records (
  tenant_id  uuid not null,
  session_id uuid not null,
  student_id uuid not null references auth.users (id),
  status     text not null check (status in ('P', 'A', 'OD')),
  primary key (session_id, student_id),
  foreign key (session_id, tenant_id) references public.attendance_sessions (id, tenant_id)
);
create table public.events (
  id                     uuid primary key default gen_random_uuid(),
  tenant_id              uuid not null references public.tenants (id),
  title                  text not null check (length(title) between 1 and 150),
  description            text not null default '' check (length(description) <= 5000),
  venue                  text not null default '' check (length(venue) <= 200),
  starts_at              timestamptz not null,
  ends_at                timestamptz not null check (ends_at >= starts_at),
  registration_closes_at timestamptz not null,
  capacity               int check (capacity > 0),
  status                 text not null default 'draft' check (status in ('draft', 'published')),
  created_by             uuid not null references auth.users (id),
  created_at             timestamptz not null default now(),
  unique (id, tenant_id),
  check (registration_closes_at <= starts_at)
);
create table public.event_registrations (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null,
  event_id      uuid not null,
  student_id    uuid not null references auth.users (id),
  checked_in_at timestamptz,
  checked_in_by uuid references auth.users (id),
  created_at    timestamptz not null default now(),
  unique (event_id, student_id),
  foreign key (event_id, tenant_id) references public.events (id, tenant_id)
);
create index course_students_student_idx on public.course_students (student_id);
create index attendance_records_student_idx on public.attendance_records (student_id);
create index events_tenant_idx on public.events (tenant_id, status, starts_at);

alter table public.course_students enable row level security;
alter table public.attendance_sessions enable row level security;
alter table public.attendance_records enable row level security;
alter table public.events enable row level security;
alter table public.event_registrations enable row level security;

-- Helpers (security definer avoids recursive policies)
-- Membership, not public.people: people added by CSV or "Add person" have no profile row.
create or replace function app.is_active_member(p_user uuid, p_roles text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships where user_id = p_user and tenant_id = app.tenant_id()
    and role = any (p_roles) and status = 'active' and deleted_at is null)
$$;
grant execute on function app.is_active_member(uuid, text[]) to authenticated;
create or replace function app.teaches(p_course uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.user_role() in ('faculty', 'hod') and exists (
    select 1 from public.course_assignments
    where id = p_course and tenant_id = app.tenant_id() and faculty_id = auth.uid() and deleted_at is null)
$$;
create or replace function app.enrolled(p_course uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.course_students
    where course_id = p_course and tenant_id = app.tenant_id() and student_id = auth.uid())
$$;
create or replace function app.manages_event(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.events where id = p_event and tenant_id = app.tenant_id()
    and (app.is_institution_admin() or (app.user_role() in ('faculty', 'hod') and created_by = auth.uid())))
$$;
grant execute on function app.teaches(uuid), app.enrolled(uuid), app.manages_event(uuid) to authenticated;

create policy course_students_select on public.course_students for select to authenticated
  using (tenant_id = app.tenant_id() and (app.user_role() in ('institution_admin', 'hod') or app.teaches(course_id) or student_id = auth.uid()));
create policy course_students_insert_manager on public.course_students for insert to authenticated
  with check (tenant_id = app.tenant_id() and app.user_role() in ('institution_admin', 'hod')
    and app.is_active_member(student_id, array['student'])
    and exists (select 1 from public.course_assignments c where c.id = course_id and c.deleted_at is null));
create policy sessions_select on public.attendance_sessions for select to authenticated
  using (tenant_id = app.tenant_id() and (app.is_institution_admin() or app.teaches(course_id) or app.enrolled(course_id)));
create policy records_select on public.attendance_records for select to authenticated
  using (tenant_id = app.tenant_id() and (student_id = auth.uid() or app.is_institution_admin()
    or exists (select 1 from public.attendance_sessions s where s.id = session_id and app.teaches(s.course_id))));

create policy events_select on public.events for select to authenticated
  using (tenant_id = app.tenant_id() and (status = 'published' or app.is_institution_admin() or created_by = auth.uid()));
create policy events_insert on public.events for insert to authenticated
  with check (tenant_id = app.tenant_id() and created_by = auth.uid() and status = 'draft'
    and app.user_role() in ('faculty', 'hod', 'institution_admin'));
create policy events_publish on public.events for update to authenticated
  using (tenant_id = app.tenant_id() and app.manages_event(id))
  with check (tenant_id = app.tenant_id());
create policy registrations_select on public.event_registrations for select to authenticated
  using (tenant_id = app.tenant_id() and (student_id = auth.uid() or app.manages_event(event_id)));

revoke all on public.course_students, public.attendance_sessions, public.attendance_records,
  public.events, public.event_registrations from anon, authenticated;
grant select on public.course_students, public.attendance_sessions, public.attendance_records,
  public.events, public.event_registrations to authenticated;
grant insert on public.course_students, public.events to authenticated;
grant update (status) on public.events to authenticated;

-- Submit a whole session atomically. Every enrolled student needs exactly one status.
create or replace function public.submit_attendance(p_course uuid, p_date date, p_period int, p_records jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_session uuid; v_enrolled int; v_given int; v_matched int;
begin
  if not coalesce(app.teaches(p_course), false) then
    raise exception 'You are not assigned to this course.' using errcode = '42501';
  end if;
  if p_date > (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'Attendance date cannot be in the future.';
  end if;
  select count(*) into v_enrolled from public.course_students
    where course_id = p_course and app.is_active_member(student_id, array['student']);
  select count(*), count(distinct cs.student_id) into v_given, v_matched
    from jsonb_to_recordset(p_records) as r("studentId" uuid, status text)
    left join public.course_students cs on cs.course_id = p_course and cs.student_id = r."studentId"
      and app.is_active_member(cs.student_id, array['student']);
  if v_enrolled = 0 or v_given <> v_enrolled or v_matched <> v_enrolled then
    raise exception 'Mark every enrolled student exactly once.';
  end if;
  insert into public.attendance_sessions (tenant_id, course_id, session_date, period, submitted_by)
    values (app.tenant_id(), p_course, p_date, p_period, auth.uid()) returning id into v_session;
  insert into public.attendance_records (tenant_id, session_id, student_id, status)
    select app.tenant_id(), v_session, r."studentId", r.status
    from jsonb_to_recordset(p_records) as r("studentId" uuid, status text);
  perform public.write_audit('attendance.submit', 'attendance_session', v_session::text);
  return v_session;
end $$;

-- Per-course percentage for the logged-in student. OD counts as attended. Shortage is below 75%.
create or replace function public.my_attendance()
returns table (course_id uuid, class_name text, subject_name text, present int, absent int, on_duty int,
               total int, percentage numeric, min_percentage numeric, shortage boolean)
language sql stable security definer set search_path = '' as $$
  with t as (
    select c.id, c.section, c.course_title,
      count(r.status) filter (where r.status = 'P')::int p,
      count(r.status) filter (where r.status = 'A')::int a,
      count(r.status) filter (where r.status = 'OD')::int od,
      count(r.status)::int n
    from public.course_students cs
    join public.course_assignments c on c.id = cs.course_id and c.deleted_at is null
    left join public.attendance_sessions s on s.course_id = c.id
    left join public.attendance_records r on r.session_id = s.id and r.student_id = cs.student_id
    where cs.student_id = auth.uid() and cs.tenant_id = app.tenant_id() and app.user_role() = 'student'
    group by c.id)
  select id, section, course_title, p, a, od, n, round((p + od) * 100.0 / nullif(n, 0), 2),
         75::numeric, coalesce((p + od) * 100.0 / nullif(n, 0) < 75, false)
  from t order by course_title
$$;

-- Register: the row lock on the event makes capacity safe under concurrency.
create or replace function public.register_for_event(p_event uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare e public.events; v_id uuid;
begin
  if app.user_role() is distinct from 'student' then
    raise exception 'Only students can register.' using errcode = '42501';
  end if;
  select * into e from public.events where id = p_event and tenant_id = app.tenant_id() and status = 'published' for update;
  if not found then raise exception 'Event not found.' using errcode = 'P0002'; end if;
  if now() > e.registration_closes_at then raise exception 'Registration is closed.'; end if;
  if exists (select 1 from public.event_registrations where event_id = p_event and student_id = auth.uid()) then
    raise exception 'You are already registered.' using errcode = '23505';
  end if;
  if e.capacity is not null and (select count(*) from public.event_registrations where event_id = p_event) >= e.capacity then
    raise exception 'This event is full.';
  end if;
  insert into public.event_registrations (tenant_id, event_id, student_id)
    values (app.tenant_id(), p_event, auth.uid()) returning id into v_id;
  return v_id;
end $$;

-- Check-in by the organiser, using the registration id (the student's check-in code).
create or replace function public.check_in(p_event uuid, p_registration uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_done timestamptz;
begin
  if not coalesce(app.manages_event(p_event), false) then
    raise exception 'You cannot manage this event.' using errcode = '42501';
  end if;
  select checked_in_at into v_done from public.event_registrations r
    join public.events e on e.id = r.event_id and e.status = 'published'
    where r.id = p_registration and r.event_id = p_event for update of r;
  if not found then raise exception 'Invalid registration code.' using errcode = 'P0002'; end if;
  if v_done is not null then raise exception 'Already checked in.' using errcode = '23505'; end if;
  update public.event_registrations set checked_in_at = now(), checked_in_by = auth.uid() where id = p_registration;
  perform public.write_audit('event.check_in', 'event_registration', p_registration::text);
end $$;

-- Names for the people a caller is allowed to see (name only, never email).
create or replace function public.course_roster(p_course uuid)
returns table (id uuid, full_name text) language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(app.teaches(p_course) or (app.user_role() in ('institution_admin', 'hod') and exists (
      select 1 from public.course_assignments c where c.id = p_course and c.tenant_id = app.tenant_id())), false) then
    raise exception 'You cannot view this class.' using errcode = '42501';
  end if;
  return query select cs.student_id, m.full_name from public.course_students cs
    join public.memberships m on m.user_id = cs.student_id and m.tenant_id = cs.tenant_id
      and m.role = 'student' and m.status = 'active' and m.deleted_at is null
    where cs.course_id = p_course order by m.full_name;
end $$;

create or replace function public.event_registrants(p_event uuid)
returns table (code uuid, full_name text, checked_in_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(app.manages_event(p_event), false) then
    raise exception 'You cannot manage this event.' using errcode = '42501';
  end if;
  return query select r.id, m.full_name, r.checked_in_at from public.event_registrations r
    join public.memberships m on m.user_id = r.student_id and m.tenant_id = r.tenant_id
    where r.event_id = p_event order by r.created_at;
end $$;
revoke execute on function public.course_roster(uuid), public.event_registrants(uuid) from public, anon;
grant execute on function public.course_roster(uuid), public.event_registrants(uuid) to authenticated;

revoke execute on function public.submit_attendance(uuid, date, int, jsonb), public.my_attendance(),
  public.register_for_event(uuid), public.check_in(uuid, uuid) from public, anon;
grant execute on function public.submit_attendance(uuid, date, int, jsonb), public.my_attendance(),
  public.register_for_event(uuid), public.check_in(uuid, uuid) to authenticated;
