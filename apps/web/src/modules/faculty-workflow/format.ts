import type { BadgeVariant } from '../../shared/components/Badge';
import type { LeaveStatus, LeaveType } from './facultyWorkflowApi';

export const LEAVE_TYPE_LABEL: Record<LeaveType, string> = {
  casual: 'Casual leave',
  medical: 'Medical leave',
  earned: 'Earned leave',
  on_duty: 'On duty',
  other: 'Other',
};

export const LEAVE_TYPE_OPTIONS = (Object.keys(LEAVE_TYPE_LABEL) as LeaveType[]).map((v) => ({
  value: v,
  label: LEAVE_TYPE_LABEL[v],
}));

export const LEAVE_STATUS_LABEL: Record<LeaveStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
};

export const LEAVE_STATUS_BADGE: Record<LeaveStatus, BadgeVariant> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  cancelled: 'neutral',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parts(iso: string): { y: number; m: number; d: number } {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return { y, m, d };
}

/** "04 Dec 2026" from "2026-12-04". Timezone-safe: never goes through Date. */
export function formatDate(iso: string): string {
  const { y, m, d } = parts(iso);
  return `${String(d).padStart(2, '0')} ${MONTHS[m - 1]} ${y}`;
}

/** "04–05 Dec 2026", "30 Nov – 02 Dec 2026", "04 Dec 2026". */
export function formatDateRange(start: string, end: string): string {
  if (start === end) return formatDate(start);
  const a = parts(start);
  const b = parts(end);
  const dd = (n: number) => String(n).padStart(2, '0');
  if (a.y === b.y && a.m === b.m) return `${dd(a.d)}–${dd(b.d)} ${MONTHS[b.m - 1]} ${b.y}`;
  if (a.y === b.y) return `${dd(a.d)} ${MONTHS[a.m - 1]} – ${dd(b.d)} ${MONTHS[b.m - 1]} ${b.y}`;
  return `${formatDate(start)} – ${formatDate(end)}`;
}

export function pluralDays(n: number): string {
  return `${n} ${n === 1 ? 'day' : 'days'}`;
}

/** Today's date in the user's local timezone, as YYYY-MM-DD. */
export function localTodayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Inclusive day count between two YYYY-MM-DD dates, or null if invalid. */
export function inclusiveDays(start: string, end: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) return null;
  const ms = Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`);
  if (Number.isNaN(ms)) return null;
  const days = Math.round(ms / 86_400_000) + 1;
  return days >= 1 ? days : null;
}

/**
 * Indian academic year terms: "2026-27 Odd" runs roughly Jul–Dec,
 * "2026-27 Even" Jan–Jun. Used only as the default for new assignments.
 */
export function currentAcademicTerm(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const startYear = month >= 6 ? year : year - 1;
  const half = month >= 6 ? 'Odd' : 'Even';
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')} ${half}`;
}

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}
