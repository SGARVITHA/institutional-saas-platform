import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, Plus, Trash2, UserCheck, UserX, XCircle } from 'lucide-react';
import { Badge } from '../../../shared/components/Badge';
import { Button } from '../../../shared/components/Button';
import { Checkbox } from '../../../shared/components/Checkbox';
import { DataTable, type DataTableColumn } from '../../../shared/components/DataTable';
import { FormField } from '../../../shared/components/FormField';
import { Modal } from '../../../shared/components/Modal';
import { SearchInput } from '../../../shared/components/SearchInput';
import { Select } from '../../../shared/components/Select';
import { TextInput } from '../../../shared/components/TextInput';
import {
  ASSIGNED_STATUS_BADGE,
  ASSIGNED_TYPE_LABEL,
  ASSIGNEE_STATUS_BADGE,
  formatDate,
  formatHours,
} from '../format';
import {
  addActivityAssignees,
  getAssignedActivityDetail,
  listAssignableStudents,
  removeActivityAssignee,
  reviewAssignedActivity,
  reviewAssignedActivityBulk,
  updateAssignedActivity,
  type AssignedActivityDetail,
  type Assignee,
  type ReviewOutcome,
} from '../studentActivitiesApi';
import { ConfirmModal } from './ConfirmModal';
import { ErrorBanner, FormError, ListSkeleton, StatusBadge, TextArea } from './ui';

export interface AssignedActivityDetailModalProps {
  activityId: string | null;
  onClose: () => void;
  onUpdated: (message: string) => void;
}

export function AssignedActivityDetailModal({
  activityId,
  onClose,
  onUpdated,
}: AssignedActivityDetailModalProps) {
  const [detail, setDetail] = useState<AssignedActivityDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [reviewingRow, setReviewingRow] = useState<Assignee | null>(null);
  const [reviewOutcome, setReviewOutcome] = useState<ReviewOutcome>('completed');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewHours, setReviewHours] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [students, setStudents] = useState<Array<{ id: string; fullName: string }>>([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [addIds, setAddIds] = useState<string[]>([]);
  const [addBusy, setAddBusy] = useState(false);

  const [statusChange, setStatusChange] = useState<'closed' | 'cancelled' | null>(null);

  const load = useCallback(async () => {
    if (!activityId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await getAssignedActivityDetail(activityId);
      setDetail(res);
      setSelectedIds([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load activity details.');
    } finally {
      setLoading(false);
    }
  }, [activityId]);

  useEffect(() => {
    if (activityId) {
      setAddOpen(false);
      setReviewingRow(null);
      void load();
    } else {
      setDetail(null);
    }
  }, [activityId, load]);

  if (!activityId) return null;

  const canManage = detail?.canManage ?? false;
  const reviewableIds = (detail?.assignees ?? [])
    .filter((a) => a.status === 'assigned' || a.status === 'submitted')
    .map((a) => a.id);

  function toggleRow(id: string) {
    if (!reviewableIds.includes(id)) return;
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleBulk(outcome: ReviewOutcome) {
    if (!detail || selectedIds.length === 0 || bulkBusy) return;
    setBulkBusy(true);
    setError(null);
    try {
      const res = await reviewAssignedActivityBulk(detail.id, {
        assigneeIds: selectedIds,
        outcome,
      });
      onUpdated(
        `Updated ${res.updatedCount} student ${res.updatedCount === 1 ? 'record' : 'records'}.`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk update failed.');
    } finally {
      setBulkBusy(false);
    }
  }

  function openRowReview(row: Assignee) {
    setReviewingRow(row);
    setReviewOutcome('completed');
    setReviewNote('');
    setReviewHours(
      row.hours !== null
        ? String(row.hours)
        : detail?.maxHours !== null && detail?.maxHours !== undefined
          ? String(detail.maxHours)
          : ''
    );
    setReviewError(null);
  }

  async function handleRowReviewSubmit(e: FormEvent) {
    e.preventDefault();
    if (!reviewingRow || reviewBusy) return;
    setReviewBusy(true);
    setReviewError(null);
    try {
      await reviewAssignedActivity(reviewingRow.id, {
        outcome: reviewOutcome,
        note: reviewNote.trim() || null,
        hours: reviewHours.trim() ? Number(reviewHours) : null,
      });
      onUpdated(`Marked ${reviewingRow.studentName} as ${reviewOutcome.replace('_', ' ')}.`);
      setReviewingRow(null);
      await load();
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Could not save review.');
    } finally {
      setReviewBusy(false);
    }
  }

  async function openAddStudents() {
    setAddOpen(true);
    setAddIds([]);
    setStudentSearch('');
    try {
      setStudents(await listAssignableStudents());
    } catch {
      setStudents([]);
    }
  }

  async function handleAddSubmit() {
    if (!detail || addIds.length === 0 || addBusy) return;
    setAddBusy(true);
    setError(null);
    try {
      const res = await addActivityAssignees(detail.id, {
        type: 'students',
        studentIds: addIds,
      });
      onUpdated(`Added ${res.addedCount} ${res.addedCount === 1 ? 'student' : 'students'}.`);
      setAddOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add students.');
    } finally {
      setAddBusy(false);
    }
  }

  async function handleRemoveAssignee(row: Assignee) {
    setError(null);
    try {
      await removeActivityAssignee(row.id);
      onUpdated(`Removed ${row.studentName} from this activity.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove student.');
    }
  }

  const columns: DataTableColumn<Assignee>[] = [
    {
      key: 'student',
      header: 'Student',
      render: (r) => <span className="font-medium text-text">{r.studentName}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <StatusBadge
          variant={ASSIGNEE_STATUS_BADGE[r.status].variant}
          label={ASSIGNEE_STATUS_BADGE[r.status].label}
        />
      ),
    },
    {
      key: 'note',
      header: 'Submission / note',
      render: (r) => (
        <div className="max-w-xs space-y-0.5">
          {r.studentNote ? (
            <p className="text-text">{r.studentNote}</p>
          ) : (
            <span className="text-text-2">—</span>
          )}
          {r.reviewerNote && <p className="text-[12px] text-text-2">Review: “{r.reviewerNote}”</p>}
        </div>
      ),
    },
    {
      key: 'achievement',
      header: 'Achievement',
      render: (r) => <span className="text-text-2">{r.achievement ?? '—'}</span>,
    },
    {
      key: 'hours',
      header: 'Hours',
      render: (r) => <span className="num">{formatHours(r.hours)}</span>,
    },
  ];

  if (canManage) {
    columns.push({
      key: 'actions',
      header: '',
      align: 'right',
      render: (r) => {
        const canReviewRow = r.status === 'assigned' || r.status === 'submitted';
        return (
          <div className="flex justify-end gap-1">
            {canReviewRow && (
              <Button variant="secondary" size="sm" onClick={() => openRowReview(r)}>
                Review
              </Button>
            )}
            {r.status === 'assigned' && (
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove ${r.studentName}`}
                onClick={() => void handleRemoveAssignee(r)}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        );
      },
    });
  }

  const existingStudentIds = new Set((detail?.assignees ?? []).map((a) => a.studentId));
  const candidateStudents = students.filter(
    (s) =>
      !existingStudentIds.has(s.id) &&
      (!studentSearch.trim() ||
        s.fullName.toLowerCase().includes(studentSearch.trim().toLowerCase()))
  );

  return (
    <Modal
      open={Boolean(activityId)}
      onClose={onClose}
      title={detail?.title ?? 'Assigned activity'}
      description={
        detail
          ? `${ASSIGNED_TYPE_LABEL[detail.activityType]} · ${formatDate(detail.activityDate)} · Assigned by ${detail.assignedByName}`
          : undefined
      }
      className="max-w-3xl!"
    >
      <div className="space-y-4 max-h-[78vh] overflow-y-auto pr-1">
        {error && <ErrorBanner message={error} onRetry={() => void load()} />}

        {loading ? (
          <ListSkeleton rows={4} />
        ) : detail ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  variant={ASSIGNED_STATUS_BADGE[detail.status].variant}
                  label={ASSIGNED_STATUS_BADGE[detail.status].label}
                />
                {detail.clubName && <Badge variant="neutral">{detail.clubName}</Badge>}
                {detail.dueDate && (
                  <Badge variant="neutral">Due {formatDate(detail.dueDate)}</Badge>
                )}
                {detail.maxHours !== null && (
                  <Badge variant="neutral">Up to {formatHours(detail.maxHours)}</Badge>
                )}
              </div>

              {canManage && detail.status === 'open' && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => void openAddStudents()}
                  >
                    Add students
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => setStatusChange('closed')}>
                    Close
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setStatusChange('cancelled')}>
                    Cancel activity
                  </Button>
                </div>
              )}
            </div>

            {detail.description && (
              <p className="text-[14px] text-text leading-6">{detail.description}</p>
            )}

            {canManage && reviewableIds.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-(--radius-control) border border-border bg-surface-2 px-3 py-2">
                <span className="text-[13px] text-text-2 num">
                  {selectedIds.length} selected for bulk review
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={selectedIds.length === 0}
                    loading={bulkBusy}
                    leftIcon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => void handleBulk('completed')}
                  >
                    Mark completed
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={selectedIds.length === 0}
                    loading={bulkBusy}
                    leftIcon={<UserX className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => void handleBulk('absent')}
                  >
                    Mark absent
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={selectedIds.length === 0}
                    loading={bulkBusy}
                    leftIcon={<XCircle className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => void handleBulk('not_completed')}
                  >
                    Mark not completed
                  </Button>
                </div>
              </div>
            )}

            <DataTable
              columns={columns}
              rows={detail.assignees}
              getRowKey={(r) => r.id}
              selectable={canManage && reviewableIds.length > 0}
              selectedKeys={selectedIds}
              onToggleRow={toggleRow}
              emptyMessage="No students assigned."
            />
          </>
        ) : null}
      </div>

      {/* Per-row review sub-modal */}
      <Modal
        open={reviewingRow !== null}
        onClose={() => setReviewingRow(null)}
        title={reviewingRow ? `Review · ${reviewingRow.studentName}` : 'Review'}
        description={detail?.title}
      >
        <form onSubmit={handleRowReviewSubmit} className="flex flex-col gap-4" noValidate>
          {reviewError && <FormError message={reviewError} />}
          <FormField id="rev-outcome" label="Outcome" required>
            <Select
              id="rev-outcome"
              value={reviewOutcome}
              onChange={(e) => setReviewOutcome(e.target.value as ReviewOutcome)}
              options={[
                { value: 'completed', label: 'Completed (adds verified log entry)' },
                { value: 'absent', label: 'Absent' },
                { value: 'not_completed', label: 'Not completed' },
              ]}
            />
          </FormField>
          {reviewOutcome === 'completed' && (
            <FormField id="rev-hours" label="Verified hours">
              <TextInput
                id="rev-hours"
                type="number"
                inputMode="decimal"
                step="0.5"
                min={0}
                max={500}
                value={reviewHours}
                onChange={(e) => setReviewHours(e.target.value)}
              />
            </FormField>
          )}
          <FormField id="rev-note" label="Note (optional)">
            <TextArea
              id="rev-note"
              value={reviewNote}
              maxLength={500}
              onChange={(e) => setReviewNote(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setReviewingRow(null)}
              disabled={reviewBusy}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              loading={reviewBusy}
              leftIcon={<UserCheck className="h-4 w-4" aria-hidden="true" />}
            >
              Save outcome
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add students sub-modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add students"
        description="Assign additional students to this open activity."
      >
        <div className="space-y-3">
          <SearchInput
            aria-label="Search students"
            placeholder="Search by name"
            value={studentSearch}
            onChange={(e) => setStudentSearch(e.target.value)}
            onClear={() => setStudentSearch('')}
          />
          {candidateStudents.length === 0 ? (
            <p className="text-[13px] text-text-2 py-2">No unassigned students match.</p>
          ) : (
            <div className="max-h-56 overflow-y-auto rounded-(--radius-control) border border-border bg-surface p-2 space-y-1">
              {candidateStudents.map((s) => (
                <div key={s.id} className="px-1 py-1 rounded hover:bg-ivory">
                  <Checkbox
                    id={`add-stu-${s.id}`}
                    label={s.fullName}
                    checked={addIds.includes(s.id)}
                    onChange={() =>
                      setAddIds((prev) =>
                        prev.includes(s.id) ? prev.filter((x) => x !== s.id) : [...prev, s.id]
                      )
                    }
                  />
                </div>
              ))}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)} disabled={addBusy}>
              Cancel
            </Button>
            <Button
              disabled={addIds.length === 0}
              loading={addBusy}
              onClick={() => void handleAddSubmit()}
            >
              Add ({addIds.length})
            </Button>
          </div>
        </div>
      </Modal>

      {/* Close or cancel activity confirm */}
      <ConfirmModal
        open={statusChange !== null}
        title={statusChange === 'closed' ? 'Close this activity?' : 'Cancel this activity?'}
        description="Students will no longer be able to submit or update responses."
        confirmLabel={statusChange === 'closed' ? 'Close activity' : 'Cancel activity'}
        confirmVariant={statusChange === 'cancelled' ? 'danger' : 'primary'}
        onClose={() => setStatusChange(null)}
        onConfirm={async () => {
          if (!detail || !statusChange) return;
          await updateAssignedActivity(detail.id, { status: statusChange });
          onUpdated(statusChange === 'closed' ? 'Activity closed.' : 'Activity cancelled.');
          await load();
        }}
      />
    </Modal>
  );
}
