import { useCallback, useEffect, useState } from 'react';
import { ClipboardList, Plus } from 'lucide-react';
import { Badge } from '../../../shared/components/Badge';
import { Button } from '../../../shared/components/Button';
import { Card } from '../../../shared/components/Card';
import { EmptyState } from '../../../shared/components/EmptyState';
import { SearchInput } from '../../../shared/components/SearchInput';
import { Select } from '../../../shared/components/Select';
import {
  ASSIGNED_STATUS_BADGE,
  ASSIGNED_TYPE_LABEL,
  ASSIGNED_TYPE_OPTIONS,
  formatDate,
} from '../format';
import {
  listStaffAssignedActivities,
  type AssignedActivity,
  type AssignedActivityStatus,
  type AssignedActivityType,
  type Club,
} from '../studentActivitiesApi';
import { AssignActivityModal } from './AssignActivityModal';
import { AssignedActivityDetailModal } from './AssignedActivityDetailModal';
import { ErrorBanner, ListSkeleton, SectionHeading, StatusBadge } from './ui';

export interface AssignedActivitiesPanelProps {
  defaultScope: 'created' | 'all';
  eligibleClubs: Club[];
  onToast: (message: string) => void;
}

export function AssignedActivitiesPanel({
  defaultScope,
  eligibleClubs,
  onToast,
}: AssignedActivitiesPanelProps) {
  const [scope, setScope] = useState<'created' | 'all'>(defaultScope);
  const [status, setStatus] = useState<AssignedActivityStatus | 'all'>('all');
  const [type, setType] = useState<AssignedActivityType | 'all'>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<AssignedActivity[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [assignOpen, setAssignOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);

  const pageSize = 20;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listStaffAssignedActivities({
        scope,
        status,
        type,
        search: search.trim() || undefined,
        page,
        pageSize,
      });
      setItems(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load assigned activities.');
    } finally {
      setLoading(false);
    }
  }, [scope, status, type, search, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <Card padding="lg">
      <SectionHeading
        title="Assigned activities"
        description="Assign workshops, competitions or drives to students and mark completion."
        actions={
          <>
            <div className="inline-flex rounded-(--radius-control) border border-border bg-surface-2 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setScope('created');
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-[13px] font-medium rounded-[6px] cursor-pointer ${
                  scope === 'created'
                    ? 'bg-terracotta-600 text-nav-text'
                    : 'text-text-2 hover:text-text'
                }`}
              >
                Created by me
              </button>
              <button
                type="button"
                onClick={() => {
                  setScope('all');
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-[13px] font-medium rounded-[6px] cursor-pointer ${
                  scope === 'all'
                    ? 'bg-terracotta-600 text-nav-text'
                    : 'text-text-2 hover:text-text'
                }`}
              >
                All
              </button>
            </div>
            <Button
              size="sm"
              leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
              onClick={() => setAssignOpen(true)}
            >
              Assign activity
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <SearchInput
          aria-label="Search assigned activities"
          placeholder="Search by title"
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
            setStatus(e.target.value as AssignedActivityStatus | 'all');
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'All statuses' },
            { value: 'open', label: 'Open' },
            { value: 'closed', label: 'Closed' },
            { value: 'cancelled', label: 'Cancelled' },
          ]}
        />
        <Select
          aria-label="Filter by activity type"
          value={type}
          onChange={(e) => {
            setType(e.target.value as AssignedActivityType | 'all');
            setPage(1);
          }}
          options={[{ value: 'all', label: 'All types' }, ...ASSIGNED_TYPE_OPTIONS]}
        />
      </div>

      {error ? (
        <ErrorBanner message={error} onRetry={() => void load()} />
      ) : loading ? (
        <ListSkeleton rows={3} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-5 w-5" aria-hidden="true" />}
          title="No assigned activities yet"
          description="Assign an activity to selected students, a club or all students."
          action={
            <Button size="sm" onClick={() => setAssignOpen(true)}>
              Assign activity
            </Button>
          }
        />
      ) : (
        <ul className="divide-y divide-divider">
          {items.map((a) => {
            const totalAssignees =
              a.counts.assigned +
              a.counts.submitted +
              a.counts.completed +
              a.counts.absent +
              a.counts.notCompleted;

            return (
              <li
                key={a.id}
                className="py-4 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[15px] font-semibold text-text">{a.title}</p>
                    <StatusBadge
                      variant={ASSIGNED_STATUS_BADGE[a.status].variant}
                      label={ASSIGNED_STATUS_BADGE[a.status].label}
                    />
                    <Badge variant="neutral">{ASSIGNED_TYPE_LABEL[a.activityType]}</Badge>
                    {a.clubName && <Badge variant="neutral">{a.clubName}</Badge>}
                  </div>
                  <p className="text-[13px] text-text-2 num">
                    {formatDate(a.activityDate)}
                    {a.dueDate ? ` · Due ${formatDate(a.dueDate)}` : ''} · Assigned by{' '}
                    {a.assignedByName}
                  </p>
                  <div className="flex flex-wrap gap-2 text-[12px] text-text-2 num">
                    <span>{totalAssignees} assigned</span>
                    <span>· {a.counts.submitted} submitted</span>
                    <span>· {a.counts.completed} completed</span>
                    {a.counts.absent > 0 && <span>· {a.counts.absent} absent</span>}
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="self-start lg:self-center shrink-0"
                  onClick={() => setDetailId(a.id)}
                >
                  {a.canManage ? 'Open & review' : 'View details'}
                </Button>
              </li>
            );
          })}
        </ul>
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

      <AssignActivityModal
        open={assignOpen}
        eligibleClubs={eligibleClubs}
        onClose={() => setAssignOpen(false)}
        onCreated={(res) => {
          onToast(
            `Assigned activity to ${res.assignedCount} ${res.assignedCount === 1 ? 'student' : 'students'}.`
          );
          void load();
        }}
      />

      <AssignedActivityDetailModal
        activityId={detailId}
        onClose={() => setDetailId(null)}
        onUpdated={(msg) => {
          onToast(msg);
          void load();
        }}
      />
    </Card>
  );
}
