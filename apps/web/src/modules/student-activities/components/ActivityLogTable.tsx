import { useCallback, useEffect, useState } from 'react';
import { Award, Check, X } from 'lucide-react';
import { Button } from '../../../shared/components/Button';
import { Card } from '../../../shared/components/Card';
import { DataTable, type DataTableColumn } from '../../../shared/components/DataTable';
import { EmptyState } from '../../../shared/components/EmptyState';
import { SearchInput } from '../../../shared/components/SearchInput';
import { Select } from '../../../shared/components/Select';
import {
  LOG_CATEGORY_LABEL,
  LOG_CATEGORY_OPTIONS,
  LOG_STATUS_BADGE,
  formatDate,
  formatHours,
} from '../format';
import {
  listActivityLog,
  verifyActivityEntry,
  type ActivityLogEntry,
  type Club,
  type LogCategory,
  type LogStatus,
} from '../studentActivitiesApi';
import { ConfirmModal } from './ConfirmModal';
import { ErrorBanner, ListSkeleton, SectionHeading, StatusBadge } from './ui';

export interface ActivityLogTableProps {
  title: string;
  description?: string;
  scope: 'all' | 'review';
  defaultStatus?: LogStatus | 'all';
  clubs: Club[];
  canReview: boolean;
  externalSearch?: string;
  onSearchChange?: (val: string) => void;
  onVerified?: (message: string) => void;
}

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'verified', label: 'Verified' },
  { value: 'rejected', label: 'Rejected' },
];

export function ActivityLogTable({
  title,
  description,
  scope,
  defaultStatus = 'all',
  clubs,
  canReview,
  externalSearch,
  onSearchChange,
  onVerified,
}: ActivityLogTableProps) {
  const [status, setStatus] = useState<LogStatus | 'all'>(defaultStatus);
  const [category, setCategory] = useState<LogCategory | 'all'>('all');
  const [clubId, setClubId] = useState('');
  const [localSearch, setLocalSearch] = useState('');
  const search = externalSearch !== undefined ? externalSearch : localSearch;
  const setSearch = onSearchChange ?? setLocalSearch;

  const [page, setPage] = useState(1);
  const [entries, setEntries] = useState<ActivityLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState<{
    entry: ActivityLogEntry;
    decision: 'verify' | 'reject';
  } | null>(null);

  const pageSize = 20;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listActivityLog({
        scope,
        status,
        category,
        clubId: clubId || undefined,
        search: search.trim() || undefined,
        page,
        pageSize,
      });
      setEntries(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load student activity log.');
    } finally {
      setLoading(false);
    }
  }, [scope, status, category, clubId, search, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const columns: DataTableColumn<ActivityLogEntry>[] = [
    {
      key: 'student',
      header: 'Student',
      render: (e) => <span className="font-medium text-text">{e.studentName}</span>,
    },
    {
      key: 'title',
      header: 'Activity',
      render: (e) => (
        <div>
          <div className="font-medium text-text">{e.title}</div>
          {e.roleOrPosition && <div className="text-[12px] text-text-2">{e.roleOrPosition}</div>}
          {e.verifierNote && (
            <div className="text-[12px] text-text-2">Note: “{e.verifierNote}”</div>
          )}
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (e) => <span className="text-text-2">{LOG_CATEGORY_LABEL[e.category]}</span>,
    },
    {
      key: 'club',
      header: 'Club',
      render: (e) => <span className="text-text-2">{e.clubName ?? '—'}</span>,
    },
    {
      key: 'date',
      header: 'Date',
      render: (e) => (
        <span className="text-text-2 num whitespace-nowrap">{formatDate(e.activityDate)}</span>
      ),
    },
    {
      key: 'hours',
      header: 'Hours',
      render: (e) => <span className="num">{formatHours(e.hours)}</span>,
    },
    {
      key: 'achievement',
      header: 'Achievement',
      render: (e) => <span className="text-text-2">{e.achievement ?? '—'}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (e) => (
        <StatusBadge
          variant={LOG_STATUS_BADGE[e.status].variant}
          label={LOG_STATUS_BADGE[e.status].label}
        />
      ),
    },
  ];

  if (canReview) {
    columns.push({
      key: 'actions',
      header: '',
      align: 'right',
      render: (e) =>
        e.canVerify ? (
          <div className="flex justify-end gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<X className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => setReviewing({ entry: e, decision: 'reject' })}
            >
              Reject
            </Button>
            <Button
              size="sm"
              leftIcon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => setReviewing({ entry: e, decision: 'verify' })}
            >
              Verify
            </Button>
          </div>
        ) : null,
    });
  }

  return (
    <Card padding="lg">
      <SectionHeading title={title} description={description} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <SearchInput
          aria-label="Search by student name"
          placeholder="Search student name"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          onClear={() => {
            setSearch('');
            setPage(1);
          }}
        />
        <Select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as LogStatus | 'all');
            setPage(1);
          }}
          options={STATUS_OPTIONS}
        />
        <Select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value as LogCategory | 'all');
            setPage(1);
          }}
          options={[{ value: 'all', label: 'All categories' }, ...LOG_CATEGORY_OPTIONS]}
        />
        <Select
          aria-label="Filter by club"
          value={clubId}
          onChange={(e) => {
            setClubId(e.target.value);
            setPage(1);
          }}
          options={[
            { value: '', label: 'All clubs' },
            ...clubs.map((c) => ({ value: c.id, label: c.name })),
          ]}
        />
      </div>

      {error ? (
        <ErrorBanner message={error} onRetry={() => void load()} />
      ) : loading ? (
        <ListSkeleton rows={4} />
      ) : entries.length === 0 ? (
        <EmptyState
          icon={<Award className="h-5 w-5" aria-hidden="true" />}
          title="No activity log entries"
          description="No student activity entries match the selected filters."
        />
      ) : (
        <DataTable columns={columns} rows={entries} getRowKey={(e) => e.id} />
      )}

      {!loading && !error && total > pageSize && (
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

      <ConfirmModal
        open={reviewing !== null}
        title={
          reviewing?.decision === 'reject' ? 'Reject activity entry?' : 'Verify activity entry?'
        }
        description={
          reviewing
            ? `${reviewing.entry.studentName} · ${reviewing.entry.title} (${formatDate(
                reviewing.entry.activityDate
              )})`
            : undefined
        }
        confirmLabel={reviewing?.decision === 'reject' ? 'Reject' : 'Verify'}
        confirmVariant={reviewing?.decision === 'reject' ? 'danger' : 'primary'}
        note={reviewing?.decision === 'reject' ? 'required' : 'optional'}
        noteLabel={reviewing?.decision === 'reject' ? 'Reason for the student' : 'Note (optional)'}
        onClose={() => setReviewing(null)}
        onConfirm={async (note) => {
          if (!reviewing) return;
          await verifyActivityEntry(reviewing.entry.id, reviewing.decision, note || undefined);
          onVerified?.(
            reviewing.decision === 'verify'
              ? `Verified "${reviewing.entry.title}" for ${reviewing.entry.studentName}.`
              : `Rejected "${reviewing.entry.title}".`
          );
          await load();
        }}
      />
    </Card>
  );
}
