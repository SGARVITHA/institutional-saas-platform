import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarCheck,
  Check,
  Hourglass,
  Pencil,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { Avatar } from '../../shared/components/Avatar';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { DataTable, type DataTableColumn } from '../../shared/components/DataTable';
import { EmptyState } from '../../shared/components/EmptyState';
import { PageHeader } from '../../shared/components/PageHeader';
import { Select } from '../../shared/components/Select';
import { Tabs } from '../../shared/components/Tabs';
import { Toast } from '../../shared/components/Toast';
import { AssignmentFormModal } from './components/AssignmentFormModal';
import { ConfirmModal } from './components/ConfirmModal';
import {
  ErrorBanner,
  LeaveStatusBadge,
  ListSkeleton,
  SectionHeading,
  StatTile,
} from './components/ui';
import {
  listCourseAssignments,
  listLeaveRequests,
  listTeachingStaff,
  removeCourseAssignment,
  reviewLeave,
  type CourseAssignment,
  type LeaveRequest,
  type LeaveStatus,
  type TeachingStaffMember,
} from './facultyWorkflowApi';
import { LEAVE_TYPE_LABEL, formatDate, formatDateRange, initialsOf, pluralDays } from './format';

type TabId = 'approvals' | 'roster' | 'assignments';
type ReviewFilter = 'pending' | Exclude<LeaveStatus, 'pending'> | 'all';

const REVIEW_FILTERS = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'all', label: 'All requests' },
];

const LOAD_BADGE: Record<
  TeachingStaffMember['loadStatus'],
  { label: string; variant: 'success' | 'warning' | 'neutral' }
> = {
  none: { label: 'No courses', variant: 'neutral' },
  balanced: { label: 'Balanced', variant: 'success' },
  full: { label: 'Full load', variant: 'warning' },
};

export function HodFacultyPage() {
  const [tab, setTab] = useState<TabId>('approvals');
  const [toast, setToast] = useState<string | null>(null);

  // Shared data
  const [staff, setStaff] = useState<TeachingStaffMember[]>([]);
  const [staffLoading, setStaffLoading] = useState(true);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [pendingCount, setPendingCount] = useState<number | null>(null);

  // Approvals
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('pending');
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [leaveLoading, setLeaveLoading] = useState(true);
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState<{
    req: LeaveRequest;
    decision: 'approve' | 'reject';
  } | null>(null);

  // Assignments
  const [assignments, setAssignments] = useState<CourseAssignment[]>([]);
  const [assignLoading, setAssignLoading] = useState(true);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [facultyFilter, setFacultyFilter] = useState('');
  const [termFilter, setTermFilter] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CourseAssignment | null>(null);
  const [toRemove, setToRemove] = useState<CourseAssignment | null>(null);

  const loadStaff = useCallback(async () => {
    setStaffLoading(true);
    setStaffError(null);
    try {
      setStaff(await listTeachingStaff());
    } catch (err) {
      setStaffError(err instanceof Error ? err.message : 'Could not load the faculty roster.');
    } finally {
      setStaffLoading(false);
    }
  }, []);

  const loadPendingCount = useCallback(async () => {
    try {
      const res = await listLeaveRequests({ scope: 'review', status: 'pending', pageSize: 1 });
      setPendingCount(res.meta.total);
    } catch {
      setPendingCount(null);
    }
  }, []);

  const loadLeave = useCallback(async () => {
    setLeaveLoading(true);
    setLeaveError(null);
    try {
      const res = await listLeaveRequests({ scope: 'review', status: reviewFilter, pageSize: 50 });
      setRequests(res.data);
      if (reviewFilter === 'pending') setPendingCount(res.meta.total);
    } catch (err) {
      setLeaveError(err instanceof Error ? err.message : 'Could not load leave requests.');
    } finally {
      setLeaveLoading(false);
    }
  }, [reviewFilter]);

  const loadAssignments = useCallback(async () => {
    setAssignLoading(true);
    setAssignError(null);
    try {
      const res = await listCourseAssignments({ scope: 'all', pageSize: 100 });
      setAssignments(res.data);
    } catch (err) {
      setAssignError(err instanceof Error ? err.message : 'Could not load course assignments.');
    } finally {
      setAssignLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStaff();
    void loadAssignments();
  }, [loadStaff, loadAssignments]);

  useEffect(() => {
    void loadLeave();
  }, [loadLeave]);

  useEffect(() => {
    if (reviewFilter !== 'pending') void loadPendingCount();
  }, [reviewFilter, loadPendingCount]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const terms = useMemo(
    () => Array.from(new Set(assignments.map((a) => a.academicTerm))),
    [assignments]
  );

  const visibleAssignments = useMemo(
    () =>
      assignments.filter(
        (a) =>
          (!facultyFilter || a.facultyId === facultyFilter) &&
          (!termFilter || a.academicTerm === termFilter)
      ),
    [assignments, facultyFilter, termFilter]
  );

  const onLeaveToday = staff.filter((s) => s.onLeaveToday).length;

  const rosterColumns: DataTableColumn<TeachingStaffMember>[] = [
    {
      key: 'name',
      header: 'Faculty member',
      render: (s) => (
        <div className="flex items-center gap-3">
          <Avatar initials={initialsOf(s.fullName)} name={s.fullName} size="sm" tone="champagne" />
          <div>
            <div className="font-medium text-text">{s.fullName}</div>
            <div className="text-[12px] text-text-2">{s.role === 'hod' ? 'HOD' : 'Faculty'}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'courses',
      header: 'Courses',
      render: (s) => <span className="num">{s.courseCount}</span>,
    },
    {
      key: 'hours',
      header: 'Weekly load',
      render: (s) => <span className="num">{s.weeklyHours} hrs</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (s) => (
        <div className="flex flex-wrap gap-1.5">
          <Badge variant={LOAD_BADGE[s.loadStatus].variant}>{LOAD_BADGE[s.loadStatus].label}</Badge>
          {s.onLeaveToday && <Badge variant="neutral">On leave today</Badge>}
        </div>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (s) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setFacultyFilter(s.id);
            setTab('assignments');
          }}
        >
          View courses
        </Button>
      ),
    },
  ];

  const assignmentColumns: DataTableColumn<CourseAssignment>[] = [
    {
      key: 'course',
      header: 'Course',
      render: (a) => (
        <div>
          <div className="font-medium text-text">
            <span className="num">{a.courseCode}</span> · {a.courseTitle}
          </div>
          <div className="text-[12px] text-text-2 num">
            Section {a.section}
            {a.semester ? ` · Semester ${a.semester}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'faculty',
      header: 'Faculty',
      render: (a) => <span className="text-text">{a.facultyName}</span>,
    },
    {
      key: 'term',
      header: 'Term',
      render: (a) => <span className="text-text-2 num">{a.academicTerm}</span>,
    },
    {
      key: 'hours',
      header: 'Hours / week',
      render: (a) => <span className="num">{a.weeklyHours}</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (a) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Edit ${a.courseCode} section ${a.section}`}
            onClick={() => {
              setEditing(a);
              setFormOpen(true);
            }}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Remove ${a.courseCode} section ${a.section}`}
            onClick={() => setToRemove(a)}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  const tabs = [
    {
      id: 'approvals',
      label: pendingCount ? `Leave approvals (${pendingCount})` : 'Leave approvals',
      icon: <CalendarCheck className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'roster',
      label: 'Faculty roster',
      icon: <Users className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: 'assignments',
      label: 'Course assignments',
      icon: <BookOpen className="h-4 w-4" aria-hidden="true" />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Faculty"
        subtitle="Review leave, balance teaching load and assign courses for your department."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            Assign course
          </Button>
        }
      />

      <section aria-label="Faculty summary" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatTile
          label="Pending leave requests"
          value={pendingCount ?? '—'}
          icon={<Hourglass className="h-4 w-4" aria-hidden="true" />}
          loading={pendingCount === null && leaveLoading}
        />
        <StatTile
          label="Faculty on leave today"
          value={onLeaveToday}
          hint={`of ${staff.length} teaching staff`}
          icon={<CalendarCheck className="h-4 w-4" aria-hidden="true" />}
          loading={staffLoading}
        />
        <StatTile
          label="Course assignments"
          value={assignments.length}
          hint={
            terms.length > 0
              ? `Across ${terms.length} ${terms.length === 1 ? 'term' : 'terms'}`
              : undefined
          }
          icon={<BookOpen className="h-4 w-4" aria-hidden="true" />}
          loading={assignLoading}
        />
      </section>

      {toast && <Toast tone="success" title={toast} onDismiss={() => setToast(null)} />}

      <Tabs
        items={tabs}
        activeId={tab}
        onChange={(id) => setTab(id as TabId)}
        ariaLabel="Faculty workflow sections"
        className="overflow-x-auto [&_button]:whitespace-nowrap [&_button]:shrink-0"
      />

      {tab === 'approvals' && (
        <Card padding="lg" role="tabpanel" aria-label="Leave approvals">
          <SectionHeading
            title="Faculty leave requests"
            description="Pending requests are listed by start date, most urgent first."
            actions={
              <Select
                aria-label="Filter leave requests by status"
                value={reviewFilter}
                onChange={(e) => setReviewFilter(e.target.value as ReviewFilter)}
                options={REVIEW_FILTERS}
              />
            }
          />

          {leaveError ? (
            <ErrorBanner message={leaveError} onRetry={() => void loadLeave()} />
          ) : leaveLoading ? (
            <ListSkeleton rows={3} />
          ) : requests.length === 0 ? (
            <EmptyState
              icon={<CalendarCheck className="h-5 w-5" aria-hidden="true" />}
              title={reviewFilter === 'pending' ? 'All caught up' : 'Nothing to show'}
              description={
                reviewFilter === 'pending'
                  ? 'There are no faculty leave requests waiting for your review.'
                  : 'No leave requests match this filter.'
              }
            />
          ) : (
            <ul className="divide-y divide-divider">
              {requests.map((r) => (
                <li
                  key={r.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <Avatar
                      initials={initialsOf(r.facultyName)}
                      name={r.facultyName}
                      size="md"
                      tone="champagne"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[14px] font-semibold text-text">{r.facultyName}</p>
                        {r.status !== 'pending' && <LeaveStatusBadge status={r.status} />}
                      </div>
                      <p className="text-[13px] text-text-2 num">
                        {LEAVE_TYPE_LABEL[r.leaveType]} · {formatDateRange(r.startDate, r.endDate)}{' '}
                        · {pluralDays(r.days)}
                      </p>
                      <p className="text-[14px] text-text break-words">{r.reason}</p>
                      {r.reviewedAt && r.reviewerName && (
                        <p className="text-[12px] text-text-2">
                          {r.reviewerName} · <span className="num">{formatDate(r.reviewedAt)}</span>
                          {r.reviewerNote ? ` · “${r.reviewerNote}”` : ''}
                        </p>
                      )}
                    </div>
                  </div>
                  {r.status === 'pending' && (
                    <div className="flex items-center gap-2 shrink-0 lg:pl-4">
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={<X className="h-3.5 w-3.5" aria-hidden="true" />}
                        onClick={() => setReviewing({ req: r, decision: 'reject' })}
                      >
                        Decline
                      </Button>
                      <Button
                        size="sm"
                        leftIcon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}
                        onClick={() => setReviewing({ req: r, decision: 'approve' })}
                      >
                        Approve
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'roster' && (
        <Card padding="lg" role="tabpanel" aria-label="Faculty roster">
          <SectionHeading
            title="Teaching staff"
            description="Weekly load from course assignments. 16 or more hours shows as full load."
          />
          {staffError ? (
            <ErrorBanner message={staffError} onRetry={() => void loadStaff()} />
          ) : staffLoading ? (
            <ListSkeleton rows={4} />
          ) : staff.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" aria-hidden="true" />}
              title="No teaching staff yet"
              description="Faculty and HODs appear here once the institution admin adds them under People."
            />
          ) : (
            <DataTable columns={rosterColumns} rows={staff} getRowKey={(s) => s.id} />
          )}
        </Card>
      )}

      {tab === 'assignments' && (
        <Card padding="lg" role="tabpanel" aria-label="Course assignments">
          <SectionHeading
            title="Course assignments"
            actions={
              <>
                <Select
                  aria-label="Filter by faculty member"
                  value={facultyFilter}
                  onChange={(e) => setFacultyFilter(e.target.value)}
                  options={[
                    { value: '', label: 'All faculty' },
                    ...staff.map((s) => ({ value: s.id, label: s.fullName })),
                  ]}
                />
                <Select
                  aria-label="Filter by academic term"
                  value={termFilter}
                  onChange={(e) => setTermFilter(e.target.value)}
                  options={[
                    { value: '', label: 'All terms' },
                    ...terms.map((t) => ({ value: t, label: t })),
                  ]}
                />
              </>
            }
          />
          {assignError ? (
            <ErrorBanner message={assignError} onRetry={() => void loadAssignments()} />
          ) : assignLoading ? (
            <ListSkeleton rows={4} />
          ) : assignments.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-5 w-5" aria-hidden="true" />}
              title="No courses assigned yet"
              description="Assign each course section to a faculty member for the term."
              action={
                <Button
                  size="sm"
                  onClick={() => {
                    setEditing(null);
                    setFormOpen(true);
                  }}
                >
                  Assign course
                </Button>
              }
            />
          ) : (
            <DataTable
              columns={assignmentColumns}
              rows={visibleAssignments}
              getRowKey={(a) => a.id}
              emptyMessage="No assignments match these filters."
            />
          )}
        </Card>
      )}

      <ConfirmModal
        open={reviewing !== null}
        title={
          reviewing?.decision === 'reject' ? 'Decline leave request?' : 'Approve leave request?'
        }
        description={
          reviewing
            ? `${reviewing.req.facultyName} · ${LEAVE_TYPE_LABEL[reviewing.req.leaveType]} · ${formatDateRange(
                reviewing.req.startDate,
                reviewing.req.endDate
              )} (${pluralDays(reviewing.req.days)})`
            : undefined
        }
        confirmLabel={reviewing?.decision === 'reject' ? 'Decline' : 'Approve'}
        confirmVariant={reviewing?.decision === 'reject' ? 'danger' : 'primary'}
        note={reviewing?.decision === 'reject' ? 'required' : 'optional'}
        noteLabel={
          reviewing?.decision === 'reject' ? 'Reason for the applicant' : 'Note (optional)'
        }
        onClose={() => setReviewing(null)}
        onConfirm={async (note) => {
          if (!reviewing) return;
          await reviewLeave(reviewing.req.id, reviewing.decision, note || undefined);
          setToast(
            reviewing.decision === 'approve'
              ? `Leave approved for ${reviewing.req.facultyName}.`
              : `Leave declined for ${reviewing.req.facultyName}.`
          );
          await Promise.all([loadLeave(), loadPendingCount(), loadStaff()]);
        }}
      />

      <AssignmentFormModal
        open={formOpen}
        editing={editing}
        staff={staff}
        defaultFacultyId={facultyFilter || undefined}
        onClose={() => setFormOpen(false)}
        onSaved={(a, mode) => {
          setToast(
            mode === 'created'
              ? `${a.courseCode} section ${a.section} assigned to ${a.facultyName}.`
              : `${a.courseCode} section ${a.section} updated.`
          );
          void loadAssignments();
          void loadStaff();
        }}
      />

      <ConfirmModal
        open={toRemove !== null}
        title="Remove this course assignment?"
        description={
          toRemove
            ? `${toRemove.courseCode} · ${toRemove.courseTitle}, section ${toRemove.section} (${toRemove.academicTerm}) taught by ${toRemove.facultyName}.`
            : undefined
        }
        confirmLabel="Remove"
        confirmVariant="danger"
        onClose={() => setToRemove(null)}
        onConfirm={async () => {
          if (!toRemove) return;
          await removeCourseAssignment(toRemove.id);
          setToast(`${toRemove.courseCode} section ${toRemove.section} removed.`);
          await Promise.all([loadAssignments(), loadStaff()]);
        }}
      />
    </div>
  );
}
