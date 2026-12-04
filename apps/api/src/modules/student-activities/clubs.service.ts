import type { RequestContext } from '../../core/auth.js';
import { ApiError } from '../../core/errors.js';
import { mapDbError } from './dbErrors.js';
import { lookupNames } from './people.lookup.js';
import type {
  ClubActivityType,
  ClubCategory,
  ClubStatus,
  CreateClubActivityInput,
  CreateClubInput,
  JoinPolicy,
  ListClubsQuery,
  ListMembersQuery,
  MemberRole,
  MembershipStatus,
  UpdateClubActivityInput,
  UpdateClubInput,
} from './studentActivities.schemas.js';

export interface ClubRow {
  id: string;
  tenant_id: string;
  name: string;
  category: ClubCategory;
  description: string | null;
  coordinator_id: string | null;
  join_policy: JoinPolicy;
  max_members: number | null;
  status: ClubStatus;
  created_at: string;
  updated_at: string;
}

export interface ClubDto {
  id: string;
  name: string;
  category: ClubCategory;
  description: string | null;
  coordinatorId: string | null;
  coordinatorName: string | null;
  joinPolicy: JoinPolicy;
  maxMembers: number | null;
  status: ClubStatus;
  activeCount: number;
  pendingCount: number;
  myMembership: {
    id: string;
    status: MembershipStatus;
    memberRole: MemberRole;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClubMembershipRow {
  id: string;
  tenant_id: string;
  club_id: string;
  student_id: string;
  member_role: MemberRole;
  status: MembershipStatus;
  requested_at: string;
  decided_at: string | null;
  decided_by: string | null;
  decision_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClubMemberDto {
  id: string;
  clubId: string;
  studentId: string;
  studentName: string;
  memberRole: MemberRole;
  status: MembershipStatus;
  requestedAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
  decidedByName: string | null;
  decisionNote: string | null;
}

export interface ClubActivityRow {
  id: string;
  tenant_id: string;
  club_id: string;
  title: string;
  activity_type: ClubActivityType;
  activity_date: string;
  description: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClubActivityDto {
  id: string;
  clubId: string;
  title: string;
  activityType: ClubActivityType;
  activityDate: string;
  description: string | null;
  createdBy: string | null;
  createdByName: string | null;
  createdAt: string;
}

const CLUB_COLUMNS =
  'id, tenant_id, name, category, description, coordinator_id, join_policy, max_members, status, created_at, updated_at';

const MEMBERSHIP_COLUMNS =
  'id, tenant_id, club_id, student_id, member_role, status, requested_at, decided_at, decided_by, decision_note, created_at, updated_at';

const CLUB_ACTIVITY_COLUMNS =
  'id, tenant_id, club_id, title, activity_type, activity_date, description, created_by, created_at, updated_at';

interface CountRow {
  club_id: string;
  active_count: number | string;
  pending_count: number | string;
}

async function fetchClubCounts(
  ctx: RequestContext
): Promise<Map<string, { active: number; pending: number }>> {
  const { data, error } = await ctx.userClient.rpc('club_member_counts');
  if (error) throw mapDbError(error);
  const map = new Map<string, { active: number; pending: number }>();
  for (const row of (data ?? []) as CountRow[]) {
    map.set(row.club_id, {
      active: Number(row.active_count) || 0,
      pending: Number(row.pending_count) || 0,
    });
  }
  return map;
}

async function fetchMyMemberships(
  ctx: RequestContext
): Promise<Map<string, { id: string; status: MembershipStatus; memberRole: MemberRole }>> {
  const map = new Map<string, { id: string; status: MembershipStatus; memberRole: MemberRole }>();
  if (ctx.role !== 'student') return map;

  const { data, error } = await ctx.userClient
    .from('club_memberships')
    .select('id, club_id, status, member_role')
    .eq('tenant_id', ctx.tenantId)
    .eq('student_id', ctx.userId)
    .in('status', ['pending', 'active']);

  if (error) throw mapDbError(error);
  for (const m of (data ?? []) as Array<{
    id: string;
    club_id: string;
    status: MembershipStatus;
    member_role: MemberRole;
  }>) {
    map.set(m.club_id, { id: m.id, status: m.status, memberRole: m.member_role });
  }
  return map;
}

async function enrichClubs(ctx: RequestContext, rows: ClubRow[]): Promise<ClubDto[]> {
  if (rows.length === 0) return [];
  const coordIds = rows.map((r) => r.coordinator_id).filter((id): id is string => Boolean(id));
  const [names, counts, mine] = await Promise.all([
    lookupNames(ctx, coordIds),
    fetchClubCounts(ctx),
    fetchMyMemberships(ctx),
  ]);

  return rows.map((r) => {
    const c = counts.get(r.id) ?? { active: 0, pending: 0 };
    return {
      id: r.id,
      name: r.name,
      category: r.category,
      description: r.description,
      coordinatorId: r.coordinator_id,
      coordinatorName: r.coordinator_id ? (names.get(r.coordinator_id) ?? 'Former member') : null,
      joinPolicy: r.join_policy,
      maxMembers: r.max_members,
      status: r.status,
      activeCount: c.active,
      pendingCount: c.pending,
      myMembership: mine.get(r.id) ?? null,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  });
}

export async function listClubs(
  ctx: RequestContext,
  query: ListClubsQuery
): Promise<{ data: ClubDto[]; meta: { page: number; pageSize: number; total: number } }> {
  const { page, pageSize } = query;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let mineIds: string[] | null = null;
  if (query.mine === 'true') {
    const mineMap = await fetchMyMemberships(ctx);
    mineIds = Array.from(mineMap.keys());
    if (mineIds.length === 0) {
      return { data: [], meta: { page, pageSize, total: 0 } };
    }
  }

  let q = ctx.userClient
    .from('clubs')
    .select(CLUB_COLUMNS, { count: 'exact' })
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null);

  if (query.status !== 'all') q = q.eq('status', query.status);
  if (query.category && query.category !== 'all') q = q.eq('category', query.category);
  if (query.search) q = q.ilike('name', `%${query.search}%`);
  if (mineIds) q = q.in('id', mineIds);

  const { data, error, count } = await q.order('name', { ascending: true }).range(from, to);
  if (error) throw mapDbError(error);

  return {
    data: await enrichClubs(ctx, (data ?? []) as ClubRow[]),
    meta: { page, pageSize, total: count ?? 0 },
  };
}

export async function listCoordinatedClubs(ctx: RequestContext): Promise<ClubDto[]> {
  const { data, error } = await ctx.userClient
    .from('clubs')
    .select(CLUB_COLUMNS)
    .eq('tenant_id', ctx.tenantId)
    .eq('coordinator_id', ctx.userId)
    .is('deleted_at', null)
    .order('name', { ascending: true });

  if (error) throw mapDbError(error);
  return enrichClubs(ctx, (data ?? []) as ClubRow[]);
}

export async function getClub(ctx: RequestContext, id: string): Promise<ClubDto> {
  const { data, error } = await ctx.userClient
    .from('clubs')
    .select(CLUB_COLUMNS)
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .maybeSingle();

  if (error) throw mapDbError(error);
  if (!data) throw new ApiError(404, 'CLUB_NOT_FOUND', 'Club not found.');
  const [dto] = await enrichClubs(ctx, [data as ClubRow]);
  return dto;
}

export async function createClub(ctx: RequestContext, input: CreateClubInput): Promise<ClubDto> {
  const { data, error } = await ctx.userClient
    .from('clubs')
    .insert({
      tenant_id: ctx.tenantId,
      created_by: ctx.userId,
      name: input.name,
      category: input.category,
      description: input.description ?? null,
      coordinator_id: input.coordinatorId ?? null,
      join_policy: input.joinPolicy,
      max_members: input.maxMembers ?? null,
    })
    .select(CLUB_COLUMNS)
    .single();

  if (error) throw mapDbError(error);
  const [dto] = await enrichClubs(ctx, [data as ClubRow]);
  return dto;
}

export async function updateClub(
  ctx: RequestContext,
  id: string,
  input: UpdateClubInput
): Promise<ClubDto> {
  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.category !== undefined) patch.category = input.category;
  if (input.description !== undefined) patch.description = input.description;
  if (input.coordinatorId !== undefined) patch.coordinator_id = input.coordinatorId;
  if (input.joinPolicy !== undefined) patch.join_policy = input.joinPolicy;
  if (input.maxMembers !== undefined) patch.max_members = input.maxMembers;
  if (input.status !== undefined) patch.status = input.status;

  const { data, error } = await ctx.userClient
    .from('clubs')
    .update(patch)
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .select(CLUB_COLUMNS)
    .maybeSingle();

  if (error) throw mapDbError(error);
  if (!data) throw new ApiError(404, 'CLUB_NOT_FOUND', 'Club not found.');
  const [dto] = await enrichClubs(ctx, [data as ClubRow]);
  return dto;
}

async function toMemberDtos(
  ctx: RequestContext,
  rows: ClubMembershipRow[]
): Promise<ClubMemberDto[]> {
  const ids = rows.flatMap((r) => (r.decided_by ? [r.student_id, r.decided_by] : [r.student_id]));
  const names = await lookupNames(ctx, ids);
  return rows.map((r) => ({
    id: r.id,
    clubId: r.club_id,
    studentId: r.student_id,
    studentName: names.get(r.student_id) ?? 'Former member',
    memberRole: r.member_role,
    status: r.status,
    requestedAt: r.requested_at,
    decidedAt: r.decided_at,
    decidedBy: r.decided_by,
    decidedByName: r.decided_by ? (names.get(r.decided_by) ?? 'Former member') : null,
    decisionNote: r.decision_note,
  }));
}

async function firstMembershipRpc(
  ctx: RequestContext,
  promise: PromiseLike<{ data: unknown; error: unknown }>
): Promise<ClubMemberDto> {
  const { data, error } = await promise;
  if (error) throw mapDbError(error);
  const rows = (Array.isArray(data) ? data : data ? [data] : []) as ClubMembershipRow[];
  if (rows.length === 0) {
    throw new ApiError(404, 'MEMBERSHIP_NOT_FOUND', 'Club membership not found.');
  }
  const [dto] = await toMemberDtos(ctx, [rows[0]]);
  return dto;
}

export function joinClub(ctx: RequestContext, clubId: string): Promise<ClubMemberDto> {
  return firstMembershipRpc(ctx, ctx.userClient.rpc('join_club', { p_club_id: clubId }));
}

export function leaveClub(ctx: RequestContext, clubId: string): Promise<ClubMemberDto> {
  return firstMembershipRpc(ctx, ctx.userClient.rpc('leave_club', { p_club_id: clubId }));
}

export function decideMembership(
  ctx: RequestContext,
  membershipId: string,
  decision: 'approved' | 'rejected',
  note?: string
): Promise<ClubMemberDto> {
  return firstMembershipRpc(
    ctx,
    ctx.userClient.rpc('decide_club_membership', {
      p_membership_id: membershipId,
      p_decision: decision,
      p_note: note ?? null,
    })
  );
}

export function removeClubMember(
  ctx: RequestContext,
  membershipId: string,
  note: string
): Promise<ClubMemberDto> {
  return firstMembershipRpc(
    ctx,
    ctx.userClient.rpc('remove_club_member', {
      p_membership_id: membershipId,
      p_note: note,
    })
  );
}

export function setClubMemberRole(
  ctx: RequestContext,
  membershipId: string,
  memberRole: MemberRole
): Promise<ClubMemberDto> {
  return firstMembershipRpc(
    ctx,
    ctx.userClient.rpc('set_club_member_role', {
      p_membership_id: membershipId,
      p_member_role: memberRole,
    })
  );
}

export async function listClubMembers(
  ctx: RequestContext,
  clubId: string,
  query: ListMembersQuery
): Promise<{ data: ClubMemberDto[]; meta: { page: number; pageSize: number; total: number } }> {
  const { page, pageSize, status } = query;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let q = ctx.userClient
    .from('club_memberships')
    .select(MEMBERSHIP_COLUMNS, { count: 'exact' })
    .eq('tenant_id', ctx.tenantId)
    .eq('club_id', clubId);

  if (status !== 'all') q = q.eq('status', status);

  const { data, error, count } = await q
    .order('status', { ascending: true })
    .order('requested_at', { ascending: false })
    .range(from, to);

  if (error) throw mapDbError(error);
  return {
    data: await toMemberDtos(ctx, (data ?? []) as ClubMembershipRow[]),
    meta: { page, pageSize, total: count ?? 0 },
  };
}

async function toActivityDtos(
  ctx: RequestContext,
  rows: ClubActivityRow[]
): Promise<ClubActivityDto[]> {
  const creatorIds = rows.map((r) => r.created_by).filter((id): id is string => Boolean(id));
  const names = await lookupNames(ctx, creatorIds);
  return rows.map((r) => ({
    id: r.id,
    clubId: r.club_id,
    title: r.title,
    activityType: r.activity_type,
    activityDate: r.activity_date,
    description: r.description,
    createdBy: r.created_by,
    createdByName: r.created_by ? (names.get(r.created_by) ?? 'Former member') : null,
    createdAt: r.created_at,
  }));
}

export async function listClubActivities(
  ctx: RequestContext,
  clubId: string,
  query: { page: number; pageSize: number }
): Promise<{ data: ClubActivityDto[]; meta: { page: number; pageSize: number; total: number } }> {
  const from = (query.page - 1) * query.pageSize;
  const to = from + query.pageSize - 1;

  const { data, error, count } = await ctx.userClient
    .from('club_activities')
    .select(CLUB_ACTIVITY_COLUMNS, { count: 'exact' })
    .eq('tenant_id', ctx.tenantId)
    .eq('club_id', clubId)
    .is('deleted_at', null)
    .order('activity_date', { ascending: false })
    .range(from, to);

  if (error) throw mapDbError(error);
  return {
    data: await toActivityDtos(ctx, (data ?? []) as ClubActivityRow[]),
    meta: { page: query.page, pageSize: query.pageSize, total: count ?? 0 },
  };
}

export async function createClubActivity(
  ctx: RequestContext,
  clubId: string,
  input: CreateClubActivityInput
): Promise<ClubActivityDto> {
  const { data, error } = await ctx.userClient
    .from('club_activities')
    .insert({
      tenant_id: ctx.tenantId,
      club_id: clubId,
      created_by: ctx.userId,
      title: input.title,
      activity_type: input.activityType,
      activity_date: input.activityDate,
      description: input.description ?? null,
    })
    .select(CLUB_ACTIVITY_COLUMNS)
    .single();

  if (error) throw mapDbError(error);
  const [dto] = await toActivityDtos(ctx, [data as ClubActivityRow]);
  return dto;
}

export async function updateClubActivity(
  ctx: RequestContext,
  clubId: string,
  activityId: string,
  input: UpdateClubActivityInput
): Promise<ClubActivityDto> {
  const patch: Record<string, unknown> = {};
  if (input.title !== undefined) patch.title = input.title;
  if (input.activityType !== undefined) patch.activity_type = input.activityType;
  if (input.activityDate !== undefined) patch.activity_date = input.activityDate;
  if (input.description !== undefined) patch.description = input.description;

  const { data, error } = await ctx.userClient
    .from('club_activities')
    .update(patch)
    .eq('id', activityId)
    .eq('club_id', clubId)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .select(CLUB_ACTIVITY_COLUMNS)
    .maybeSingle();

  if (error) throw mapDbError(error);
  if (!data) throw new ApiError(404, 'ACTIVITY_NOT_FOUND', 'Club activity not found.');
  const [dto] = await toActivityDtos(ctx, [data as ClubActivityRow]);
  return dto;
}

export async function removeClubActivity(
  ctx: RequestContext,
  clubId: string,
  activityId: string
): Promise<{ id: string }> {
  const { data, error } = await ctx.userClient
    .from('club_activities')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', activityId)
    .eq('club_id', clubId)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .select('id')
    .maybeSingle();

  if (error) throw mapDbError(error);
  if (!data) throw new ApiError(404, 'ACTIVITY_NOT_FOUND', 'Club activity not found.');
  return { id: (data as { id: string }).id };
}
