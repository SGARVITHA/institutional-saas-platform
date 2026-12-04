import type { RequestContext } from '../../core/auth.js';
import { ApiError } from '../../core/errors.js';
import { mapDbError } from './dbErrors.js';
import {
  daysBetween,
  todayIso,
  type CreateLeaveRequestInput,
  type LeaveStatus,
  type LeaveType,
  type ListLeaveQuery,
} from './facultyWorkflow.schemas.js';
import { lookupNames } from './people.lookup.js';

export interface LeaveRequestRow {
  id: string;
  tenant_id: string;
  faculty_id: string;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  reason: string;
  status: LeaveStatus;
  reviewer_id: string | null;
  reviewer_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface LeaveRequestDto {
  id: string;
  facultyId: string;
  facultyName: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  reviewerId: string | null;
  reviewerName: string | null;
  reviewerNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  canCancel: boolean;
}

export interface LeaveSummaryDto {
  mine: {
    pending: number;
    approvedDaysThisYear: number;
    upcomingApproved: number;
  } | null;
  review: {
    pending: number;
  } | null;
}

const LEAVE_COLUMNS =
  'id, tenant_id, faculty_id, leave_type, start_date, end_date, reason, status, reviewer_id, reviewer_note, reviewed_at, created_at, updated_at';

export function leaveDays(row: Pick<LeaveRequestRow, 'start_date' | 'end_date'>): number {
  return daysBetween(row.start_date, row.end_date) + 1;
}

export function toLeaveDto(
  row: LeaveRequestRow,
  names: Map<string, string>,
  ctx: Pick<RequestContext, 'userId'>,
  today: string = todayIso()
): LeaveRequestDto {
  const isOwner = row.faculty_id === ctx.userId;
  const canCancel =
    isOwner && (row.status === 'pending' || (row.status === 'approved' && row.start_date > today));

  return {
    id: row.id,
    facultyId: row.faculty_id,
    facultyName: names.get(row.faculty_id) ?? 'Former member',
    leaveType: row.leave_type,
    startDate: row.start_date,
    endDate: row.end_date,
    days: leaveDays(row),
    reason: row.reason,
    status: row.status,
    reviewerId: row.reviewer_id,
    reviewerName: row.reviewer_id ? (names.get(row.reviewer_id) ?? 'Former member') : null,
    reviewerNote: row.reviewer_note,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    canCancel,
  };
}

async function withNames(ctx: RequestContext, rows: LeaveRequestRow[]): Promise<LeaveRequestDto[]> {
  const ids = rows.flatMap((r) => (r.reviewer_id ? [r.faculty_id, r.reviewer_id] : [r.faculty_id]));
  const names = await lookupNames(ctx, ids);
  return rows.map((r) => toLeaveDto(r, names, ctx));
}

export async function listLeaveRequests(
  ctx: RequestContext,
  query: ListLeaveQuery
): Promise<{
  data: LeaveRequestDto[];
  meta: { page: number; pageSize: number; total: number };
}> {
  const { scope, page, pageSize } = query;
  const status = query.status ?? (scope === 'review' ? 'pending' : 'all');
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let q = ctx.userClient
    .from('faculty_leave_requests')
    .select(LEAVE_COLUMNS, { count: 'exact' })
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null);

  q = scope === 'mine' ? q.eq('faculty_id', ctx.userId) : q.neq('faculty_id', ctx.userId);
  if (status !== 'all') q = q.eq('status', status);

  // Review queue: oldest leave first (most urgent). Own history: newest first.
  q =
    scope === 'review' && status === 'pending'
      ? q.order('start_date', { ascending: true })
      : q.order('start_date', { ascending: false });

  const { data, error, count } = await q.range(from, to);
  if (error) throw mapDbError(error);

  return {
    data: await withNames(ctx, (data ?? []) as LeaveRequestRow[]),
    meta: { page, pageSize, total: count ?? 0 },
  };
}

export async function getLeaveSummary(ctx: RequestContext): Promise<LeaveSummaryDto> {
  const canApply = ctx.role === 'faculty' || ctx.role === 'hod';
  const canReview = ctx.role === 'hod' || ctx.role === 'institution_admin';
  const today = todayIso();
  const yearStart = `${today.slice(0, 4)}-01-01`;
  const yearEnd = `${today.slice(0, 4)}-12-31`;

  let mine: LeaveSummaryDto['mine'] = null;
  if (canApply) {
    const { data, error } = await ctx.userClient
      .from('faculty_leave_requests')
      .select('status, start_date, end_date')
      .eq('tenant_id', ctx.tenantId)
      .eq('faculty_id', ctx.userId)
      .is('deleted_at', null)
      .in('status', ['pending', 'approved'])
      .gte('end_date', yearStart);
    if (error) throw mapDbError(error);

    const rows = (data ?? []) as Pick<LeaveRequestRow, 'status' | 'start_date' | 'end_date'>[];
    mine = {
      pending: rows.filter((r) => r.status === 'pending').length,
      approvedDaysThisYear: rows
        .filter((r) => r.status === 'approved')
        .reduce((sum, r) => {
          // Count only the part of each leave that falls inside this calendar year.
          const start = r.start_date < yearStart ? yearStart : r.start_date;
          const end = r.end_date > yearEnd ? yearEnd : r.end_date;
          return end >= start ? sum + daysBetween(start, end) + 1 : sum;
        }, 0),
      upcomingApproved: rows.filter((r) => r.status === 'approved' && r.start_date > today).length,
    };
  }

  let review: LeaveSummaryDto['review'] = null;
  if (canReview) {
    const { count, error } = await ctx.userClient
      .from('faculty_leave_requests')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', ctx.tenantId)
      .neq('faculty_id', ctx.userId)
      .eq('status', 'pending')
      .is('deleted_at', null);
    if (error) throw mapDbError(error);
    review = { pending: count ?? 0 };
  }

  return { mine, review };
}

export async function createLeaveRequest(
  ctx: RequestContext,
  input: CreateLeaveRequestInput
): Promise<LeaveRequestDto> {
  const { data, error } = await ctx.userClient
    .from('faculty_leave_requests')
    .insert({
      tenant_id: ctx.tenantId,
      faculty_id: ctx.userId,
      created_by: ctx.userId,
      leave_type: input.leaveType,
      start_date: input.startDate,
      end_date: input.endDate,
      reason: input.reason,
    })
    .select(LEAVE_COLUMNS)
    .single();

  if (error) throw mapDbError(error);
  const [dto] = await withNames(ctx, [data as LeaveRequestRow]);
  return dto;
}

async function firstRow(
  ctx: RequestContext,
  promise: PromiseLike<{ data: unknown; error: unknown }>
): Promise<LeaveRequestDto> {
  const { data, error } = await promise;
  if (error) throw mapDbError(error);
  const rows = (Array.isArray(data) ? data : data ? [data] : []) as LeaveRequestRow[];
  if (rows.length === 0) {
    throw new ApiError(404, 'LEAVE_NOT_FOUND', 'Leave request not found.');
  }
  const [dto] = await withNames(ctx, [rows[0]]);
  return dto;
}

export function cancelLeaveRequest(ctx: RequestContext, id: string): Promise<LeaveRequestDto> {
  return firstRow(ctx, ctx.userClient.rpc('cancel_faculty_leave', { p_request_id: id }));
}

export function reviewLeaveRequest(
  ctx: RequestContext,
  id: string,
  decision: 'approved' | 'rejected',
  note?: string
): Promise<LeaveRequestDto> {
  return firstRow(
    ctx,
    ctx.userClient.rpc('review_faculty_leave', {
      p_request_id: id,
      p_decision: decision,
      p_note: note ?? null,
    })
  );
}
