import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, CalendarClock, Hourglass, Plus } from 'lucide-react';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { EmptyState } from '../../shared/components/EmptyState';
import { PageHeader } from '../../shared/components/PageHeader';
import { Tabs } from '../../shared/components/Tabs';
import { Toast } from '../../shared/components/Toast';
import { ApplyLeaveModal } from './components/ApplyLeaveModal';
import { ConfirmModal } from './components/ConfirmModal';
import {
  ErrorBanner,
  LeaveStatusBadge,
  ListSkeleton,
  SectionHeading,
  StatTile,
} from './components/ui';
import {
  cancelLeave,
  getLeaveSummary,
  listLeaveRequests,
  type LeaveRequest,
  type LeaveStatus,
  type LeaveSummary,
} from './facultyWorkflowApi';
import { LEAVE_TYPE_LABEL, formatDate, formatDateRange, pluralDays } from './format';

type Filter = LeaveStatus | 'all';

const FILTER_TABS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'cancelled', label: 'Cancelled' },
];

const PAGE_SIZE = 10;

export function FacultyLeavePage() {
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(1);
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<LeaveSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const [toCancel, setToCancel] = useState<LeaveRequest | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, sum] = await Promise.all([
        listLeaveRequests({ scope: 'mine', status: filter, page, pageSize: PAGE_SIZE }),
        getLeaveSummary(),
      ]);
      setRequests(list.data);
      setTotal(list.meta.total);
      setSummary(sum);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your leave requests.');
    } finally {
      setLoading(false);
    }
  }, [filter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const mine = summary?.mine;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave"
        subtitle="Apply for leave, follow its approval and keep your history in one place."
        actions={
          <Button
            onClick={() => setApplyOpen(true)}
            leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            Apply for leave
          </Button>
        }
      />

      <section aria-label="Leave summary" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatTile
          label="Awaiting approval"
          value={mine ? mine.pending : '—'}
          hint="Pending requests"
          icon={<Hourglass className="h-4 w-4" aria-hidden="true" />}
          loading={loading && !summary}
        />
        <StatTile
          label="Approved this year"
          value={mine ? pluralDays(mine.approvedDaysThisYear) : '—'}
          hint="Calendar days, inclusive"
          icon={<CalendarCheck className="h-4 w-4" aria-hidden="true" />}
          loading={loading && !summary}
        />
        <StatTile
          label="Upcoming approved"
          value={mine ? mine.upcomingApproved : '—'}
          hint="Starting after today"
          icon={<CalendarClock className="h-4 w-4" aria-hidden="true" />}
          loading={loading && !summary}
        />
      </section>

      {toast && <Toast tone="success" title={toast} onDismiss={() => setToast(null)} />}

      <Card padding="lg">
        <SectionHeading title="My requests" />
        <Tabs
          items={FILTER_TABS}
          activeId={filter}
          ariaLabel="Filter leave by status"
          onChange={(id) => {
            setFilter(id as Filter);
            setPage(1);
          }}
          className="mb-4 overflow-x-auto [&_button]:whitespace-nowrap [&_button]:shrink-0"
        />

        {error ? (
          <ErrorBanner message={error} onRetry={() => void load()} />
        ) : loading ? (
          <ListSkeleton rows={3} />
        ) : requests.length === 0 ? (
          <EmptyState
            icon={<CalendarCheck className="h-5 w-5" aria-hidden="true" />}
            title={filter === 'all' ? 'No leave requests yet' : `No ${filter} requests`}
            description={
              filter === 'all'
                ? 'When you apply for leave it appears here with its approval status.'
                : 'Try another filter to see the rest of your history.'
            }
            action={
              filter === 'all' ? (
                <Button size="sm" onClick={() => setApplyOpen(true)}>
                  Apply for leave
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="divide-y divide-divider">
            {requests.map((r) => (
              <li
                key={r.id}
                className="py-4 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-start md:justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[14px] font-semibold text-text">
                      {LEAVE_TYPE_LABEL[r.leaveType]}
                    </p>
                    <LeaveStatusBadge status={r.status} />
                  </div>
                  <p className="text-[13px] text-text-2 num">
                    {formatDateRange(r.startDate, r.endDate)} · {pluralDays(r.days)}
                  </p>
                  <p className="text-[14px] text-text break-words">{r.reason}</p>
                  {r.reviewedAt && r.reviewerName && (
                    <p className="text-[13px] text-text-2">
                      {r.status === 'approved' ? 'Approved' : 'Reviewed'} by {r.reviewerName} on{' '}
                      <span className="num">{formatDate(r.reviewedAt)}</span>
                      {r.reviewerNote ? ` · “${r.reviewerNote}”` : ''}
                    </p>
                  )}
                </div>
                {r.canCancel && (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="self-start shrink-0"
                    onClick={() => setToCancel(r)}
                  >
                    Cancel request
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}

        {!loading && !error && total > PAGE_SIZE && (
          <div className="pt-4 mt-4 border-t border-border flex items-center justify-between text-[13px] text-text-2">
            <span className="num">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      <ApplyLeaveModal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        onApplied={() => {
          setToast('Leave request submitted for approval.');
          setFilter('all');
          setPage(1);
          void load();
        }}
      />

      <ConfirmModal
        open={toCancel !== null}
        title="Cancel this leave request?"
        description={
          toCancel
            ? `${LEAVE_TYPE_LABEL[toCancel.leaveType]}, ${formatDateRange(toCancel.startDate, toCancel.endDate)}`
            : undefined
        }
        confirmLabel="Cancel request"
        confirmVariant="danger"
        onClose={() => setToCancel(null)}
        onConfirm={async () => {
          if (!toCancel) return;
          await cancelLeave(toCancel.id);
          setToast('Leave request cancelled.');
          await load();
        }}
      />
    </div>
  );
}
