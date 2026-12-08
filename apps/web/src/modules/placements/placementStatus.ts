import type { BadgeVariant } from '../../shared/components/Badge';
import type { ApplicationStatus, DriveStatus, JobType } from './placementsApi';

export const APPLICATION_STATUS_META: Record<
  ApplicationStatus,
  { label: string; badge: BadgeVariant }
> = {
  applied: { label: 'Applied', badge: 'neutral' },
  shortlisted: { label: 'Shortlisted', badge: 'warning' },
  assessment: { label: 'Assessment', badge: 'warning' },
  interview: { label: 'Interview', badge: 'terracotta' },
  selected: { label: 'Selected', badge: 'success' },
  rejected: { label: 'Rejected', badge: 'danger' },
  withdrawn: { label: 'Withdrawn', badge: 'neutral' },
};

export const DRIVE_STATUS_META: Record<DriveStatus, { label: string; badge: BadgeVariant }> = {
  draft: { label: 'Draft', badge: 'neutral' },
  published: { label: 'Published', badge: 'success' },
  closed: { label: 'Closed', badge: 'warning' },
  archived: { label: 'Archived', badge: 'neutral' },
};

export const JOB_TYPE_LABELS: Record<JobType, string> = {
  full_time: 'Full-Time',
  internship: 'Internship',
  internship_to_ppo: 'Internship + PPO',
};

export const OFFICER_NEXT_STATUSES: Record<ApplicationStatus, ApplicationStatus[]> = {
  applied: ['shortlisted', 'assessment', 'interview', 'selected', 'rejected'],
  shortlisted: ['assessment', 'interview', 'selected', 'rejected'],
  assessment: ['interview', 'selected', 'rejected'],
  interview: ['selected', 'rejected'],
  selected: [],
  rejected: [],
  withdrawn: [],
};

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return 'TBD';
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'TBD';
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

export function fromDatetimeLocalValue(value: string): string | null {
  if (!value) return null;
  const dt = new Date(value);
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
}
