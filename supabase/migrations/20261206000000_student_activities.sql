-- Student activities module: clubs, memberships, activity log and assigned activities
-- Owner: student activities. Do not edit after merge; add a new migration instead.
--
-- Tables
--   public.clubs                 student clubs / societies in the institution
--   public.club_memberships      student requests and memberships in clubs
--   public.club_activities       activity feed posted for a club
--   public.student_activity_log  personal student participation log (self or from assigned activities)
--   public.assigned_activities   activities created by faculty, HOD or admin for students
--   public.activity_assignees    per-student assignment, submission and outcome review
--
-- Roles
--   student            browses active clubs, joins/leaves, maintains own pending log entries,
--                      views and submits own assigned activities
--   faculty            reads all clubs, members, club activities, student log entries and assigned
--                      activities; creates assigned activities and reviews own; as coordinator of
--                      a club, approves/rejects joins, manages members, posts club activities and
--                      verifies club-linked log entries
--   hod                reads all student activities, verifies/rejects any log entry, creates and
--                      reviews any assigned activity
--   institution_admin  manages all clubs (CRUD/archive/coordinator), memberships, club activities,
--                      verifies any log entry, and creates/reviews any assigned activity
--   placement_officer  reads verified student_activity_log entries only
--
-- Dependency note: departments, programs and batches belong to the institutional operations
-- module and do not exist yet, so clubs and student activity visibility are currently
-- tenant-wide. A follow-up migration will add department/batch scoping once those tables merge.

-- ---------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------

create or replace function app.is_active_member_with_role(
  p_user_id   uuid,
  p_tenant_id uuid,
  p_roles     text[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.memberships m
     where m.user_id = p_user_id
       and m.tenant_id = p_tenant_id
       and m.role = any (p_roles)
       and m.status = 'active'
       and m.deleted_at is null
  )
$$;

revoke execute on function app.is_active_member_with_role(uuid, uuid, text[]) from public, anon;
grant  execute on function app.is_active_member_with_role(uuid, uuid, text[]) to authenticated;

-- ---------------------------------------------------------------
-- public.clubs
-- ---------------------------------------------------------------
create table public.clubs (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null references public.tenants (id),
  name           text not null check (char_length(trim(name)) between 2 and 80),
  category       text not null
                   check (category in ('technical', 'cultural', 'sports', 'literary',
                                       'social_service', 'professional', 'other')),
  description    text check (description is null or char_length(description) <= 1000),
  coordinator_id uuid references auth.users (id),
  join_policy    text not null default 'approval'
                   check (join_policy in ('open', 'approval')),
  max_members    integer check (max_members is null or max_members between 1 and 2000),
  status         text not null default 'active'
                   check (status in ('active', 'archived')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid references auth.users (id),
  deleted_at     timestamptz
);

create index clubs_tenant_id_idx on public.clubs (tenant_id);
create unique index clubs_unique_name_idx
  on public.clubs (tenant_id, lower(name))
  where deleted_at is null;

alter table public.clubs enable row level security;

create policy clubs_select_tenant on public.clubs
  for select to authenticated
  using (tenant_id = (select app.tenant_id()));

create policy clubs_insert_admin on public.clubs
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.is_institution_admin())
    and created_by = (select auth.uid())
  );

create policy clubs_update_admin on public.clubs
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.is_institution_admin())
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.is_institution_admin())
  );

create or replace function app.clubs_before_write()
returns trigger
language plpgsql
as $$
begin
  new.name := trim(new.name);
  if new.coordinator_id is not null
     and (tg_op = 'INSERT'
          or new.coordinator_id is distinct from old.coordinator_id
          or new.tenant_id is distinct from old.tenant_id)
     and not app.is_active_member_with_role(new.coordinator_id, new.tenant_id, array['faculty', 'hod']) then
    raise exception 'COORDINATOR_NOT_FOUND';
  end if;
  return new;
end;
$$;

create trigger clubs_before_write
  before insert or update of name, coordinator_id, tenant_id
  on public.clubs
  for each row execute function app.clubs_before_write();

create trigger clubs_set_updated_at before update on public.clubs
  for each row execute function app.set_updated_at();
create trigger clubs_audit after insert or update on public.clubs
  for each row execute function app.audit_row_change();

-- Helper defined after public.clubs exists.
create or replace function app.is_club_coordinator(p_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.clubs c
     where c.id = p_club_id
       and c.tenant_id = app.tenant_id()
       and c.deleted_at is null
       and c.coordinator_id = auth.uid()
  )
$$;

revoke execute on function app.is_club_coordinator(uuid) from public, anon;
grant  execute on function app.is_club_coordinator(uuid) to authenticated;

-- ---------------------------------------------------------------
-- public.club_memberships
-- ---------------------------------------------------------------
create table public.club_memberships (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references public.tenants (id),
  club_id       uuid not null references public.clubs (id),
  student_id    uuid not null references auth.users (id),
  member_role   text not null default 'member' check (member_role in ('member', 'lead')),
  status        text not null default 'pending'
                  check (status in ('pending', 'active', 'rejected', 'left', 'removed')),
  requested_at  timestamptz not null default now(),
  decided_at    timestamptz,
  decided_by    uuid references auth.users (id),
  decision_note text check (decision_note is null or char_length(decision_note) <= 300),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create unique index club_memberships_live_unique_idx
  on public.club_memberships (club_id, student_id)
  where status in ('pending', 'active');

create index club_memberships_tenant_club_idx
  on public.club_memberships (tenant_id, club_id, status);

create index club_memberships_student_idx
  on public.club_memberships (tenant_id, student_id, status);

alter table public.club_memberships enable row level security;

create policy club_memberships_select on public.club_memberships
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      student_id = (select auth.uid())
      or (select app.is_club_coordinator(club_id))
      or (select app.user_role()) in ('institution_admin', 'hod', 'faculty')
    )
  );

-- No direct insert or update policies: changes go through the functions below.

create trigger club_memberships_set_updated_at before update on public.club_memberships
  for each row execute function app.set_updated_at();
create trigger club_memberships_audit after insert or update on public.club_memberships
  for each row execute function app.audit_row_change();

-- ---------------------------------------------------------------
-- public.club_activities
-- ---------------------------------------------------------------
create table public.club_activities (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references public.tenants (id),
  club_id       uuid not null references public.clubs (id),
  title         text not null check (char_length(trim(title)) between 3 and 120),
  activity_type text not null
                  check (activity_type in ('meeting', 'workshop', 'competition', 'event', 'outreach', 'other')),
  activity_date date not null,
  description   text check (description is null or char_length(description) <= 1000),
  created_by    uuid references auth.users (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz
);

create index club_activities_tenant_club_idx
  on public.club_activities (tenant_id, club_id, activity_date desc)
  where deleted_at is null;

alter table public.club_activities enable row level security;

create policy club_activities_select_tenant on public.club_activities
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and exists (
      select 1
        from public.clubs c
       where c.id = club_id
         and c.tenant_id = tenant_id
         and c.deleted_at is null
    )
  );

create policy club_activities_insert_manager on public.club_activities
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and created_by = (select auth.uid())
    and (
      (select app.is_institution_admin())
      or (select app.is_club_coordinator(club_id))
    )
  );

create policy club_activities_update_manager on public.club_activities
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      (select app.is_institution_admin())
      or (select app.is_club_coordinator(club_id))
    )
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (
      (select app.is_institution_admin())
      or (select app.is_club_coordinator(club_id))
    )
  );

create trigger club_activities_set_updated_at before update on public.club_activities
  for each row execute function app.set_updated_at();
create trigger club_activities_audit after insert or update on public.club_activities
  for each row execute function app.audit_row_change();

-- ---------------------------------------------------------------
-- public.student_activity_log
-- ---------------------------------------------------------------
create table public.student_activity_log (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references public.tenants (id),
  student_id       uuid not null references auth.users (id),
  club_id          uuid references public.clubs (id),
  title            text not null check (char_length(trim(title)) between 3 and 120),
  category         text not null
                     check (category in ('club', 'competition', 'volunteering', 'sports',
                                         'cultural', 'technical', 'workshop', 'other')),
  activity_date    date not null check (source = 'assigned' or activity_date <= current_date),
  role_or_position text check (role_or_position is null or char_length(role_or_position) <= 80),
  achievement      text check (achievement is null or char_length(achievement) <= 300),
  hours            numeric(5,1) check (hours is null or (hours >= 0 and hours <= 500)),
  description      text check (description is null or char_length(description) <= 1000),
  status           text not null default 'pending'
                     check (status in ('pending', 'verified', 'rejected')),
  verified_by      uuid references auth.users (id),
  verified_at      timestamptz,
  verifier_note    text check (verifier_note is null or char_length(verifier_note) <= 500),
  source           text not null default 'self' check (source in ('self', 'assigned')),
  assignee_id      uuid,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  deleted_at       timestamptz
);

create index student_activity_log_tenant_student_idx
  on public.student_activity_log (tenant_id, student_id, activity_date desc)
  where deleted_at is null;

create index student_activity_log_tenant_status_idx
  on public.student_activity_log (tenant_id, status, activity_date desc)
  where deleted_at is null;

alter table public.student_activity_log enable row level security;

create policy student_activity_log_select on public.student_activity_log
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      student_id = (select auth.uid())
      or (select app.user_role()) in ('institution_admin', 'hod', 'faculty')
      or ((select app.user_role()) = 'placement_officer' and status = 'verified')
    )
  );

create policy student_activity_log_insert_student on public.student_activity_log
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) = 'student'
    and student_id = (select auth.uid())
    and status = 'pending'
    and source = 'self'
    and assignee_id is null
    and verified_by is null
    and verified_at is null
    and verifier_note is null
  );

create policy student_activity_log_update_student on public.student_activity_log
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.user_role()) = 'student'
    and student_id = (select auth.uid())
    and status = 'pending'
    and source = 'self'
  )
  with check (
    tenant_id = (select app.tenant_id())
    and student_id = (select auth.uid())
    and status = 'pending'
    and source = 'self'
  );

-- Student-created entries referencing a club require an active membership in that club.
create or replace function app.student_activity_log_check_club()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.title := trim(new.title);
  if new.source = 'self'
     and new.club_id is not null
     and (tg_op = 'INSERT'
          or new.club_id is distinct from old.club_id
          or new.student_id is distinct from old.student_id
          or new.tenant_id is distinct from old.tenant_id) then
    if not exists (
      select 1
        from public.club_memberships m
        join public.clubs c on c.id = m.club_id
       where m.club_id = new.club_id
         and m.tenant_id = new.tenant_id
         and m.student_id = new.student_id
         and m.status = 'active'
         and c.deleted_at is null
    ) then
      raise exception 'NOT_A_CLUB_MEMBER';
    end if;
  end if;
  return new;
end;
$$;

create trigger student_activity_log_check_club
  before insert or update of club_id, title, student_id, tenant_id
  on public.student_activity_log
  for each row execute function app.student_activity_log_check_club();

create trigger student_activity_log_set_updated_at before update on public.student_activity_log
  for each row execute function app.set_updated_at();
create trigger student_activity_log_audit after insert or update on public.student_activity_log
  for each row execute function app.audit_row_change();

-- ---------------------------------------------------------------
-- public.assigned_activities & public.activity_assignees
-- ---------------------------------------------------------------
create table public.assigned_activities (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references public.tenants (id),
  title         text not null check (char_length(trim(title)) between 3 and 120),
  activity_type text not null
                  check (activity_type in ('workshop', 'competition', 'seminar', 'volunteering',
                                           'sports', 'cultural', 'technical', 'event', 'other')),
  description   text check (description is null or char_length(description) <= 1000),
  activity_date date not null,
  due_date      date check (due_date is null or due_date >= activity_date),
  max_hours     numeric(5,1) check (max_hours is null or (max_hours >= 0 and max_hours <= 500)),
  club_id       uuid references public.clubs (id),
  assigned_by   uuid not null references auth.users (id),
  status        text not null default 'open' check (status in ('open', 'closed', 'cancelled')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz
);

create index assigned_activities_tenant_idx
  on public.assigned_activities (tenant_id, status, activity_date desc)
  where deleted_at is null;

alter table public.assigned_activities enable row level security;

create table public.activity_assignees (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references public.tenants (id),
  activity_id   uuid not null references public.assigned_activities (id),
  student_id    uuid not null references auth.users (id),
  status        text not null default 'assigned'
                  check (status in ('assigned', 'submitted', 'completed', 'absent', 'not_completed')),
  student_note  text check (student_note is null or char_length(student_note) <= 500),
  achievement   text check (achievement is null or char_length(achievement) <= 300),
  hours         numeric(5,1) check (hours is null or (hours >= 0 and hours <= 500)),
  submitted_at  timestamptz,
  reviewed_by   uuid references auth.users (id),
  reviewed_at   timestamptz,
  reviewer_note text check (reviewer_note is null or char_length(reviewer_note) <= 500),
  log_entry_id  uuid references public.student_activity_log (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (activity_id, student_id)
);

create index activity_assignees_student_idx
  on public.activity_assignees (tenant_id, student_id, status);

alter table public.activity_assignees enable row level security;

-- Add deferred FK from student_activity_log.assignee_id -> activity_assignees.id
alter table public.student_activity_log
  add constraint student_activity_log_assignee_fk
  foreign key (assignee_id) references public.activity_assignees (id);

-- Helper: true when caller can manage an assigned activity (creator, HOD, admin, or club coordinator).
create or replace function app.can_manage_assigned_activity(p_activity_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.assigned_activities a
     where a.id = p_activity_id
       and a.tenant_id = app.tenant_id()
       and a.deleted_at is null
       and (
         a.assigned_by = auth.uid()
         or app.user_role() in ('hod', 'institution_admin')
         or (a.club_id is not null and app.is_club_coordinator(a.club_id))
       )
  )
$$;

revoke execute on function app.can_manage_assigned_activity(uuid) from public, anon;
grant  execute on function app.can_manage_assigned_activity(uuid) to authenticated;

create policy assigned_activities_select on public.assigned_activities
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      (select app.user_role()) in ('faculty', 'hod', 'institution_admin')
      or exists (
        select 1
          from public.activity_assignees aa
         where aa.activity_id = id
           and aa.student_id = (select auth.uid())
      )
    )
  );

create policy assigned_activities_update_manager on public.assigned_activities
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.can_manage_assigned_activity(id))
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.can_manage_assigned_activity(id))
  );

create policy activity_assignees_select on public.activity_assignees
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      student_id = (select auth.uid())
      or (select app.user_role()) in ('faculty', 'hod', 'institution_admin')
    )
  );

create trigger assigned_activities_set_updated_at before update on public.assigned_activities
  for each row execute function app.set_updated_at();
create trigger assigned_activities_audit after insert or update on public.assigned_activities
  for each row execute function app.audit_row_change();

create trigger activity_assignees_set_updated_at before update on public.activity_assignees
  for each row execute function app.set_updated_at();
create trigger activity_assignees_audit after insert or update on public.activity_assignees
  for each row execute function app.audit_row_change();

-- ---------------------------------------------------------------
-- Club membership RPCs
-- ---------------------------------------------------------------

create or replace function public.join_club(p_club_id uuid)
returns setof public.club_memberships
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant     uuid := app.tenant_id();
  v_uid        uuid := auth.uid();
  v_club       public.clubs;
  v_active_cnt integer;
  v_status     text;
begin
  if v_tenant is null or v_uid is null or app.user_role() <> 'student' then
    raise exception 'NOT_AUTHORIZED';
  end if;

  select * into v_club
    from public.clubs c
   where c.id = p_club_id
     and c.tenant_id = v_tenant
     and c.status = 'active'
     and c.deleted_at is null
   for update;

  if not found then
    raise exception 'CLUB_NOT_FOUND';
  end if;

  if exists (
    select 1
      from public.club_memberships m
     where m.club_id = p_club_id
       and m.student_id = v_uid
       and m.status in ('pending', 'active')
  ) then
    raise exception 'ALREADY_MEMBER';
  end if;

  if v_club.max_members is not null then
    select count(*)::int into v_active_cnt
      from public.club_memberships m
     where m.club_id = p_club_id
       and m.status = 'active';
    if v_active_cnt >= v_club.max_members then
      raise exception 'CLUB_FULL';
    end if;
  end if;

  v_status := case when v_club.join_policy = 'open' then 'active' else 'pending' end;

  return query
  insert into public.club_memberships (
    tenant_id, club_id, student_id, member_role, status, requested_at, decided_at
  )
  values (
    v_tenant, p_club_id, v_uid, 'member', v_status, now(),
    case when v_status = 'active' then now() else null end
  )
  returning *;
end;
$$;

create or replace function public.leave_club(p_club_id uuid)
returns setof public.club_memberships
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := app.tenant_id();
  v_uid    uuid := auth.uid();
  mem      public.club_memberships;
begin
  if v_tenant is null or v_uid is null or app.user_role() <> 'student' then
    raise exception 'NOT_AUTHORIZED';
  end if;

  select * into mem
    from public.club_memberships m
   where m.club_id = p_club_id
     and m.tenant_id = v_tenant
     and m.student_id = v_uid
     and m.status in ('pending', 'active')
   for update;

  if not found then
    raise exception 'MEMBERSHIP_NOT_FOUND';
  end if;

  return query
  update public.club_memberships m
     set status = 'left'
   where m.id = mem.id
  returning m.*;
end;
$$;

create or replace function public.decide_club_membership(
  p_membership_id uuid,
  p_decision      text,
  p_note          text default null
)
returns setof public.club_memberships
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant     uuid := app.tenant_id();
  v_uid        uuid := auth.uid();
  v_role       text := app.user_role();
  mem          public.club_memberships;
  v_club       public.clubs;
  v_active_cnt integer;
begin
  if v_tenant is null or v_uid is null or v_role not in ('institution_admin', 'faculty', 'hod') then
    raise exception 'NOT_AUTHORIZED';
  end if;

  if p_decision not in ('approved', 'rejected') then
    raise exception 'INVALID_DECISION';
  end if;

  select * into mem
    from public.club_memberships m
   where m.id = p_membership_id
     and m.tenant_id = v_tenant
   for update;

  if not found then
    raise exception 'MEMBERSHIP_NOT_FOUND';
  end if;

  if not (v_role = 'institution_admin' or app.is_club_coordinator(mem.club_id)) then
    raise exception 'NOT_AUTHORIZED';
  end if;

  if mem.status <> 'pending' then
    raise exception 'MEMBERSHIP_NOT_PENDING';
  end if;

  if p_decision = 'approved' then
    select * into v_club
      from public.clubs c
     where c.id = mem.club_id
       and c.tenant_id = v_tenant
       and c.deleted_at is null
     for update;

    if not found then
      raise exception 'CLUB_NOT_FOUND';
    end if;

    if v_club.max_members is not null then
      select count(*)::int into v_active_cnt
        from public.club_memberships m
       where m.club_id = mem.club_id
         and m.status = 'active';
      if v_active_cnt >= v_club.max_members then
        raise exception 'CLUB_FULL';
      end if;
    end if;
  end if;

  return query
  update public.club_memberships m
     set status        = case when p_decision = 'approved' then 'active' else 'rejected' end,
         decided_at    = now(),
         decided_by    = v_uid,
         decision_note = nullif(trim(coalesce(p_note, '')), '')
   where m.id = mem.id
  returning m.*;
end;
$$;

create or replace function public.remove_club_member(
  p_membership_id uuid,
  p_note          text default null
)
returns setof public.club_memberships
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := app.tenant_id();
  v_uid    uuid := auth.uid();
  v_role   text := app.user_role();
  mem      public.club_memberships;
begin
  if v_tenant is null or v_uid is null or v_role not in ('institution_admin', 'faculty', 'hod') then
    raise exception 'NOT_AUTHORIZED';
  end if;

  select * into mem
    from public.club_memberships m
   where m.id = p_membership_id
     and m.tenant_id = v_tenant
   for update;

  if not found then
    raise exception 'MEMBERSHIP_NOT_FOUND';
  end if;

  if not (v_role = 'institution_admin' or app.is_club_coordinator(mem.club_id)) then
    raise exception 'NOT_AUTHORIZED';
  end if;

  if mem.status <> 'active' then
    raise exception 'MEMBERSHIP_NOT_FOUND';
  end if;

  return query
  update public.club_memberships m
     set status        = 'removed',
         decided_at    = now(),
         decided_by    = v_uid,
         decision_note = nullif(trim(coalesce(p_note, '')), '')
   where m.id = mem.id
  returning m.*;
end;
$$;

create or replace function public.set_club_member_role(
  p_membership_id uuid,
  p_member_role   text
)
returns setof public.club_memberships
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := app.tenant_id();
  v_uid    uuid := auth.uid();
  v_role   text := app.user_role();
  mem      public.club_memberships;
begin
  if p_member_role not in ('member', 'lead') then
    raise exception 'INVALID_DECISION';
  end if;

  if v_tenant is null or v_uid is null or v_role not in ('institution_admin', 'faculty', 'hod') then
    raise exception 'NOT_AUTHORIZED';
  end if;

  select * into mem
    from public.club_memberships m
   where m.id = p_membership_id
     and m.tenant_id = v_tenant
   for update;

  if not found or mem.status <> 'active' then
    raise exception 'MEMBERSHIP_NOT_FOUND';
  end if;

  if not (v_role = 'institution_admin' or app.is_club_coordinator(mem.club_id)) then
    raise exception 'NOT_AUTHORIZED';
  end if;

  return query
  update public.club_memberships m
     set member_role = p_member_role
   where m.id = mem.id
  returning m.*;
end;
$$;

create or replace function public.club_member_counts()
returns table (
  club_id       uuid,
  active_count  bigint,
  pending_count bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    m.club_id,
    count(*) filter (where m.status = 'active')  as active_count,
    count(*) filter (where m.status = 'pending') as pending_count
  from public.club_memberships m
  where m.tenant_id = app.tenant_id()
  group by m.club_id
$$;

-- ---------------------------------------------------------------
-- Student activity log verification RPC
-- ---------------------------------------------------------------

create or replace function public.verify_activity_entry(
  p_entry_id uuid,
  p_decision text,
  p_note     text default null
)
returns setof public.student_activity_log
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := app.tenant_id();
  v_uid    uuid := auth.uid();
  v_role   text := app.user_role();
  entry    public.student_activity_log;
  v_note   text := nullif(trim(coalesce(p_note, '')), '');
begin
  if v_tenant is null or v_uid is null then
    raise exception 'NOT_AUTHORIZED';
  end if;

  if p_decision not in ('verified', 'rejected') then
    raise exception 'INVALID_DECISION';
  end if;

  if p_decision = 'rejected' and v_note is null then
    raise exception 'INVALID_DECISION';
  end if;

  select * into entry
    from public.student_activity_log e
   where e.id = p_entry_id
     and e.tenant_id = v_tenant
     and e.deleted_at is null
   for update;

  if found and entry.student_id = v_uid then
    raise exception 'SELF_REVIEW_NOT_ALLOWED';
  end if;

  if v_role not in ('institution_admin', 'hod', 'faculty') then
    raise exception 'NOT_AUTHORIZED';
  end if;

  if not found then
    raise exception 'ENTRY_NOT_FOUND';
  end if;

  if not (v_role in ('institution_admin', 'hod')
          or (entry.club_id is not null and app.is_club_coordinator(entry.club_id))) then
    raise exception 'NOT_AUTHORIZED';
  end if;

  if entry.status <> 'pending' then
    raise exception 'ENTRY_NOT_PENDING';
  end if;

  return query
  update public.student_activity_log e
     set status        = p_decision,
         verified_by   = v_uid,
         verified_at   = now(),
         verifier_note = v_note
   where e.id = entry.id
  returning e.*;
end;
$$;

-- ---------------------------------------------------------------
-- Assigned activities RPCs
-- ---------------------------------------------------------------

create or replace function public.create_assigned_activity(
  p_title         text,
  p_activity_type text,
  p_description   text,
  p_activity_date date,
  p_due_date      date,
  p_max_hours     numeric,
  p_club_id       uuid,
  p_target        text,
  p_student_ids   uuid[] default '{}'
)
returns table (
  activity_id    uuid,
  assigned_count integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant      uuid := app.tenant_id();
  v_uid         uuid := auth.uid();
  v_role        text := app.user_role();
  v_club        public.clubs;
  v_target_ids  uuid[];
  v_act_id      uuid;
  v_req_count   integer;
  v_valid_count integer;
begin
  if v_tenant is null or v_uid is null or v_role not in ('faculty', 'hod', 'institution_admin') then
    raise exception 'NOT_AUTHORIZED';
  end if;

  if p_club_id is not null then
    select * into v_club
      from public.clubs c
     where c.id = p_club_id
       and c.tenant_id = v_tenant
       and c.deleted_at is null;

    if not found then
      raise exception 'CLUB_NOT_FOUND';
    end if;

    if v_role = 'faculty' and v_club.coordinator_id <> v_uid then
      raise exception 'CLUB_NOT_COORDINATED';
    end if;
  end if;

  if p_target = 'students' then
    select coalesce(array_agg(distinct s), '{}'::uuid[]) into v_target_ids
      from unnest(coalesce(p_student_ids, '{}'::uuid[])) as s
     where s is not null;

    v_req_count := coalesce(array_length(v_target_ids, 1), 0);
    if v_req_count = 0 then
      raise exception 'NO_STUDENTS';
    end if;

    select count(*)::int into v_valid_count
      from public.memberships m
     where m.tenant_id = v_tenant
       and m.user_id = any (v_target_ids)
       and m.role = 'student'
       and m.status = 'active'
       and m.deleted_at is null;

    if v_valid_count <> v_req_count then
      raise exception 'STUDENT_NOT_FOUND';
    end if;
  elsif p_target = 'club' then
    if p_club_id is null then
      raise exception 'CLUB_NOT_FOUND';
    end if;

    select coalesce(array_agg(m.student_id), '{}'::uuid[]) into v_target_ids
      from public.club_memberships m
     where m.tenant_id = v_tenant
       and m.club_id = p_club_id
       and m.status = 'active';
  elsif p_target = 'all' then
    select coalesce(array_agg(m.user_id), '{}'::uuid[]) into v_target_ids
      from public.memberships m
     where m.tenant_id = v_tenant
       and m.role = 'student'
       and m.status = 'active'
       and m.deleted_at is null
       and m.user_id is not null;
  else
    raise exception 'INVALID_DECISION';
  end if;

  if coalesce(array_length(v_target_ids, 1), 0) = 0 then
    raise exception 'NO_STUDENTS';
  end if;

  insert into public.assigned_activities (
    tenant_id, title, activity_type, description, activity_date, due_date,
    max_hours, club_id, assigned_by, status
  )
  values (
    v_tenant, trim(p_title), p_activity_type, nullif(trim(coalesce(p_description, '')), ''),
    p_activity_date, p_due_date, p_max_hours, p_club_id, v_uid, 'open'
  )
  returning id into v_act_id;

  insert into public.activity_assignees (tenant_id, activity_id, student_id, status)
  select v_tenant, v_act_id, sid, 'assigned'
    from unnest(v_target_ids) as sid;

  return query select v_act_id, array_length(v_target_ids, 1);
end;
$$;

create or replace function public.add_activity_assignees(
  p_activity_id uuid,
  p_target      text,
  p_student_ids uuid[] default '{}',
  p_club_id     uuid default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant      uuid := app.tenant_id();
  v_uid         uuid := auth.uid();
  v_role        text := app.user_role();
  v_act         public.assigned_activities;
  v_club        public.clubs;
  v_target_ids  uuid[];
  v_req_count   integer;
  v_valid_count integer;
  v_added       integer := 0;
begin
  if v_tenant is null or v_uid is null or v_role not in ('faculty', 'hod', 'institution_admin') then
    raise exception 'NOT_AUTHORIZED';
  end if;

  select * into v_act
    from public.assigned_activities a
   where a.id = p_activity_id
     and a.tenant_id = v_tenant
     and a.deleted_at is null
   for update;

  if not found then
    raise exception 'ACTIVITY_NOT_FOUND';
  end if;

  if not app.can_manage_assigned_activity(p_activity_id) then
    raise exception 'NOT_AUTHORIZED';
  end if;

  if v_act.status <> 'open' then
    raise exception 'ACTIVITY_CLOSED';
  end if;

  if p_target = 'students' then
    select coalesce(array_agg(distinct s), '{}'::uuid[]) into v_target_ids
      from unnest(coalesce(p_student_ids, '{}'::uuid[])) as s
     where s is not null;

    v_req_count := coalesce(array_length(v_target_ids, 1), 0);
    if v_req_count = 0 then
      raise exception 'NO_STUDENTS';
    end if;

    select count(*)::int into v_valid_count
      from public.memberships m
     where m.tenant_id = v_tenant
       and m.user_id = any (v_target_ids)
       and m.role = 'student'
       and m.status = 'active'
       and m.deleted_at is null;

    if v_valid_count <> v_req_count then
      raise exception 'STUDENT_NOT_FOUND';
    end if;
  elsif p_target = 'club' then
    if p_club_id is null then
      raise exception 'CLUB_NOT_FOUND';
    end if;

    select * into v_club
      from public.clubs c
     where c.id = p_club_id
       and c.tenant_id = v_tenant
       and c.deleted_at is null;

    if not found then
      raise exception 'CLUB_NOT_FOUND';
    end if;

    if v_role = 'faculty' and v_club.coordinator_id <> v_uid then
      raise exception 'CLUB_NOT_COORDINATED';
    end if;

    select coalesce(array_agg(m.student_id), '{}'::uuid[]) into v_target_ids
      from public.club_memberships m
     where m.tenant_id = v_tenant
       and m.club_id = p_club_id
       and m.status = 'active';
  elsif p_target = 'all' then
    select coalesce(array_agg(m.user_id), '{}'::uuid[]) into v_target_ids
      from public.memberships m
     where m.tenant_id = v_tenant
       and m.role = 'student'
       and m.status = 'active'
       and m.deleted_at is null
       and m.user_id is not null;
  else
    raise exception 'INVALID_DECISION';
  end if;

  if coalesce(array_length(v_target_ids, 1), 0) = 0 then
    raise exception 'NO_STUDENTS';
  end if;

  insert into public.activity_assignees (tenant_id, activity_id, student_id, status)
  select v_tenant, p_activity_id, sid, 'assigned'
    from unnest(v_target_ids) as sid
  on conflict (activity_id, student_id) do nothing;

  get diagnostics v_added = row_count;
  return v_added;
end;
$$;

create or replace function public.remove_activity_assignee(p_assignee_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := app.tenant_id();
  v_uid    uuid := auth.uid();
  v_role   text := app.user_role();
  v_row    public.activity_assignees;
begin
  if v_tenant is null or v_uid is null or v_role not in ('faculty', 'hod', 'institution_admin') then
    raise exception 'NOT_AUTHORIZED';
  end if;

  select * into v_row
    from public.activity_assignees aa
   where aa.id = p_assignee_id
     and aa.tenant_id = v_tenant
   for update;

  if not found then
    raise exception 'ASSIGNMENT_NOT_FOUND';
  end if;

  if not app.can_manage_assigned_activity(v_row.activity_id) then
    raise exception 'NOT_AUTHORIZED';
  end if;

  if v_row.status <> 'assigned' then
    raise exception 'ALREADY_SUBMITTED';
  end if;

  delete from public.activity_assignees where id = v_row.id;
end;
$$;

create or replace function public.submit_assigned_activity(
  p_assignee_id uuid,
  p_note        text default null,
  p_achievement text default null,
  p_hours       numeric default null
)
returns setof public.activity_assignees
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := app.tenant_id();
  v_uid    uuid := auth.uid();
  v_row    public.activity_assignees;
  v_act    public.assigned_activities;
begin
  if v_tenant is null or v_uid is null or app.user_role() <> 'student' then
    raise exception 'NOT_AUTHORIZED';
  end if;

  select * into v_row
    from public.activity_assignees aa
   where aa.id = p_assignee_id
     and aa.tenant_id = v_tenant
     and aa.student_id = v_uid
   for update;

  if not found then
    raise exception 'ASSIGNMENT_NOT_FOUND';
  end if;

  select * into v_act
    from public.assigned_activities a
   where a.id = v_row.activity_id
     and a.tenant_id = v_tenant
     and a.deleted_at is null;

  if not found or v_act.status <> 'open' then
    raise exception 'ACTIVITY_CLOSED';
  end if;

  if v_act.due_date is not null and current_date > v_act.due_date then
    raise exception 'DEADLINE_PASSED';
  end if;

  if v_row.status not in ('assigned', 'submitted') then
    raise exception 'ALREADY_REVIEWED';
  end if;

  return query
  update public.activity_assignees aa
     set status       = 'submitted',
         student_note = nullif(trim(coalesce(p_note, '')), ''),
         achievement  = nullif(trim(coalesce(p_achievement, '')), ''),
         hours        = p_hours,
         submitted_at = now()
   where aa.id = v_row.id
  returning aa.*;
end;
$$;

create or replace function public.review_assigned_activity(
  p_assignee_id uuid,
  p_outcome     text,
  p_note        text default null,
  p_hours       numeric default null
)
returns setof public.activity_assignees
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant   uuid := app.tenant_id();
  v_uid      uuid := auth.uid();
  v_role     text := app.user_role();
  v_row      public.activity_assignees;
  v_act      public.assigned_activities;
  v_cat      text;
  v_log_id   uuid;
begin
  if v_tenant is null or v_uid is null or v_role not in ('faculty', 'hod', 'institution_admin') then
    raise exception 'NOT_AUTHORIZED';
  end if;

  if p_outcome not in ('completed', 'absent', 'not_completed') then
    raise exception 'INVALID_OUTCOME';
  end if;

  select * into v_row
    from public.activity_assignees aa
   where aa.id = p_assignee_id
     and aa.tenant_id = v_tenant
   for update;

  if not found then
    raise exception 'ASSIGNMENT_NOT_FOUND';
  end if;

  if not app.can_manage_assigned_activity(v_row.activity_id) then
    raise exception 'NOT_AUTHORIZED';
  end if;

  if v_row.status not in ('assigned', 'submitted') then
    raise exception 'ALREADY_REVIEWED';
  end if;

  select * into v_act
    from public.assigned_activities a
   where a.id = v_row.activity_id
     and a.tenant_id = v_tenant;

  if p_outcome = 'completed' then
    v_cat := case
      when v_act.club_id is not null then 'club'
      when v_act.activity_type in ('workshop', 'competition', 'volunteering', 'sports',
                                   'cultural', 'technical', 'other') then v_act.activity_type
      when v_act.activity_type = 'seminar' then 'workshop'
      else 'other'
    end;

    insert into public.student_activity_log (
      tenant_id, student_id, club_id, title, category, activity_date,
      achievement, hours, description, status, verified_by, verified_at,
      verifier_note, source, assignee_id
    )
    values (
      v_tenant,
      v_row.student_id,
      v_act.club_id,
      v_act.title,
      v_cat,
      v_act.activity_date,
      v_row.achievement,
      coalesce(p_hours, v_row.hours, v_act.max_hours),
      coalesce(v_row.student_note, v_act.description),
      'verified',
      v_uid,
      now(),
      nullif(trim(coalesce(p_note, '')), ''),
      'assigned',
      v_row.id
    )
    returning id into v_log_id;
  end if;

  return query
  update public.activity_assignees aa
     set status        = p_outcome,
         reviewed_by   = v_uid,
         reviewed_at   = now(),
         reviewer_note = nullif(trim(coalesce(p_note, '')), ''),
         hours         = coalesce(p_hours, aa.hours),
         log_entry_id  = coalesce(v_log_id, aa.log_entry_id)
   where aa.id = v_row.id
  returning aa.*;
end;
$$;

create or replace function public.review_assigned_activity_bulk(
  p_activity_id  uuid,
  p_assignee_ids uuid[],
  p_outcome      text,
  p_note         text default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := app.tenant_id();
  v_uid    uuid := auth.uid();
  v_role   text := app.user_role();
  v_act    public.assigned_activities;
  v_id     uuid;
  v_count  integer := 0;
begin
  if v_tenant is null or v_uid is null or v_role not in ('faculty', 'hod', 'institution_admin') then
    raise exception 'NOT_AUTHORIZED';
  end if;

  if p_outcome not in ('completed', 'absent', 'not_completed') then
    raise exception 'INVALID_OUTCOME';
  end if;

  select * into v_act
    from public.assigned_activities a
   where a.id = p_activity_id
     and a.tenant_id = v_tenant
     and a.deleted_at is null;

  if not found then
    raise exception 'ACTIVITY_NOT_FOUND';
  end if;

  if not app.can_manage_assigned_activity(p_activity_id) then
    raise exception 'NOT_AUTHORIZED';
  end if;

  for v_id in
    select aa.id
      from public.activity_assignees aa
     where aa.activity_id = p_activity_id
       and aa.tenant_id = v_tenant
       and aa.id = any (coalesce(p_assignee_ids, '{}'::uuid[]))
     order by aa.id
  loop
    perform public.review_assigned_activity(v_id, p_outcome, p_note, null);
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- ---------------------------------------------------------------
-- Grants: least privilege on top of row-level security
-- ---------------------------------------------------------------
revoke all on public.clubs, public.club_memberships, public.club_activities,
              public.student_activity_log, public.assigned_activities, public.activity_assignees
  from anon;

revoke delete on public.clubs from authenticated;
revoke update on public.clubs from authenticated;
grant update (name, category, description, coordinator_id, join_policy, max_members, status, deleted_at)
  on public.clubs to authenticated;

revoke insert, update, delete on public.club_memberships from authenticated;

revoke delete on public.club_activities from authenticated;
revoke update on public.club_activities from authenticated;
grant update (title, activity_type, activity_date, description, deleted_at)
  on public.club_activities to authenticated;

revoke delete on public.student_activity_log from authenticated;
revoke update on public.student_activity_log from authenticated;
grant update (club_id, title, category, activity_date, role_or_position, achievement, hours, description, deleted_at)
  on public.student_activity_log to authenticated;

revoke insert, delete on public.assigned_activities from authenticated;
revoke update on public.assigned_activities from authenticated;
grant update (title, description, activity_date, due_date, max_hours, status, deleted_at)
  on public.assigned_activities to authenticated;

revoke insert, update, delete on public.activity_assignees from authenticated;

revoke execute on function
  public.join_club(uuid),
  public.leave_club(uuid),
  public.decide_club_membership(uuid, text, text),
  public.remove_club_member(uuid, text),
  public.set_club_member_role(uuid, text),
  public.club_member_counts(),
  public.verify_activity_entry(uuid, text, text),
  public.create_assigned_activity(text, text, text, date, date, numeric, uuid, text, uuid[]),
  public.add_activity_assignees(uuid, text, uuid[], uuid),
  public.remove_activity_assignee(uuid),
  public.submit_assigned_activity(uuid, text, text, numeric),
  public.review_assigned_activity(uuid, text, text, numeric),
  public.review_assigned_activity_bulk(uuid, uuid[], text, text)
from public, anon;

grant execute on function
  public.join_club(uuid),
  public.leave_club(uuid),
  public.decide_club_membership(uuid, text, text),
  public.remove_club_member(uuid, text),
  public.set_club_member_role(uuid, text),
  public.club_member_counts(),
  public.verify_activity_entry(uuid, text, text),
  public.create_assigned_activity(text, text, text, date, date, numeric, uuid, text, uuid[]),
  public.add_activity_assignees(uuid, text, uuid[], uuid),
  public.remove_activity_assignee(uuid),
  public.submit_assigned_activity(uuid, text, text, numeric),
  public.review_assigned_activity(uuid, text, text, numeric),
  public.review_assigned_activity_bulk(uuid, uuid[], text, text)
to authenticated;
