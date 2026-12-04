import type { BadgeVariant } from '../../shared/components/Badge';
import type {
  AssignedActivityStatus,
  AssignedActivityType,
  AssigneeStatus,
  ClubActivityType,
  ClubCategory,
  ClubStatus,
  LogCategory,
  LogStatus,
  MembershipStatus,
} from './studentActivitiesApi';

export const CLUB_CATEGORY_LABEL: Record<ClubCategory, string> = {
  technical: 'Technical',
  cultural: 'Cultural',
  sports: 'Sports',
  literary: 'Literary',
  social_service: 'Social service',
  professional: 'Professional',
  other: 'Other',
};

export const CLUB_CATEGORY_OPTIONS = (Object.keys(CLUB_CATEGORY_LABEL) as ClubCategory[]).map(
  (v) => ({ value: v, label: CLUB_CATEGORY_LABEL[v] })
);

export const CLUB_STATUS_BADGE: Record<ClubStatus, { label: string; variant: BadgeVariant }> = {
  active: { label: 'Active', variant: 'success' },
  archived: { label: 'Archived', variant: 'neutral' },
};

export const CLUB_ACTIVITY_TYPE_LABEL: Record<ClubActivityType, string> = {
  meeting: 'Meeting',
  workshop: 'Workshop',
  competition: 'Competition',
  event: 'Event',
  outreach: 'Outreach',
  other: 'Other',
};

export const CLUB_ACTIVITY_TYPE_OPTIONS = (
  Object.keys(CLUB_ACTIVITY_TYPE_LABEL) as ClubActivityType[]
).map((v) => ({ value: v, label: CLUB_ACTIVITY_TYPE_LABEL[v] }));

export const LOG_CATEGORY_LABEL: Record<LogCategory, string> = {
  club: 'Club',
  competition: 'Competition',
  volunteering: 'Volunteering',
  sports: 'Sports',
  cultural: 'Cultural',
  technical: 'Technical',
  workshop: 'Workshop',
  other: 'Other',
};

export const LOG_CATEGORY_OPTIONS = (Object.keys(LOG_CATEGORY_LABEL) as LogCategory[]).map((v) => ({
  value: v,
  label: LOG_CATEGORY_LABEL[v],
}));

export const LOG_STATUS_BADGE: Record<LogStatus, { label: string; variant: BadgeVariant }> = {
  pending: { label: 'Pending', variant: 'warning' },
  verified: { label: 'Verified', variant: 'success' },
  rejected: { label: 'Rejected', variant: 'danger' },
};

export const MEMBERSHIP_STATUS_BADGE: Record<
  MembershipStatus,
  { label: string; variant: BadgeVariant }
> = {
  pending: { label: 'Pending', variant: 'warning' },
  active: { label: 'Active', variant: 'success' },
  rejected: { label: 'Rejected', variant: 'danger' },
  left: { label: 'Left', variant: 'neutral' },
  removed: { label: 'Removed', variant: 'neutral' },
};

export const ASSIGNED_TYPE_LABEL: Record<AssignedActivityType, string> = {
  workshop: 'Workshop',
  competition: 'Competition',
  seminar: 'Seminar',
  volunteering: 'Volunteering',
  sports: 'Sports',
  cultural: 'Cultural',
  technical: 'Technical',
  event: 'Event',
  other: 'Other',
};

export const ASSIGNED_TYPE_OPTIONS = (
  Object.keys(ASSIGNED_TYPE_LABEL) as AssignedActivityType[]
).map((v) => ({ value: v, label: ASSIGNED_TYPE_LABEL[v] }));

export const ASSIGNED_STATUS_BADGE: Record<
  AssignedActivityStatus,
  { label: string; variant: BadgeVariant }
> = {
  open: { label: 'Open', variant: 'success' },
  closed: { label: 'Closed', variant: 'neutral' },
  cancelled: { label: 'Cancelled', variant: 'danger' },
};

export const ASSIGNEE_STATUS_BADGE: Record<
  AssigneeStatus,
  { label: string; variant: BadgeVariant }
> = {
  assigned: { label: 'Assigned', variant: 'warning' },
  submitted: { label: 'Submitted', variant: 'terracotta' },
  completed: { label: 'Completed', variant: 'success' },
  absent: { label: 'Absent', variant: 'danger' },
  not_completed: { label: 'Not completed', variant: 'neutral' },
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "04 Dec 2026" from "2026-12-04" without timezone shifts. */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${String(d).padStart(2, '0')} ${MONTHS[m - 1]} ${y}`;
}

/** Today's local date as YYYY-MM-DD. */
export function localTodayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dueUrgency(
  dueDate: string | null,
  today: string = localTodayIso()
): 'overdue' | 'soon' | 'normal' | null {
  if (!dueDate) return null;
  const diffDays = Math.round(
    (Date.parse(`${dueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000
  );
  if (diffDays < 0) return 'overdue';
  if (diffDays <= 3) return 'soon';
  return 'normal';
}

export function formatHours(hours: number | null | undefined): string {
  if (hours === null || hours === undefined) return '—';
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} hrs`;
}

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}
