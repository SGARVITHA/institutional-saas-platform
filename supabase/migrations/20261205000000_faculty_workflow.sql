-- Faculty workflow module: course assignments, leave requests and approvals
-- Owner: faculty workflow. Do not edit after merge; add a new migration instead.
--
-- Tables
--   public.course_assignments       which faculty member teaches which course/section in a term
--   public.faculty_leave_requests   leave applied by faculty (and HODs), reviewed by HOD / admin
--
-- Roles
--   faculty            reads own assignments; applies, reads and cancels own leave
--   hod                everything faculty can do, plus: manages course assignments and
--                      reviews other people's leave (never their own)
--   institution_admin  manages course assignments and reviews any leave in the tenant
--   student, placement_officer: no access
--
-- Dependency note: the institutional operations module owns departments and
-- courses. Until those tables exist, course_code / course_title / section are
-- plain text and HODs see the whole tenant. A follow-up migration will add
-- course_id and department scoping once public.courses and public.departments
-- are merged.

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------

-- True when the caller may manage course assignments and review leave.
create or replace function app.is_faculty_workflow_manager()
returns boolean
language sql
stable
as $$
  select coalesce(app.user_role() in ('hod', 'institution_admin'), false)
$$;

-- Teaching staff = active faculty or HOD members of the caller's tenant.
create or replace function app.is_teaching_member(p_user_id uuid, p_tenant_id uuid)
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
       and m.role in ('faculty', 'hod')
       and m.status = 'active'
       and m.deleted_at is null
  )
$$;

revoke execute on function app.is_teaching_member(uuid, uuid) from public, anon;
grant  execute on function app.is_teaching_member(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------
-- course_assignments
-- ---------------------------------------------------------------
create table public.course_assignments (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null references public.tenants (id),
  faculty_id     uuid not null references auth.users (id),
  course_code    text not null check (course_code ~ '^[A-Z0-9][A-Z0-9 -]{1,19}$'),
  course_title   text not null check (char_length(trim(course_title)) between 2 and 120),
  section        text not null default 'A' check (char_length(trim(section)) between 1 and 20),
  academic_term  text not null check (char_length(trim(academic_term)) between 4 and 30),
  semester       smallint check (semester between 1 and 10),
  weekly_hours   smallint not null default 3 check (weekly_hours between 1 and 30),
  notes          text check (notes is null or char_length(notes) <= 500),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid references auth.users (id),
  deleted_at     timestamptz
);

create index course_assignments_tenant_id_idx on public.course_assignments (tenant_id);
create index course_assignments_faculty_idx
  on public.course_assignments (tenant_id, faculty_id) where deleted_at is null;

-- One faculty member per course section per term.
create unique index course_assignments_unique_section_idx
  on public.course_assignments (tenant_id, course_code, section, academic_term)
  where deleted_at is null;

alter table public.course_assignments enable row level security;

create policy course_assignments_select on public.course_assignments
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      faculty_id = (select auth.uid())
      or (select app.is_faculty_workflow_manager())
    )
  );

create policy course_assignments_insert_manager on public.course_assignments
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.is_faculty_workflow_manager())
    and created_by = (select auth.uid())
  );

create policy course_assignments_update_manager on public.course_assignments
  for update to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (select app.is_faculty_workflow_manager())
  )
  with check (
    tenant_id = (select app.tenant_id())
    and (select app.is_faculty_workflow_manager())
  );

-- The assignee must be active teaching staff of the same tenant.
create or replace function app.course_assignments_check_faculty()
returns trigger
language plpgsql
as $$
begin
  if (tg_op = 'INSERT' or new.faculty_id is distinct from old.faculty_id
      or new.tenant_id is distinct from old.tenant_id)
     and not app.is_teaching_member(new.faculty_id, new.tenant_id) then
    raise exception 'FACULTY_NOT_FOUND';
  end if;
  new.course_code := upper(trim(new.course_code));
  new.section := upper(trim(new.section));
  new.course_title := trim(new.course_title);
  new.academic_term := trim(new.academic_term);
  return new;
end;
$$;

create trigger course_assignments_check_faculty
  before insert or update of faculty_id, tenant_id, course_code, section,
                             course_title, academic_term
  on public.course_assignments
  for each row execute function app.course_assignments_check_faculty();

create trigger course_assignments_set_updated_at before update on public.course_assignments
  for each row execute function app.set_updated_at();
create trigger course_assignments_audit after insert or update on public.course_assignments
  for each row execute function app.audit_row_change();

-- ---------------------------------------------------------------
-- faculty_leave_requests
-- ---------------------------------------------------------------
create table public.faculty_leave_requests (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null references public.tenants (id),
  faculty_id     uuid not null references auth.users (id),
  leave_type     text not null
                   check (leave_type in ('casual', 'medical', 'earned',
                                         'on_duty', 'other')),
  start_date     date not null,
  end_date       date not null,
  reason         text not null check (char_length(trim(reason)) between 3 and 500),
  status         text not null default 'pending'
                   check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  reviewer_id    uuid references auth.users (id),
  reviewer_note  text check (reviewer_note is null or char_length(reviewer_note) <= 500),
  reviewed_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid references auth.users (id),
  deleted_at     timestamptz,
  constraint faculty_leave_dates_chk check (end_date >= start_date),
  constraint faculty_leave_max_span_chk check (end_date - start_date <= 60),
  -- No two live (pending or approved) requests of one person may overlap.
  constraint faculty_leave_no_overlap
    exclude using gist (
      tenant_id with =,
      faculty_id with =,
      daterange(start_date, end_date, '[]') with &&
    ) where (status in ('pending', 'approved') and deleted_at is null)
);

create index faculty_leave_requests_tenant_status_idx
  on public.faculty_leave_requests (tenant_id, status, start_date);
create index faculty_leave_requests_faculty_idx
  on public.faculty_leave_requests (tenant_id, faculty_id, start_date desc);

alter table public.faculty_leave_requests enable row level security;

create policy faculty_leave_select on public.faculty_leave_requests
  for select to authenticated
  using (
    tenant_id = (select app.tenant_id())
    and (
      faculty_id = (select auth.uid())
      or (select app.is_faculty_workflow_manager())
    )
  );

-- Faculty and HODs apply for themselves, always as pending.
create policy faculty_leave_insert_self on public.faculty_leave_requests
  for insert to authenticated
  with check (
    tenant_id = (select app.tenant_id())
    and faculty_id = (select auth.uid())
    and created_by = (select auth.uid())
    and status = 'pending'
    and reviewer_id is null
    and reviewed_at is null
    and (select app.user_role()) in ('faculty', 'hod')
  );

-- No update policy: status changes go through the functions below only.

create trigger faculty_leave_requests_set_updated_at before update on public.faculty_leave_requests
  for each row execute function app.set_updated_at();
create trigger faculty_leave_requests_audit after insert or update on public.faculty_leave_requests
  for each row execute function app.audit_row_change();

-- ---------------------------------------------------------------
-- Review a leave request (approve or reject)
-- Errors (message text is the error code the API maps):
--   NOT_AUTHORIZED, LEAVE_NOT_FOUND, LEAVE_NOT_PENDING, SELF_REVIEW_NOT_ALLOWED,
--   INVALID_DECISION
-- An HOD's own leave is reviewed by the institution admin.
-- ---------------------------------------------------------------
create or replace function public.review_faculty_leave(
  p_request_id uuid,
  p_decision   text,
  p_note       text default null
)
returns setof public.faculty_leave_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := app.tenant_id();
  v_role   text := app.user_role();
  req      public.faculty_leave_requests;
begin
  if v_tenant is null or v_role not in ('hod', 'institution_admin') then
    raise exception 'NOT_AUTHORIZED';
  end if;

  if p_decision not in ('approved', 'rejected') then
    raise exception 'INVALID_DECISION';
  end if;

  select * into req
    from public.faculty_leave_requests r
   where r.id = p_request_id
     and r.tenant_id = v_tenant
     and r.deleted_at is null
   for update;

  if not found then
    raise exception 'LEAVE_NOT_FOUND';
  end if;

  if req.faculty_id = auth.uid() then
    raise exception 'SELF_REVIEW_NOT_ALLOWED';
  end if;

  if req.status <> 'pending' then
    raise exception 'LEAVE_NOT_PENDING';
  end if;

  return query
  update public.faculty_leave_requests r
     set status        = p_decision,
         reviewer_id   = auth.uid(),
         reviewer_note = nullif(trim(coalesce(p_note, '')), ''),
         reviewed_at   = now()
   where r.id = req.id
  returning r.*;
end;
$$;

revoke execute on function public.review_faculty_leave(uuid, text, text) from public, anon;
grant  execute on function public.review_faculty_leave(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------
-- Cancel your own leave request
-- Pending requests can always be cancelled. Approved requests can be
-- cancelled only before the leave starts.
-- Errors: NOT_AUTHORIZED, LEAVE_NOT_FOUND, LEAVE_NOT_CANCELLABLE
-- ---------------------------------------------------------------
create or replace function public.cancel_faculty_leave(p_request_id uuid)
returns setof public.faculty_leave_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := app.tenant_id();
  req      public.faculty_leave_requests;
begin
  if v_tenant is null or auth.uid() is null then
    raise exception 'NOT_AUTHORIZED';
  end if;

  select * into req
    from public.faculty_leave_requests r
   where r.id = p_request_id
     and r.tenant_id = v_tenant
     and r.faculty_id = auth.uid()
     and r.deleted_at is null
   for update;

  if not found then
    raise exception 'LEAVE_NOT_FOUND';
  end if;

  if not (req.status = 'pending'
          or (req.status = 'approved' and req.start_date > current_date)) then
    raise exception 'LEAVE_NOT_CANCELLABLE';
  end if;

  return query
  update public.faculty_leave_requests r
     set status = 'cancelled'
   where r.id = req.id
  returning r.*;
end;
$$;

revoke execute on function public.cancel_faculty_leave(uuid) from public, anon;
grant  execute on function public.cancel_faculty_leave(uuid) to authenticated;

-- ---------------------------------------------------------------
-- Grants: least privilege on top of row-level security
-- ---------------------------------------------------------------
revoke all on public.course_assignments, public.faculty_leave_requests from anon;

revoke update, delete on public.course_assignments from authenticated;
grant update (faculty_id, course_title, section, academic_term, semester,
              weekly_hours, notes, deleted_at)
  on public.course_assignments to authenticated;

revoke update, delete on public.faculty_leave_requests from authenticated;
