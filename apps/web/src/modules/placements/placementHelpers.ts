import type { BadgeVariant } from '../../shared/components/Badge';

export function statusBadgeVariant(value: string): BadgeVariant {
  switch (value) {
    case 'open':
    case 'active':
    case 'selected':
    case 'passed':
    case 'accepted':
    case 'good':
      return 'success';
    case 'super_dream':
    case 'dream':
    case 'shortlisted':
    case 'completed':
      return 'terracotta';
    case 'under_review':
    case 'interview':
    case 'assessment':
    case 'pending':
    case 'closed':
    case 'rescheduled':
    case 'no_show':
      return 'warning';
    case 'rejected':
    case 'failed':
    case 'blacklisted':
    case 'cancelled':
    case 'declined':
    case 'revoked':
    case 'probation':
    case 'archived':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function labelize(value: string): string {
  return value
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatLpa(lpa: number): string {
  return `${lpa.toFixed(2)} LPA`;
}

export function formatStipend(amount?: number | null): string {
  if (!amount) return '—';
  return `₹${amount.toLocaleString('en-IN')}/mo`;
}

export function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function toDateTimeLocal(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

export function buildCsvContent(
  headers: string[],
  rows: Array<Array<string | number>>
): string {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };
  return [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
): void {
  const csv = buildCsvContent(headers, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
