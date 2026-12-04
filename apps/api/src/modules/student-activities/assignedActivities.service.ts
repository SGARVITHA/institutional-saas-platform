import type { RequestContext } from '../../core/auth.js';
import { ApiError } from '../../core/errors.js';
import { mapDbError } from './dbErrors.js';
import { listCoordinatedClubIds, lookupNames } from './people.lookup.js';
import type {
  ActivityTargetInput,
  AssignedActivityStatus,
  AssignedActivityType,
  AssigneeStatus,
  CreateAssignedActivityInput,
  ListAssignedQuery,
  ReviewAssignedInput,
  ReviewBulkInput,
  SubmitAssignedInput,
  UpdateAssignedActivityInput,
} from './studentActivities.schemas.js';

export interface AssignedActivityRow {
  id: string;
  tenant_id: string;
  title: string;
  activity_type: AssignedActivityType;
  description: string | null;
  activity_date: string;
  due_date: string | null;
  max_hours: number | null;
  club_id: string | null;
  assigned_by: string;
  status: AssignedActivityStatus;
  created_at: string;
  updated_at: string;
}

export interface AssigneeRow {
  id: string;
  tenant_id: string;
  activity_id: string;
  student_id: string;
  status: AssigneeStatus;
  student_note: string | null;
  achievement: string | null;
  hours: number | null;
  submitted_at: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  reviewer_note: string | null;
  log_entry_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface AssigneeCounts {
  assigned: number;
  submitted: number;
  completed: number;
  absent: number;
  notCompleted: number;
}

export interface AssignedActivityDto {
  id: string;
  title: string;
  activityType: AssignedActivityType;
  description: string | null;
  activityDate: string;
  dueDate: string | null;
  maxHours: number | null;
  clubId: string | null;
  clubName: string | null;
  assignedBy: string;
  assignedByName: string;
  status: AssignedActivityStatus;
  counts: AssigneeCounts;
  canManage: boolean;
  createdAt: string;
}

export interface AssigneeDto {
  id: string;
  activityId: string;
  studentId: string;
  studentName: string;
  status: AssigneeStatus;
  studentNote: string | null;
  achievement: string | null;
  hours: number | null;
  submittedAt: string | null;
  reviewedBy: string | null;
  reviewerName: string | null;
  reviewedAt: string | null;
  reviewerNote: string | null;
  logEntryId: string | null;
}

export interface StudentAssignedItemDto extends AssigneeDto {
  title: string;
  activityType: AssignedActivityType;
  description: string | null;
  activityDate: string;
  dueDate: string | null;
  maxHours: number | null;
  clubId: string | null;
  clubName: string | null;
  assignedBy: string;
  assignedByName: string;
  activityStatus: AssignedActivityStatus;
}

export interface AssignedActivityDetailDto extends AssignedActivityDto {
  assignees: AssigneeDto[];
}

const ACTIVITY_COLUMNS =
  'id, tenant_id, title, activity_type, description, activity_date, due_date, max_hours, club_id, assigned_by, status, created_at, updated_at';

const ASSIGNEE_COLUMNS =
  'id, tenant_id, activity_id, student_id, status, student_note, achievement, hours, submitted_at, reviewed_by, reviewed_at, reviewer_note, log_entry_id, created_at, updated_at';

function emptyCounts(): AssigneeCounts {
  return { assigned: 0, submitted: 0, completed: 0, absent: 0, notCompleted: 0 };
}

function bumpCount(counts: AssigneeCounts, status: AssigneeStatus): void {
  if (status === 'assigned') counts.assigned += 1;
  else if (status === 'submitted') counts.submitted += 1;
  else if (status === 'completed') counts.completed += 1;
  else if (status === 'absent') counts.absent += 1;
  else if (status === 'not_completed') counts.notCompleted += 1;
}

async function fetchClubNames(
  ctx: RequestContext,
  clubIds: string[]
): Promise<Map<string, string>> {
  const unique = Array.from(new Set(clubIds.filter(Boolean)));
  const map = new Map<string, string>();
  if (unique.length === 0) return map;

  const { data, error } = await ctx.userClient
    .from('clubs')
    .select('id, name')
    .eq('tenant_id', ctx.tenantId)
    .in('id', unique);
  if (error) throw mapDbError(error);
  for (const c of (data ?? []) as { id: string; name: string }[]) {
    map.set(c.id, c.name);
  }
  return map;
}

async function toAssigneeDtos(ctx: RequestContext, rows: AssigneeRow[]): Promise<AssigneeDto[]> {
  if (rows.length === 0) return [];
  const ids = rows.flatMap((r) => (r.reviewed_by ? [r.student_id, r.reviewed_by] : [r.student_id]));
  const names = await lookupNames(ctx, ids);
  return rows.map((r) => ({
    id: r.id,
    activityId: r.activity_id,
    studentId: r.student_id,
    studentName: names.get(r.student_id) ?? 'Former member',
    status: r.status,
    studentNote: r.student_note,
    achievement: r.achievement,
    hours: r.hours === null ? null : Number(r.hours),
    submittedAt: r.submitted_at,
    reviewedBy: r.reviewed_by,
    reviewerName: r.reviewed_by ? (names.get(r.reviewed_by) ?? 'Former member') : null,
    reviewedAt: r.reviewed_at,
    reviewerNote: r.reviewer_note,
    logEntryId: r.log_entry_id,
  }));
}

async function enrichStaffActivities(
  ctx: RequestContext,
  rows: AssignedActivityRow[]
): Promise<AssignedActivityDto[]> {
  if (rows.length === 0) return [];

  const actIds = rows.map((r) => r.id);
  const clubIds = rows.map((r) => r.club_id).filter((id): id is string => Boolean(id));
  const assignerIds = rows.map((r) => r.assigned_by);

  const [assigneesRes, clubNames, names, coordClubs] = await Promise.all([
    ctx.userClient
      .from('activity_assignees')
      .select('activity_id, status')
      .eq('tenant_id', ctx.tenantId)
      .in('activity_id', actIds),
    fetchClubNames(ctx, clubIds),
    lookupNames(ctx, assignerIds),
    ctx.role === 'faculty' ? listCoordinatedClubIds(ctx) : Promise.resolve(new Set<string>()),
  ]);

  if (assigneesRes.error) throw mapDbError(assigneesRes.error);

  const countMap = new Map<string, AssigneeCounts>();
  for (const a of (assigneesRes.data ?? []) as Array<{
    activity_id: string;
    status: AssigneeStatus;
  }>) {
    const c = countMap.get(a.activity_id) ?? emptyCounts();
    bumpCount(c, a.status);
    countMap.set(a.activity_id, c);
  }

  return rows.map((r) => {
    const canManage =
      ctx.role === 'hod' ||
      ctx.role === 'institution_admin' ||
      r.assigned_by === ctx.userId ||
      (r.club_id !== null && coordClubs.has(r.club_id));

    return {
      id: r.id,
      title: r.title,
      activityType: r.activity_type,
      description: r.description,
      activityDate: r.activity_date,
      dueDate: r.due_date,
      maxHours: r.max_hours === null ? null : Number(r.max_hours),
      clubId: r.club_id,
      clubName: r.club_id ? (clubNames.get(r.club_id) ?? null) : null,
      assignedBy: r.assigned_by,
      assignedByName: names.get(r.assigned_by) ?? 'Former member',
      status: r.status,
      counts: countMap.get(r.id) ?? emptyCounts(),
      canManage,
      createdAt: r.created_at,
    };
  });
}

export async function listMyAssignedActivities(
  ctx: RequestContext,
  query: ListAssignedQuery
): Promise<{
  data: StudentAssignedItemDto[];
  meta: { page: number; pageSize: number; total: number };
}> {
  const { page, pageSize } = query;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let q = ctx.userClient
    .from('assigned_activities')
    .select(ACTIVITY_COLUMNS, { count: 'exact' })
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null);

  if (query.status !== 'all') q = q.eq('status', query.status);
  if (query.type !== 'all') q = q.eq('activity_type', query.type);
  if (query.search) q = q.ilike('title', `%${query.search}%`);

  const {
    data: acts,
    error: actErr,
    count,
  } = await q
    .order('activity_date', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (actErr) throw mapDbError(actErr);
  const actRows = (acts ?? []) as AssignedActivityRow[];
  if (actRows.length === 0) {
    return { data: [], meta: { page, pageSize, total: count ?? 0 } };
  }

  const actIds = actRows.map((a) => a.id);
  const { data: assignees, error: aaErr } = await ctx.userClient
    .from('activity_assignees')
    .select(ASSIGNEE_COLUMNS)
    .eq('tenant_id', ctx.tenantId)
    .eq('student_id', ctx.userId)
    .in('activity_id', actIds);

  if (aaErr) throw mapDbError(aaErr);

  const assigneeByAct = new Map<string, AssigneeRow>();
  for (const row of (assignees ?? []) as AssigneeRow[]) {
    assigneeByAct.set(row.activity_id, row);
  }

  const clubIds = actRows.map((a) => a.club_id).filter((id): id is string => Boolean(id));
  const peopleIds = actRows.flatMap((a) => {
    const aa = assigneeByAct.get(a.id);
    return aa?.reviewed_by ? [a.assigned_by, aa.reviewed_by] : [a.assigned_by];
  });

  const [clubNames, names] = await Promise.all([
    fetchClubNames(ctx, clubIds),
    lookupNames(ctx, peopleIds),
  ]);

  const items: StudentAssignedItemDto[] = [];
  for (const act of actRows) {
    const aa = assigneeByAct.get(act.id);
    if (!aa) continue;
    items.push({
      id: aa.id,
      activityId: act.id,
      studentId: aa.student_id,
      studentName: '',
      status: aa.status,
      studentNote: aa.student_note,
      achievement: aa.achievement,
      hours: aa.hours === null ? null : Number(aa.hours),
      submittedAt: aa.submitted_at,
      reviewedBy: aa.reviewed_by,
      reviewerName: aa.reviewed_by ? (names.get(aa.reviewed_by) ?? 'Former member') : null,
      reviewedAt: aa.reviewed_at,
      reviewerNote: aa.reviewer_note,
      logEntryId: aa.log_entry_id,
      title: act.title,
      activityType: act.activity_type,
      description: act.description,
      activityDate: act.activity_date,
      dueDate: act.due_date,
      maxHours: act.max_hours === null ? null : Number(act.max_hours),
      clubId: act.club_id,
      clubName: act.club_id ? (clubNames.get(act.club_id) ?? null) : null,
      assignedBy: act.assigned_by,
      assignedByName: names.get(act.assigned_by) ?? 'Former member',
      activityStatus: act.status,
    });
  }

  return { data: items, meta: { page, pageSize, total: count ?? 0 } };
}

export async function listStaffAssignedActivities(
  ctx: RequestContext,
  query: ListAssignedQuery
): Promise<{
  data: AssignedActivityDto[];
  meta: { page: number; pageSize: number; total: number };
}> {
  const { scope, page, pageSize } = query;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let q = ctx.userClient
    .from('assigned_activities')
    .select(ACTIVITY_COLUMNS, { count: 'exact' })
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null);

  if (scope === 'created') q = q.eq('assigned_by', ctx.userId);
  if (query.status !== 'all') q = q.eq('status', query.status);
  if (query.type !== 'all') q = q.eq('activity_type', query.type);
  if (query.search) q = q.ilike('title', `%${query.search}%`);

  const { data, error, count } = await q
    .order('activity_date', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) throw mapDbError(error);
  return {
    data: await enrichStaffActivities(ctx, (data ?? []) as AssignedActivityRow[]),
    meta: { page, pageSize, total: count ?? 0 },
  };
}

export async function getAssignedActivityDetail(
  ctx: RequestContext,
  id: string
): Promise<AssignedActivityDetailDto> {
  const { data: act, error } = await ctx.userClient
    .from('assigned_activities')
    .select(ACTIVITY_COLUMNS)
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .maybeSingle();

  if (error) throw mapDbError(error);
  if (!act) throw new ApiError(404, 'ACTIVITY_NOT_FOUND', 'Assigned activity not found.');

  const { data: assigneeRows, error: aaErr } = await ctx.userClient
    .from('activity_assignees')
    .select(ASSIGNEE_COLUMNS)
    .eq('tenant_id', ctx.tenantId)
    .eq('activity_id', id)
    .order('created_at', { ascending: true });

  if (aaErr) throw mapDbError(aaErr);
  const rows = (assigneeRows ?? []) as AssigneeRow[];

  if (ctx.role === 'student' && rows.length === 0) {
    throw new ApiError(404, 'ACTIVITY_NOT_FOUND', 'Assigned activity not found.');
  }

  const [enriched, assignees] = await Promise.all([
    enrichStaffActivities(ctx, [act as AssignedActivityRow]),
    toAssigneeDtos(ctx, rows),
  ]);

  return {
    ...enriched[0],
    assignees,
  };
}

export async function listAssignableStudents(
  ctx: RequestContext,
  search?: string
): Promise<Array<{ id: string; fullName: string }>> {
  let q = ctx.userClient
    .from('people')
    .select('id, full_name')
    .eq('role', 'student')
    .order('full_name', { ascending: true });

  if (search) q = q.ilike('full_name', `%${search}%`);

  const { data, error } = await q;
  if (error) throw error;

  return ((data ?? []) as { id: string; full_name: string }[]).map((p) => ({
    id: p.id,
    fullName: p.full_name,
  }));
}

export async function createAssignedActivity(
  ctx: RequestContext,
  input: CreateAssignedActivityInput
): Promise<{ activityId: string; assignedCount: number }> {
  const targetClubId = input.target.type === 'club' ? input.target.clubId : (input.clubId ?? null);

  const { data, error } = await ctx.userClient.rpc('create_assigned_activity', {
    p_title: input.title,
    p_activity_type: input.activityType,
    p_description: input.description ?? null,
    p_activity_date: input.activityDate,
    p_due_date: input.dueDate ?? null,
    p_max_hours: input.maxHours ?? null,
    p_club_id: targetClubId,
    p_target: input.target.type,
    p_student_ids: input.target.type === 'students' ? input.target.studentIds : [],
  });

  if (error) throw mapDbError(error);
  const rows = (Array.isArray(data) ? data : data ? [data] : []) as Array<{
    activity_id: string;
    assigned_count: number;
  }>;
  if (rows.length === 0) {
    throw new ApiError(500, 'INTERNAL_ERROR', 'Failed to create assigned activity.');
  }
  return {
    activityId: rows[0].activity_id,
    assignedCount: Number(rows[0].assigned_count),
  };
}

export async function updateAssignedActivity(
  ctx: RequestContext,
  id: string,
  input: UpdateAssignedActivityInput
): Promise<AssignedActivityDto> {
  const patch: Record<string, unknown> = {};
  if (input.title !== undefined) patch.title = input.title;
  if (input.description !== undefined) patch.description = input.description;
  if (input.activityDate !== undefined) patch.activity_date = input.activityDate;
  if (input.dueDate !== undefined) patch.due_date = input.dueDate;
  if (input.maxHours !== undefined) patch.max_hours = input.maxHours;
  if (input.status !== undefined) patch.status = input.status;

  const { data, error } = await ctx.userClient
    .from('assigned_activities')
    .update(patch)
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .select(ACTIVITY_COLUMNS)
    .maybeSingle();

  if (error) throw mapDbError(error);
  if (!data) throw new ApiError(404, 'ACTIVITY_NOT_FOUND', 'Assigned activity not found.');
  const [dto] = await enrichStaffActivities(ctx, [data as AssignedActivityRow]);
  return dto;
}

export async function addActivityAssignees(
  ctx: RequestContext,
  activityId: string,
  target: ActivityTargetInput
): Promise<{ addedCount: number }> {
  const { data, error } = await ctx.userClient.rpc('add_activity_assignees', {
    p_activity_id: activityId,
    p_target: target.type,
    p_student_ids: target.type === 'students' ? target.studentIds : [],
    p_club_id: target.type === 'club' ? target.clubId : null,
  });

  if (error) throw mapDbError(error);
  return { addedCount: Number(data ?? 0) };
}

export async function removeActivityAssignee(
  ctx: RequestContext,
  assigneeId: string
): Promise<{ id: string }> {
  const { error } = await ctx.userClient.rpc('remove_activity_assignee', {
    p_assignee_id: assigneeId,
  });

  if (error) throw mapDbError(error);
  return { id: assigneeId };
}

export async function submitAssignedActivity(
  ctx: RequestContext,
  assigneeId: string,
  input: SubmitAssignedInput
): Promise<AssigneeDto> {
  const { data, error } = await ctx.userClient.rpc('submit_assigned_activity', {
    p_assignee_id: assigneeId,
    p_note: input.note ?? null,
    p_achievement: input.achievement ?? null,
    p_hours: input.hours ?? null,
  });

  if (error) throw mapDbError(error);
  const rows = (Array.isArray(data) ? data : data ? [data] : []) as AssigneeRow[];
  if (rows.length === 0) {
    throw new ApiError(404, 'ASSIGNMENT_NOT_FOUND', 'Assigned activity not found.');
  }
  const [dto] = await toAssigneeDtos(ctx, [rows[0]]);
  return dto;
}

export async function reviewAssignedActivity(
  ctx: RequestContext,
  assigneeId: string,
  input: ReviewAssignedInput
): Promise<AssigneeDto> {
  const { data, error } = await ctx.userClient.rpc('review_assigned_activity', {
    p_assignee_id: assigneeId,
    p_outcome: input.outcome,
    p_note: input.note ?? null,
    p_hours: input.hours ?? null,
  });

  if (error) throw mapDbError(error);
  const rows = (Array.isArray(data) ? data : data ? [data] : []) as AssigneeRow[];
  if (rows.length === 0) {
    throw new ApiError(404, 'ASSIGNMENT_NOT_FOUND', 'Assigned activity not found.');
  }
  const [dto] = await toAssigneeDtos(ctx, [rows[0]]);
  return dto;
}

export async function reviewAssignedActivityBulk(
  ctx: RequestContext,
  activityId: string,
  input: ReviewBulkInput
): Promise<{ updatedCount: number }> {
  const { data, error } = await ctx.userClient.rpc('review_assigned_activity_bulk', {
    p_activity_id: activityId,
    p_assignee_ids: input.assigneeIds,
    p_outcome: input.outcome,
    p_note: input.note ?? null,
  });

  if (error) throw mapDbError(error);
  return { updatedCount: Number(data ?? 0) };
}

export async function getAssignedSummary(
  ctx: RequestContext
): Promise<{ toDo: number; submitted: number; completed: number }> {
  const { data, error } = await ctx.userClient
    .from('activity_assignees')
    .select('activity_id, status')
    .eq('tenant_id', ctx.tenantId)
    .eq('student_id', ctx.userId);

  if (error) throw mapDbError(error);
  const rows = (data ?? []) as Array<{ activity_id: string; status: AssigneeStatus }>;
  if (rows.length === 0) return { toDo: 0, submitted: 0, completed: 0 };

  const actIds = Array.from(new Set(rows.map((r) => r.activity_id)));
  const { data: acts, error: actErr } = await ctx.userClient
    .from('assigned_activities')
    .select('id, status')
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .in('id', actIds);

  if (actErr) throw mapDbError(actErr);
  const openActs = new Set(
    ((acts ?? []) as Array<{ id: string; status: AssignedActivityStatus }>)
      .filter((a) => a.status === 'open')
      .map((a) => a.id)
  );
  const activeActs = new Set(((acts ?? []) as Array<{ id: string }>).map((a) => a.id));

  let toDo = 0;
  let submitted = 0;
  let completed = 0;
  for (const r of rows) {
    if (!activeActs.has(r.activity_id)) continue;
    if (r.status === 'assigned' && openActs.has(r.activity_id)) toDo += 1;
    else if (r.status === 'submitted') submitted += 1;
    else if (r.status === 'completed') completed += 1;
  }
  return { toDo, submitted, completed };
}
