import type { RequestContext } from '../../core/auth.js';
import { ApiError } from '../../core/errors.js';
import { mapDbError } from './dbErrors.js';
import { listCoordinatedClubIds, lookupNames } from './people.lookup.js';
import type {
  CreateActivityLogInput,
  ListActivityLogQuery,
  LogCategory,
  LogStatus,
  UpdateActivityLogInput,
} from './studentActivities.schemas.js';

export interface ActivityLogRow {
  id: string;
  tenant_id: string;
  student_id: string;
  club_id: string | null;
  title: string;
  category: LogCategory;
  activity_date: string;
  role_or_position: string | null;
  achievement: string | null;
  hours: number | null;
  description: string | null;
  status: LogStatus;
  verified_by: string | null;
  verified_at: string | null;
  verifier_note: string | null;
  source: 'self' | 'assigned';
  assignee_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActivityLogDto {
  id: string;
  studentId: string;
  studentName: string;
  clubId: string | null;
  clubName: string | null;
  title: string;
  category: LogCategory;
  activityDate: string;
  roleOrPosition: string | null;
  achievement: string | null;
  hours: number | null;
  description: string | null;
  status: LogStatus;
  verifiedBy: string | null;
  verifierName: string | null;
  verifiedAt: string | null;
  verifierNote: string | null;
  source: 'self' | 'assigned';
  assigneeId: string | null;
  assignedByName: string | null;
  canVerify: boolean;
  createdAt: string;
}

export interface ActivityStatsDto {
  activeClubs: number;
  activeMembers: number;
  pendingRequests: number;
  entriesPending: number;
  entriesVerified: number;
  verifiedHours: number;
  openAssignedActivities: number;
  submissionsToReview: number;
}

export interface StudentLogSummaryDto {
  total: number;
  verified: number;
  pending: number;
  verifiedHours: number;
}

const LOG_COLUMNS =
  'id, tenant_id, student_id, club_id, title, category, activity_date, role_or_position, achievement, hours, description, status, verified_by, verified_at, verifier_note, source, assignee_id, created_at, updated_at';

async function enrichEntries(
  ctx: RequestContext,
  rows: ActivityLogRow[],
  coordinatedClubs?: Set<string>
): Promise<ActivityLogDto[]> {
  if (rows.length === 0) return [];

  const clubIds = Array.from(
    new Set(rows.map((r) => r.club_id).filter((id): id is string => Boolean(id)))
  );
  const assigneeIds = Array.from(
    new Set(rows.map((r) => r.assignee_id).filter((id): id is string => Boolean(id)))
  );

  const [clubRes, assigneeRes, coordSet] = await Promise.all([
    clubIds.length > 0
      ? ctx.userClient
          .from('clubs')
          .select('id, name')
          .eq('tenant_id', ctx.tenantId)
          .in('id', clubIds)
      : Promise.resolve({ data: [], error: null }),
    assigneeIds.length > 0
      ? ctx.userClient
          .from('activity_assignees')
          .select('id, activity_id')
          .eq('tenant_id', ctx.tenantId)
          .in('id', assigneeIds)
      : Promise.resolve({ data: [], error: null }),
    coordinatedClubs !== undefined
      ? Promise.resolve(coordinatedClubs)
      : ctx.role === 'faculty'
        ? listCoordinatedClubIds(ctx)
        : Promise.resolve(new Set<string>()),
  ]);

  if (clubRes.error) throw mapDbError(clubRes.error);
  if (assigneeRes.error) throw mapDbError(assigneeRes.error);

  const clubNames = new Map<string, string>();
  for (const c of (clubRes.data ?? []) as { id: string; name: string }[]) {
    clubNames.set(c.id, c.name);
  }

  const activityByAssignee = new Map<string, string>();
  const actIds = new Set<string>();
  for (const a of (assigneeRes.data ?? []) as { id: string; activity_id: string }[]) {
    activityByAssignee.set(a.id, a.activity_id);
    actIds.add(a.activity_id);
  }

  const assignedByMap = new Map<string, string>();
  if (actIds.size > 0) {
    const { data: acts, error: actErr } = await ctx.userClient
      .from('assigned_activities')
      .select('id, assigned_by')
      .eq('tenant_id', ctx.tenantId)
      .in('id', Array.from(actIds));
    if (actErr) throw mapDbError(actErr);
    for (const act of (acts ?? []) as { id: string; assigned_by: string }[]) {
      assignedByMap.set(act.id, act.assigned_by);
    }
  }

  const peopleIds = rows.flatMap((r) => {
    const ids = [r.student_id];
    if (r.verified_by) ids.push(r.verified_by);
    if (r.assignee_id) {
      const actId = activityByAssignee.get(r.assignee_id);
      const assignerId = actId ? assignedByMap.get(actId) : undefined;
      if (assignerId) ids.push(assignerId);
    }
    return ids;
  });

  const names = await lookupNames(ctx, peopleIds);

  return rows.map((r) => {
    const actId = r.assignee_id ? activityByAssignee.get(r.assignee_id) : undefined;
    const assignerId = actId ? assignedByMap.get(actId) : undefined;
    const canVerify =
      r.status === 'pending' &&
      (ctx.role === 'institution_admin' ||
        ctx.role === 'hod' ||
        (ctx.role === 'faculty' && r.club_id !== null && coordSet.has(r.club_id)));

    return {
      id: r.id,
      studentId: r.student_id,
      studentName: names.get(r.student_id) ?? 'Former member',
      clubId: r.club_id,
      clubName: r.club_id ? (clubNames.get(r.club_id) ?? null) : null,
      title: r.title,
      category: r.category,
      activityDate: r.activity_date,
      roleOrPosition: r.role_or_position,
      achievement: r.achievement,
      hours: r.hours === null ? null : Number(r.hours),
      description: r.description,
      status: r.status,
      verifiedBy: r.verified_by,
      verifierName: r.verified_by ? (names.get(r.verified_by) ?? 'Former member') : null,
      verifiedAt: r.verified_at,
      verifierNote: r.verifier_note,
      source: r.source,
      assigneeId: r.assignee_id,
      assignedByName: assignerId ? (names.get(assignerId) ?? 'Former member') : null,
      canVerify,
      createdAt: r.created_at,
    };
  });
}

export async function listActivityLog(
  ctx: RequestContext,
  query: ListActivityLogQuery
): Promise<{ data: ActivityLogDto[]; meta: { page: number; pageSize: number; total: number } }> {
  const { scope, page, pageSize } = query;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const status =
    scope === 'verified' ? 'verified' : (query.status ?? (scope === 'review' ? 'pending' : 'all'));

  let coordinatedClubs: Set<string> | undefined;
  if (scope === 'review' && ctx.role === 'faculty') {
    coordinatedClubs = await listCoordinatedClubIds(ctx);
    if (coordinatedClubs.size === 0) {
      return { data: [], meta: { page, pageSize, total: 0 } };
    }
  }

  let searchStudentIds: string[] | null = null;
  if (query.search) {
    const { data: matched, error: searchErr } = await ctx.userClient
      .from('people')
      .select('id')
      .eq('role', 'student')
      .ilike('full_name', `%${query.search}%`);
    if (searchErr) throw searchErr;
    searchStudentIds = ((matched ?? []) as { id: string }[]).map((p) => p.id);
    if (searchStudentIds.length === 0) {
      return { data: [], meta: { page, pageSize, total: 0 } };
    }
  }

  let q = ctx.userClient
    .from('student_activity_log')
    .select(LOG_COLUMNS, { count: 'exact' })
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null);

  if (scope === 'mine') q = q.eq('student_id', ctx.userId);
  if (scope === 'review' && coordinatedClubs) {
    q = q.in('club_id', Array.from(coordinatedClubs));
  }
  if (status !== 'all') q = q.eq('status', status);
  if (query.category && query.category !== 'all') q = q.eq('category', query.category);
  if (query.clubId) q = q.eq('club_id', query.clubId);
  if (searchStudentIds) q = q.in('student_id', searchStudentIds);

  const { data, error, count } = await q
    .order('activity_date', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) throw mapDbError(error);

  return {
    data: await enrichEntries(ctx, (data ?? []) as ActivityLogRow[], coordinatedClubs),
    meta: { page, pageSize, total: count ?? 0 },
  };
}

export async function getActivityStats(ctx: RequestContext): Promise<ActivityStatsDto> {
  const [clubsRes, countsRes, logRes, openActRes, subRes] = await Promise.all([
    ctx.userClient
      .from('clubs')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', ctx.tenantId)
      .eq('status', 'active')
      .is('deleted_at', null),
    ctx.userClient.rpc('club_member_counts'),
    ctx.userClient
      .from('student_activity_log')
      .select('status, hours')
      .eq('tenant_id', ctx.tenantId)
      .is('deleted_at', null),
    ctx.userClient
      .from('assigned_activities')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', ctx.tenantId)
      .eq('status', 'open')
      .is('deleted_at', null),
    ctx.userClient
      .from('activity_assignees')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', ctx.tenantId)
      .eq('status', 'submitted'),
  ]);

  if (clubsRes.error) throw mapDbError(clubsRes.error);
  if (countsRes.error) throw mapDbError(countsRes.error);
  if (logRes.error) throw mapDbError(logRes.error);
  if (openActRes.error) throw mapDbError(openActRes.error);
  if (subRes.error) throw mapDbError(subRes.error);

  let activeMembers = 0;
  let pendingRequests = 0;
  for (const row of (countsRes.data ?? []) as Array<{
    active_count: number | string;
    pending_count: number | string;
  }>) {
    activeMembers += Number(row.active_count) || 0;
    pendingRequests += Number(row.pending_count) || 0;
  }

  let entriesPending = 0;
  let entriesVerified = 0;
  let verifiedHours = 0;
  for (const e of (logRes.data ?? []) as Array<{ status: LogStatus; hours: number | null }>) {
    if (e.status === 'pending') entriesPending += 1;
    if (e.status === 'verified') {
      entriesVerified += 1;
      verifiedHours += e.hours ? Number(e.hours) : 0;
    }
  }

  return {
    activeClubs: clubsRes.count ?? 0,
    activeMembers,
    pendingRequests,
    entriesPending,
    entriesVerified,
    verifiedHours: Math.round(verifiedHours * 10) / 10,
    openAssignedActivities: openActRes.count ?? 0,
    submissionsToReview: subRes.count ?? 0,
  };
}

export async function getStudentLogSummary(ctx: RequestContext): Promise<StudentLogSummaryDto> {
  const { data, error } = await ctx.userClient
    .from('student_activity_log')
    .select('status, hours')
    .eq('tenant_id', ctx.tenantId)
    .eq('student_id', ctx.userId)
    .is('deleted_at', null);

  if (error) throw mapDbError(error);

  const rows = (data ?? []) as Array<{ status: LogStatus; hours: number | null }>;
  const verifiedRows = rows.filter((r) => r.status === 'verified');
  const verifiedHours = verifiedRows.reduce((s, r) => s + (r.hours ? Number(r.hours) : 0), 0);

  return {
    total: rows.length,
    verified: verifiedRows.length,
    pending: rows.filter((r) => r.status === 'pending').length,
    verifiedHours: Math.round(verifiedHours * 10) / 10,
  };
}

export async function createActivityEntry(
  ctx: RequestContext,
  input: CreateActivityLogInput
): Promise<ActivityLogDto> {
  const { data, error } = await ctx.userClient
    .from('student_activity_log')
    .insert({
      tenant_id: ctx.tenantId,
      student_id: ctx.userId,
      club_id: input.clubId ?? null,
      title: input.title,
      category: input.category,
      activity_date: input.activityDate,
      role_or_position: input.roleOrPosition ?? null,
      achievement: input.achievement ?? null,
      hours: input.hours ?? null,
      description: input.description ?? null,
    })
    .select(LOG_COLUMNS)
    .single();

  if (error) throw mapDbError(error);
  const [dto] = await enrichEntries(ctx, [data as ActivityLogRow]);
  return dto;
}

export async function updateActivityEntry(
  ctx: RequestContext,
  id: string,
  input: UpdateActivityLogInput
): Promise<ActivityLogDto> {
  const patch: Record<string, unknown> = {};
  if (input.clubId !== undefined) patch.club_id = input.clubId;
  if (input.title !== undefined) patch.title = input.title;
  if (input.category !== undefined) patch.category = input.category;
  if (input.activityDate !== undefined) patch.activity_date = input.activityDate;
  if (input.roleOrPosition !== undefined) patch.role_or_position = input.roleOrPosition;
  if (input.achievement !== undefined) patch.achievement = input.achievement;
  if (input.hours !== undefined) patch.hours = input.hours;
  if (input.description !== undefined) patch.description = input.description;

  const { data, error } = await ctx.userClient
    .from('student_activity_log')
    .update(patch)
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .eq('student_id', ctx.userId)
    .eq('status', 'pending')
    .eq('source', 'self')
    .is('deleted_at', null)
    .select(LOG_COLUMNS)
    .maybeSingle();

  if (error) throw mapDbError(error);
  if (!data) {
    throw new ApiError(404, 'ENTRY_NOT_FOUND', 'Pending activity log entry not found.');
  }
  const [dto] = await enrichEntries(ctx, [data as ActivityLogRow]);
  return dto;
}

export async function removeActivityEntry(
  ctx: RequestContext,
  id: string
): Promise<{ id: string }> {
  const { data, error } = await ctx.userClient
    .from('student_activity_log')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .eq('student_id', ctx.userId)
    .eq('status', 'pending')
    .eq('source', 'self')
    .is('deleted_at', null)
    .select('id')
    .maybeSingle();

  if (error) throw mapDbError(error);
  if (!data) {
    throw new ApiError(404, 'ENTRY_NOT_FOUND', 'Pending activity log entry not found.');
  }
  return { id: (data as { id: string }).id };
}

export async function verifyActivityEntry(
  ctx: RequestContext,
  id: string,
  decision: 'verified' | 'rejected',
  note?: string
): Promise<ActivityLogDto> {
  const { data, error } = await ctx.userClient.rpc('verify_activity_entry', {
    p_entry_id: id,
    p_decision: decision,
    p_note: note ?? null,
  });

  if (error) throw mapDbError(error);
  const rows = (Array.isArray(data) ? data : data ? [data] : []) as ActivityLogRow[];
  if (rows.length === 0) {
    throw new ApiError(404, 'ENTRY_NOT_FOUND', 'Activity log entry not found.');
  }
  const [dto] = await enrichEntries(ctx, [rows[0]]);
  return dto;
}
