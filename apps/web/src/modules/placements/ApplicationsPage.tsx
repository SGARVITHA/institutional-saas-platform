import { useCallback, useEffect, useState } from 'react';
import { Eye, FileText } from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { DataTable, type DataTableColumn } from '../../shared/components/DataTable';
import { EmptyState } from '../../shared/components/EmptyState';
import { FormField } from '../../shared/components/FormField';
import { Modal } from '../../shared/components/Modal';
import { PageHeader } from '../../shared/components/PageHeader';
import { SearchInput } from '../../shared/components/SearchInput';
import { Select } from '../../shared/components/Select';
import { Skeleton } from '../../shared/components/Skeleton';
import { TextInput } from '../../shared/components/TextInput';
import { Toast } from '../../shared/components/Toast';
import { PlacementAdapterNotice } from './PlacementAdapterNotice';
import { usePlacementRole } from './PlacementPathContext';
import {
  getApplicationDetail,
  getPlacementCatalog,
  listApplications,
  listDrives,
  updateApplicationStatus,
  type AcademicCatalog,
  type ApplicationRecord,
  type ApplicationStatus,
  type DriveRecord,
} from './placementsApi';
import {
  APPLICATION_STATUS_META,
  formatDateTime,
  formatShortDate,
  OFFICER_NEXT_STATUSES,
} from './placementStatus';

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'applied', label: 'Applied' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'assessment', label: 'Assessment' },
  { value: 'interview', label: 'Interview' },
  { value: 'selected', label: 'Selected' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'withdrawn', label: 'Withdrawn' },
];

export function ApplicationsPage() {
  const role = usePlacementRole();
  const isOfficer = role === 'placement_officer';

  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [drives, setDrives] = useState<DriveRecord[]>([]);
  const [catalog, setCatalog] = useState<AcademicCatalog | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [driveFilter, setDriveFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; tone: 'success' | 'danger' } | null>(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedApp, setSelectedApp] = useState<ApplicationRecord | null>(null);
  const [nextStatus, setNextStatus] = useState<ApplicationStatus | ''>('');
  const [officerNote, setOfficerNote] = useState('');
  const [offerCtc, setOfferCtc] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const pageSize = 20;

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [appsRes, drivesRes, catalogRes] = await Promise.all([
        listApplications({
          page,
          pageSize,
          driveId: driveFilter || undefined,
          status: statusFilter || undefined,
          department: deptFilter || undefined,
          search: search || undefined,
        }),
        listDrives({ page: 1, pageSize: 100 }),
        getPlacementCatalog(),
      ]);
      setApplications(appsRes.data);
      setTotal(appsRes.meta.total);
      setDrives(drivesRes.data);
      setCatalog(catalogRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load applications.');
    } finally {
      setLoading(false);
    }
  }, [page, driveFilter, statusFilter, deptFilter, search]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  async function openApplicationDetail(app: ApplicationRecord) {
    setDetailOpen(true);
    setDetailLoading(true);
    setSelectedApp(null);
    try {
      const detail = await getApplicationDetail(app.id);
      setSelectedApp(detail);
      const allowed = OFFICER_NEXT_STATUSES[detail.status];
      setNextStatus(allowed[0] ?? '');
      setOfficerNote(detail.officerNote ?? '');
      setOfferCtc(detail.offerCtc ?? detail.packageCtc ?? '');
    } catch (err) {
      setToast({
        title: err instanceof Error ? err.message : 'Unable to load application history.',
        tone: 'danger',
      });
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleStatusUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedApp || !nextStatus) return;
    setUpdatingStatus(true);
    try {
      const updated = await updateApplicationStatus(selectedApp.id, {
        status: nextStatus,
        officerNote: officerNote.trim() || null,
        offerCtc: nextStatus === 'selected' ? offerCtc.trim() || null : null,
      });
      setSelectedApp(updated);
      const allowed = OFFICER_NEXT_STATUSES[updated.status];
      setNextStatus(allowed[0] ?? '');
      setToast({
        title: `${updated.studentName} moved to ${APPLICATION_STATUS_META[updated.status].label}.`,
        tone: 'success',
      });
      await fetchAll();
    } catch (err) {
      setToast({
        title: err instanceof Error ? err.message : 'Failed to update status.',
        tone: 'danger',
      });
    } finally {
      setUpdatingStatus(false);
    }
  }

  const columns: DataTableColumn<ApplicationRecord>[] = [
    {
      key: 'student',
      header: 'Student',
      render: (a) => (
        <div>
          <button
            type="button"
            onClick={() => void openApplicationDetail(a)}
            className="font-semibold text-text hover:text-terracotta-600 text-left cursor-pointer"
          >
            {a.studentName}
          </button>
          <p className="text-[12px] text-text-2 num">
            {a.studentRegNo} · {a.studentDepartment} · {a.studentCgpa.toFixed(2)} CGPA
          </p>
        </div>
      ),
    },
    {
      key: 'drive',
      header: 'Company & Drive',
      render: (a) => (
        <div>
          <p className="font-medium text-text">{a.driveTitle}</p>
          <p className="text-[12px] text-text-2">
            {a.companyName} · {a.packageCtc}
          </p>
        </div>
      ),
    },
    {
      key: 'appliedAt',
      header: 'Applied On',
      render: (a) => <span className="text-text-2 num">{formatShortDate(a.appliedAt)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (a) => (
        <Badge variant={APPLICATION_STATUS_META[a.status].badge} dot>
          {APPLICATION_STATUS_META[a.status].label}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Manage',
      align: 'right',
      render: (a) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void openApplicationDetail(a)}
          leftIcon={<Eye className="h-3.5 w-3.5" />}
        >
          Details
        </Button>
      ),
    },
  ];

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const availableTransitions = selectedApp ? OFFICER_NEXT_STATUSES[selectedApp.status] : [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="CANDIDATE PIPELINE"
        title="Student Applications"
        subtitle="Track student applications across selection stages, review notes, and update outcomes."
      />

      {toast && <Toast title={toast.title} tone={toast.tone} onDismiss={() => setToast(null)} />}
      {error && <Toast title="Error loading applications" description={error} tone="danger" />}
      {catalog && <PlacementAdapterNotice source={catalog.academicDataSource} />}

      <Card padding="md" className="space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <SearchInput
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            onClear={() => {
              setPage(1);
              setSearch('');
            }}
            placeholder="Search student, reg no, company, or role..."
            aria-label="Search applications"
            className="lg:max-w-xs"
          />

          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Filter by drive"
              value={driveFilter}
              onChange={(e) => {
                setPage(1);
                setDriveFilter(e.target.value);
              }}
              options={[
                { value: '', label: 'All drives' },
                ...drives.map((d) => ({ value: d.id, label: `${d.companyName} — ${d.title}` })),
              ]}
              className="w-56"
            />
            <Select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              options={STATUS_FILTER_OPTIONS}
              className="w-40"
            />
            {catalog && (
              <Select
                aria-label="Filter by department"
                value={deptFilter}
                onChange={(e) => {
                  setPage(1);
                  setDeptFilter(e.target.value);
                }}
                options={[
                  { value: '', label: 'All departments' },
                  ...catalog.departments.map((d) => ({ value: d, label: d })),
                ]}
                className="w-40"
              />
            )}
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 py-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : applications.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-5 w-5" />}
            title="No applications match your filters"
            description="Applications submitted by eligible students will appear here for review."
          />
        ) : (
          <>
            <DataTable columns={columns} rows={applications} getRowKey={(a) => a.id} />
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-2 border-t border-border text-[13px] text-text-2">
                <span className="num">
                  Page {page} of {totalPages} ({total} applications)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={selectedApp ? `${selectedApp.studentName} · ${selectedApp.driveTitle}` : 'Application Detail'}
        description={
          selectedApp
            ? `${selectedApp.companyName} · Reg ${selectedApp.studentRegNo} (${selectedApp.studentDepartment})`
            : undefined
        }
        className="max-w-2xl max-h-[90vh] overflow-y-auto"
      >
        {detailLoading || !selectedApp ? (
          <div className="space-y-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[13px]">
              <div className="p-3 rounded-(--radius-control) bg-surface-2 border border-border">
                <p className="text-[11px] text-text-2">Current Status</p>
                <div className="mt-1">
                  <Badge variant={APPLICATION_STATUS_META[selectedApp.status].badge} dot>
                    {APPLICATION_STATUS_META[selectedApp.status].label}
                  </Badge>
                </div>
              </div>
              <div className="p-3 rounded-(--radius-control) bg-surface-2 border border-border">
                <p className="text-[11px] text-text-2">CGPA</p>
                <p className="font-semibold text-text num mt-1">
                  {selectedApp.studentCgpa.toFixed(2)}
                </p>
              </div>
              <div className="p-3 rounded-(--radius-control) bg-surface-2 border border-border">
                <p className="text-[11px] text-text-2">Batch</p>
                <p className="font-semibold text-text num mt-1">{selectedApp.studentBatch}</p>
              </div>
              <div className="p-3 rounded-(--radius-control) bg-surface-2 border border-border">
                <p className="text-[11px] text-text-2">Package</p>
                <p className="font-semibold text-text num mt-1">
                  {selectedApp.offerCtc || selectedApp.packageCtc}
                </p>
              </div>
            </div>

            {selectedApp.studentNote && (
              <div className="p-3 rounded-(--radius-control) bg-ivory border border-border text-[13px]">
                <p className="text-[12px] font-medium text-text-2">Student Note</p>
                <p className="text-text mt-0.5">{selectedApp.studentNote}</p>
              </div>
            )}

            {isOfficer && availableTransitions.length > 0 && (
              <form
                onSubmit={handleStatusUpdate}
                className="p-4 rounded-(--radius-control) border border-border bg-surface-2 space-y-3"
              >
                <h3 className="text-[14px] font-semibold text-text">Advance Application Stage</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormField id="app-next-status" label="Next Status" required>
                    <Select
                      id="app-next-status"
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value as ApplicationStatus)}
                      options={availableTransitions.map((st) => ({
                        value: st,
                        label: APPLICATION_STATUS_META[st].label,
                      }))}
                    />
                  </FormField>

                  {nextStatus === 'selected' && (
                    <FormField id="app-offer-ctc" label="Confirmed Offer CTC">
                      <TextInput
                        id="app-offer-ctc"
                        value={offerCtc}
                        onChange={(e) => setOfferCtc(e.target.value)}
                        placeholder="8.5 LPA"
                      />
                    </FormField>
                  )}
                </div>

                <FormField id="app-officer-note" label="Officer / Panel Remarks">
                  <TextInput
                    id="app-officer-note"
                    value={officerNote}
                    onChange={(e) => setOfficerNote(e.target.value)}
                    placeholder="Interview feedback, shortlist batch, or instructions..."
                  />
                </FormField>

                <div className="flex justify-end">
                  <Button type="submit" size="sm" loading={updatingStatus}>
                    Update Status
                  </Button>
                </div>
              </form>
            )}

            <div className="space-y-2 border-t border-border pt-4">
              <h3 className="text-[14px] font-semibold text-text">Status History</h3>
              {!selectedApp.history || selectedApp.history.length === 0 ? (
                <p className="text-[13px] text-text-2">No status transitions recorded yet.</p>
              ) : (
                <ol className="space-y-2.5">
                  {selectedApp.history.map((h) => (
                    <li
                      key={h.id}
                      className="flex items-start justify-between gap-3 text-[13px] border-l-2 border-champagne-200 pl-3 py-0.5"
                    >
                      <div>
                        <p className="font-medium text-text">
                          {h.fromStatus
                            ? `${APPLICATION_STATUS_META[h.fromStatus].label} → ${APPLICATION_STATUS_META[h.toStatus].label}`
                            : APPLICATION_STATUS_META[h.toStatus].label}
                        </p>
                        {h.note && <p className="text-[12px] text-text-2 mt-0.5">{h.note}</p>}
                        {h.changedByName && (
                          <p className="text-[11px] text-text-2">Updated by {h.changedByName}</p>
                        )}
                      </div>
                      <span className="text-[12px] text-text-2 num shrink-0">
                        {formatDateTime(h.changedAt)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
