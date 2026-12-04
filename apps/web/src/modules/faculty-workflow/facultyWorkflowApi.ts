import { supabase } from '../auth/supabase';

export type LeaveType = 'casual' | 'medical' | 'earned' | 'on_duty' | 'other';
export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface LeaveRequest {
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

export interface LeaveSummary {
  mine: { pending: number; approvedDaysThisYear: number; upcomingApproved: number } | null;
  review: { pending: number } | null;
}

export interface CourseAssignment {
  id: string;
  facultyId: string;
  facultyName: string;
  courseCode: string;
  courseTitle: string;
  section: string;
  academicTerm: string;
  semester: number | null;
  weeklyHours: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TeachingStaffMember {
  id: string;
  fullName: string;
  role: 'faculty' | 'hod';
  courseCount: number;
  weeklyHours: number;
  loadStatus: 'none' | 'balanced' | 'full';
  onLeaveToday: boolean;
}

export interface ListMeta {
  page: number;
  pageSize: number;
  total: number;
}

export interface CourseAssignmentInput {
  facultyId: string;
  courseCode: string;
  courseTitle: string;
  section: string;
  academicTerm: string;
  semester: number | null;
  weeklyHours: number;
  notes: string | null;
}

/** Error carrying the API's error code and field issues, for form messages. */
export class ApiRequestError extends Error {
  readonly code: string;
  readonly status: number;
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, code: string, message: string, fieldErrors: Record<string, string>) {
    super(message);
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Not authenticated.');
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
}

interface ErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: { issues?: Array<{ path?: Array<string | number>; message?: string }> };
  };
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers: await authHeaders() });
  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  if (!res.ok) {
    const body = (json ?? {}) as ErrorBody;
    const fieldErrors: Record<string, string> = {};
    for (const issue of body.error?.details?.issues ?? []) {
      const key = issue.path?.[0];
      if (key !== undefined && issue.message && !fieldErrors[String(key)]) {
        fieldErrors[String(key)] = issue.message;
      }
    }
    throw new ApiRequestError(
      res.status,
      body.error?.code ?? 'REQUEST_FAILED',
      body.error?.message ?? `Request failed (${res.status}).`,
      fieldErrors
    );
  }
  return json as T;
}

function qs(params: Record<string, string | number | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : '';
}

// ---------------------------------------------------------------
// Leave
// ---------------------------------------------------------------

export function listLeaveRequests(params: {
  scope: 'mine' | 'review';
  status?: LeaveStatus | 'all';
  page?: number;
  pageSize?: number;
}): Promise<{ data: LeaveRequest[]; meta: ListMeta }> {
  return call(`/api/leave-requests${qs(params)}`);
}

export async function getLeaveSummary(): Promise<LeaveSummary> {
  return (await call<{ data: LeaveSummary }>('/api/leave-requests/summary')).data;
}

export async function applyForLeave(input: {
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
}): Promise<LeaveRequest> {
  return (
    await call<{ data: LeaveRequest }>('/api/leave-requests', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  ).data;
}

export async function cancelLeave(id: string): Promise<LeaveRequest> {
  return (
    await call<{ data: LeaveRequest }>(`/api/leave-requests/${id}/cancel`, { method: 'POST' })
  ).data;
}

export async function reviewLeave(
  id: string,
  decision: 'approve' | 'reject',
  note?: string
): Promise<LeaveRequest> {
  return (
    await call<{ data: LeaveRequest }>(`/api/leave-requests/${id}/${decision}`, {
      method: 'POST',
      body: JSON.stringify(note ? { note } : {}),
    })
  ).data;
}

// ---------------------------------------------------------------
// Course assignments
// ---------------------------------------------------------------

export function listCourseAssignments(params: {
  scope: 'mine' | 'all';
  facultyId?: string;
  academicTerm?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ data: CourseAssignment[]; meta: ListMeta }> {
  return call(`/api/course-assignments${qs(params)}`);
}

export async function listTeachingStaff(academicTerm?: string): Promise<TeachingStaffMember[]> {
  return (
    await call<{ data: TeachingStaffMember[] }>(
      `/api/course-assignments/teaching-staff${qs({ academicTerm })}`
    )
  ).data;
}

export async function createCourseAssignment(
  input: CourseAssignmentInput
): Promise<CourseAssignment> {
  return (
    await call<{ data: CourseAssignment }>('/api/course-assignments', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  ).data;
}

export async function updateCourseAssignment(
  id: string,
  input: Partial<Omit<CourseAssignmentInput, 'courseCode'>>
): Promise<CourseAssignment> {
  return (
    await call<{ data: CourseAssignment }>(`/api/course-assignments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
  ).data;
}

export async function removeCourseAssignment(id: string): Promise<void> {
  await call(`/api/course-assignments/${id}`, { method: 'DELETE' });
}
