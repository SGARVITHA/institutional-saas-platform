import { supabase } from '../auth/supabase';

export type ClubCategory =
  'technical' | 'cultural' | 'sports' | 'literary' | 'social_service' | 'professional' | 'other';

export type JoinPolicy = 'open' | 'approval';
export type ClubStatus = 'active' | 'archived';
export type MembershipStatus = 'pending' | 'active' | 'rejected' | 'left' | 'removed';
export type MemberRole = 'member' | 'lead';
export type ClubActivityType =
  'meeting' | 'workshop' | 'competition' | 'event' | 'outreach' | 'other';

export type LogCategory =
  | 'club'
  | 'competition'
  | 'volunteering'
  | 'sports'
  | 'cultural'
  | 'technical'
  | 'workshop'
  | 'other';
export type LogStatus = 'pending' | 'verified' | 'rejected';

export type AssignedActivityType =
  | 'workshop'
  | 'competition'
  | 'seminar'
  | 'volunteering'
  | 'sports'
  | 'cultural'
  | 'technical'
  | 'event'
  | 'other';
export type AssignedActivityStatus = 'open' | 'closed' | 'cancelled';
export type AssigneeStatus = 'assigned' | 'submitted' | 'completed' | 'absent' | 'not_completed';
export type ReviewOutcome = 'completed' | 'absent' | 'not_completed';

export interface ListMeta {
  page: number;
  pageSize: number;
  total: number;
}

export interface Club {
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

export interface ClubMember {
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

export interface ClubActivity {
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

export interface ActivityLogEntry {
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

export interface ActivityStats {
  activeClubs: number;
  activeMembers: number;
  pendingRequests: number;
  entriesPending: number;
  entriesVerified: number;
  verifiedHours: number;
  openAssignedActivities: number;
  submissionsToReview: number;
}

export interface StudentLogSummary {
  total: number;
  verified: number;
  pending: number;
  verifiedHours: number;
}

export interface AssigneeCounts {
  assigned: number;
  submitted: number;
  completed: number;
  absent: number;
  notCompleted: number;
}

export interface AssignedActivity {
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

export interface Assignee {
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

export interface AssignedActivityDetail extends AssignedActivity {
  assignees: Assignee[];
}

export interface StudentAssignedItem extends Assignee {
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

export type ActivityTarget =
  { type: 'students'; studentIds: string[] } | { type: 'club'; clubId: string } | { type: 'all' };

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
// Clubs & memberships
// ---------------------------------------------------------------

export function listClubs(
  params: {
    category?: ClubCategory | 'all';
    status?: ClubStatus | 'all';
    search?: string;
    mine?: boolean;
    page?: number;
    pageSize?: number;
  } = {}
): Promise<{ data: Club[]; meta: ListMeta }> {
  return call(
    `/api/clubs${qs({
      ...params,
      mine: params.mine ? 'true' : undefined,
    })}`
  );
}

export async function listCoordinatedClubs(): Promise<Club[]> {
  return (await call<{ data: Club[] }>('/api/clubs/coordinated')).data;
}

export async function getClub(id: string): Promise<Club> {
  return (await call<{ data: Club }>(`/api/clubs/${id}`)).data;
}

export async function createClub(input: {
  name: string;
  category: ClubCategory;
  description?: string | null;
  coordinatorId?: string | null;
  joinPolicy: JoinPolicy;
  maxMembers?: number | null;
}): Promise<Club> {
  return (
    await call<{ data: Club }>('/api/clubs', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  ).data;
}

export async function updateClub(
  id: string,
  input: Partial<{
    name: string;
    category: ClubCategory;
    description: string | null;
    coordinatorId: string | null;
    joinPolicy: JoinPolicy;
    maxMembers: number | null;
    status: ClubStatus;
  }>
): Promise<Club> {
  return (
    await call<{ data: Club }>(`/api/clubs/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
  ).data;
}

export async function joinClub(id: string): Promise<ClubMember> {
  return (await call<{ data: ClubMember }>(`/api/clubs/${id}/join`, { method: 'POST' })).data;
}

export async function leaveClub(id: string): Promise<ClubMember> {
  return (await call<{ data: ClubMember }>(`/api/clubs/${id}/leave`, { method: 'POST' })).data;
}

export function listClubMembers(
  clubId: string,
  params: { status?: MembershipStatus | 'all'; page?: number; pageSize?: number } = {}
): Promise<{ data: ClubMember[]; meta: ListMeta }> {
  return call(`/api/clubs/${clubId}/members${qs(params)}`);
}

export async function decideMembership(
  membershipId: string,
  decision: 'approve' | 'reject',
  note?: string
): Promise<ClubMember> {
  return (
    await call<{ data: ClubMember }>(`/api/club-memberships/${membershipId}/${decision}`, {
      method: 'POST',
      body: JSON.stringify(note ? { note } : {}),
    })
  ).data;
}

export async function removeClubMember(membershipId: string, note: string): Promise<ClubMember> {
  return (
    await call<{ data: ClubMember }>(`/api/club-memberships/${membershipId}/remove`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    })
  ).data;
}

export async function setClubMemberRole(
  membershipId: string,
  memberRole: MemberRole
): Promise<ClubMember> {
  return (
    await call<{ data: ClubMember }>(`/api/club-memberships/${membershipId}/role`, {
      method: 'POST',
      body: JSON.stringify({ memberRole }),
    })
  ).data;
}

export function listClubActivities(
  clubId: string,
  params: { page?: number; pageSize?: number } = {}
): Promise<{ data: ClubActivity[]; meta: ListMeta }> {
  return call(`/api/clubs/${clubId}/activities${qs(params)}`);
}

export async function createClubActivity(
  clubId: string,
  input: {
    title: string;
    activityType: ClubActivityType;
    activityDate: string;
    description?: string | null;
  }
): Promise<ClubActivity> {
  return (
    await call<{ data: ClubActivity }>(`/api/clubs/${clubId}/activities`, {
      method: 'POST',
      body: JSON.stringify(input),
    })
  ).data;
}

export async function updateClubActivity(
  clubId: string,
  activityId: string,
  input: Partial<{
    title: string;
    activityType: ClubActivityType;
    activityDate: string;
    description: string | null;
  }>
): Promise<ClubActivity> {
  return (
    await call<{ data: ClubActivity }>(`/api/clubs/${clubId}/activities/${activityId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
  ).data;
}

export async function removeClubActivity(clubId: string, activityId: string): Promise<void> {
  await call(`/api/clubs/${clubId}/activities/${activityId}`, { method: 'DELETE' });
}

export async function listCoordinatorCandidates(): Promise<
  Array<{ id: string; fullName: string; role: 'faculty' | 'hod' }>
> {
  const [facRes, hodRes] = await Promise.all([
    call<{ data: Array<{ userId: string | null; fullName: string; role: string }> }>(
      '/api/people?role=faculty&status=active&pageSize=100'
    ),
    call<{ data: Array<{ userId: string | null; fullName: string; role: string }> }>(
      '/api/people?role=hod&status=active&pageSize=100'
    ),
  ]);

  return [...facRes.data, ...hodRes.data]
    .filter((m): m is { userId: string; fullName: string; role: 'faculty' | 'hod' } =>
      Boolean(m.userId)
    )
    .map((m) => ({ id: m.userId, fullName: m.fullName, role: m.role }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

// ---------------------------------------------------------------
// Activity log
// ---------------------------------------------------------------

export function listActivityLog(params: {
  scope: 'mine' | 'all' | 'review' | 'verified';
  status?: LogStatus | 'all';
  category?: LogCategory | 'all';
  clubId?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ data: ActivityLogEntry[]; meta: ListMeta }> {
  return call(`/api/activity-log${qs(params)}`);
}

export async function getActivityStats(): Promise<ActivityStats> {
  return (await call<{ data: ActivityStats }>('/api/activity-log/stats')).data;
}

export async function getStudentLogSummary(): Promise<StudentLogSummary> {
  return (await call<{ data: StudentLogSummary }>('/api/activity-log/summary')).data;
}

export async function createActivityEntry(input: {
  clubId?: string | null;
  title: string;
  category: LogCategory;
  activityDate: string;
  roleOrPosition?: string | null;
  achievement?: string | null;
  hours?: number | null;
  description?: string | null;
}): Promise<ActivityLogEntry> {
  return (
    await call<{ data: ActivityLogEntry }>('/api/activity-log', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  ).data;
}

export async function updateActivityEntry(
  id: string,
  input: Partial<{
    clubId: string | null;
    title: string;
    category: LogCategory;
    activityDate: string;
    roleOrPosition: string | null;
    achievement: string | null;
    hours: number | null;
    description: string | null;
  }>
): Promise<ActivityLogEntry> {
  return (
    await call<{ data: ActivityLogEntry }>(`/api/activity-log/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
  ).data;
}

export async function removeActivityEntry(id: string): Promise<void> {
  await call(`/api/activity-log/${id}`, { method: 'DELETE' });
}

export async function verifyActivityEntry(
  id: string,
  decision: 'verify' | 'reject',
  note?: string
): Promise<ActivityLogEntry> {
  return (
    await call<{ data: ActivityLogEntry }>(`/api/activity-log/${id}/${decision}`, {
      method: 'POST',
      body: JSON.stringify(note ? { note } : {}),
    })
  ).data;
}

// ---------------------------------------------------------------
// Assigned activities
// ---------------------------------------------------------------

export function listMyAssignedActivities(
  params: {
    status?: AssignedActivityStatus | 'all';
    type?: AssignedActivityType | 'all';
    search?: string;
    page?: number;
    pageSize?: number;
  } = {}
): Promise<{ data: StudentAssignedItem[]; meta: ListMeta }> {
  return call(`/api/assigned-activities${qs({ scope: 'mine', ...params })}`);
}

export function listStaffAssignedActivities(params: {
  scope: 'created' | 'all';
  status?: AssignedActivityStatus | 'all';
  type?: AssignedActivityType | 'all';
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ data: AssignedActivity[]; meta: ListMeta }> {
  return call(`/api/assigned-activities${qs(params)}`);
}

export async function getAssignedActivityDetail(id: string): Promise<AssignedActivityDetail> {
  return (await call<{ data: AssignedActivityDetail }>(`/api/assigned-activities/${id}`)).data;
}

export async function listAssignableStudents(
  search?: string
): Promise<Array<{ id: string; fullName: string }>> {
  return (
    await call<{ data: Array<{ id: string; fullName: string }> }>(
      `/api/assigned-activities/students${qs({ search })}`
    )
  ).data;
}

export async function createAssignedActivity(input: {
  title: string;
  activityType: AssignedActivityType;
  description?: string | null;
  activityDate: string;
  dueDate?: string | null;
  maxHours?: number | null;
  clubId?: string | null;
  target: ActivityTarget;
}): Promise<{ activityId: string; assignedCount: number }> {
  return (
    await call<{ data: { activityId: string; assignedCount: number } }>(
      '/api/assigned-activities',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    )
  ).data;
}

export async function updateAssignedActivity(
  id: string,
  input: Partial<{
    title: string;
    description: string | null;
    activityDate: string;
    dueDate: string | null;
    maxHours: number | null;
    status: AssignedActivityStatus;
  }>
): Promise<AssignedActivity> {
  return (
    await call<{ data: AssignedActivity }>(`/api/assigned-activities/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
  ).data;
}

export async function addActivityAssignees(
  activityId: string,
  target: ActivityTarget
): Promise<{ addedCount: number }> {
  return (
    await call<{ data: { addedCount: number } }>(
      `/api/assigned-activities/${activityId}/assignees`,
      {
        method: 'POST',
        body: JSON.stringify({ target }),
      }
    )
  ).data;
}

export async function removeActivityAssignee(assigneeId: string): Promise<void> {
  await call(`/api/assigned-activities/assignees/${assigneeId}`, { method: 'DELETE' });
}

export async function submitAssignedActivity(
  assigneeId: string,
  input: { note?: string | null; achievement?: string | null; hours?: number | null }
): Promise<Assignee> {
  return (
    await call<{ data: Assignee }>(`/api/assigned-activities/assignees/${assigneeId}/submit`, {
      method: 'POST',
      body: JSON.stringify(input),
    })
  ).data;
}

export async function reviewAssignedActivity(
  assigneeId: string,
  input: { outcome: ReviewOutcome; note?: string | null; hours?: number | null }
): Promise<Assignee> {
  return (
    await call<{ data: Assignee }>(`/api/assigned-activities/assignees/${assigneeId}/review`, {
      method: 'POST',
      body: JSON.stringify(input),
    })
  ).data;
}

export async function reviewAssignedActivityBulk(
  activityId: string,
  input: { assigneeIds: string[]; outcome: ReviewOutcome; note?: string | null }
): Promise<{ updatedCount: number }> {
  return (
    await call<{ data: { updatedCount: number } }>(
      `/api/assigned-activities/${activityId}/review-bulk`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    )
  ).data;
}

export async function getAssignedSummary(): Promise<{
  toDo: number;
  submitted: number;
  completed: number;
}> {
  return (
    await call<{ data: { toDo: number; submitted: number; completed: number } }>(
      '/api/assigned-activities/summary'
    )
  ).data;
}
