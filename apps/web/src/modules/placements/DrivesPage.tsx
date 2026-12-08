import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  Briefcase,
  CheckCircle2,
  Eye,
  Lock,
  Pencil,
  Plus,
  Send,
} from 'lucide-react';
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
import { EligibilityRulesEditor } from './EligibilityRulesEditor';
import { usePlacementBasePath } from './PlacementPathContext';
import {
  createDrive,
  getPlacementCatalog,
  listCompanies,
  listDrives,
  transitionDriveStatus,
  updateDrive,
  type AcademicCatalog,
  type CompanyRecord,
  type DrivePayload,
  type DriveRecord,
  type EligibilityRules,
  type JobType,
} from './placementsApi';
import {
  DRIVE_STATUS_META,
  formatShortDate,
  fromDatetimeLocalValue,
  JOB_TYPE_LABELS,
  toDatetimeLocalValue,
} from './placementStatus';

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'closed', label: 'Closed' },
  { value: 'archived', label: 'Archived' },
];

const JOB_TYPE_OPTIONS = [
  { value: '', label: 'All job types' },
  { value: 'full_time', label: 'Full-Time' },
  { value: 'internship', label: 'Internship' },
  { value: 'internship_to_ppo', label: 'Internship + PPO' },
];

const DEFAULT_ELIGIBILITY: EligibilityRules = {
  allowedDepartments: [],
  allowedPrograms: [],
  allowedBatches: [],
  graduationYears: [],
  minCgpa: 6.5,
  maxBacklogs: 0,
  additionalNotes: null,
};

interface DriveFormState {
  companyId: string;
  title: string;
  jobDescription: string;
  jobType: JobType;
  workLocation: string;
  packageCtc: string;
  packageNumeric: string;
  positionsAvailable: string;
  applicationOpenAt: string;
  applicationCloseAt: string;
  driveDate: string;
  interviewDate: string;
  eligibility: EligibilityRules;
}

function buildInitialForm(companyId = ''): DriveFormState {
  const now = new Date();
  const nextWeek = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000);
  const driveDay = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  return {
    companyId,
    title: '',
    jobDescription: '',
    jobType: 'full_time',
    workLocation: '',
    packageCtc: '',
    packageNumeric: '',
    positionsAvailable: '10',
    applicationOpenAt: toDatetimeLocalValue(now.toISOString()),
    applicationCloseAt: toDatetimeLocalValue(nextWeek.toISOString()),
    driveDate: toDatetimeLocalValue(driveDay.toISOString()),
    interviewDate: '',
    eligibility: { ...DEFAULT_ELIGIBILITY },
  };
}

export function DrivesPage() {
  const basePath = usePlacementBasePath();
  const [drives, setDrives] = useState<DriveRecord[]>([]);
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [catalog, setCatalog] = useState<AcademicCatalog | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [jobTypeFilter, setJobTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; tone: 'success' | 'danger' } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDrive, setEditingDrive] = useState<DriveRecord | null>(null);
  const [formState, setFormState] = useState<DriveFormState>(buildInitialForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const pageSize = 20;

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [drivesRes, companiesRes, catalogRes] = await Promise.all([
        listDrives({
          page,
          pageSize,
          search: search || undefined,
          status: statusFilter || undefined,
          jobType: jobTypeFilter || undefined,
        }),
        listCompanies({ page: 1, pageSize: 100, status: 'active' }),
        getPlacementCatalog(),
      ]);
      setDrives(drivesRes.data);
      setTotal(drivesRes.meta.total);
      setCompanies(companiesRes.data);
      setCatalog(catalogRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load placement drives.');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, jobTypeFilter]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  function openCreateModal() {
    setEditingDrive(null);
    setFormState(buildInitialForm(companies[0]?.id ?? ''));
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(drive: DriveRecord) {
    setEditingDrive(drive);
    setFormState({
      companyId: drive.companyId,
      title: drive.title,
      jobDescription: drive.jobDescription,
      jobType: drive.jobType,
      workLocation: drive.workLocation,
      packageCtc: drive.packageCtc,
      packageNumeric: drive.packageNumeric !== null ? String(drive.packageNumeric) : '',
      positionsAvailable: String(drive.positionsAvailable),
      applicationOpenAt: toDatetimeLocalValue(drive.applicationOpenAt),
      applicationCloseAt: toDatetimeLocalValue(drive.applicationCloseAt),
      driveDate: toDatetimeLocalValue(drive.driveDate),
      interviewDate: toDatetimeLocalValue(drive.interviewDate),
      eligibility: drive.eligibility ?? { ...DEFAULT_ELIGIBILITY },
    });
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSaveDrive(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const openIso = fromDatetimeLocalValue(formState.applicationOpenAt);
    const closeIso = fromDatetimeLocalValue(formState.applicationCloseAt);
    const driveIso = fromDatetimeLocalValue(formState.driveDate);
    const interviewIso = fromDatetimeLocalValue(formState.interviewDate);

    if (!openIso || !closeIso) {
      setFormError('Valid application opening and closing dates are required.');
      return;
    }
    if (new Date(closeIso) <= new Date(openIso)) {
      setFormError('Application closing date must be after the opening date.');
      return;
    }
    if (driveIso && new Date(driveIso) < new Date(openIso)) {
      setFormError('Drive date cannot be earlier than application opening date.');
      return;
    }
    if (driveIso && interviewIso && new Date(interviewIso) < new Date(driveIso)) {
      setFormError('Interview date cannot be earlier than the drive date.');
      return;
    }

    const payload: DrivePayload = {
      companyId: formState.companyId,
      title: formState.title.trim(),
      jobDescription: formState.jobDescription.trim(),
      jobType: formState.jobType,
      workLocation: formState.workLocation.trim(),
      packageCtc: formState.packageCtc.trim(),
      packageNumeric: formState.packageNumeric ? Number(formState.packageNumeric) : null,
      positionsAvailable: Math.max(1, Number(formState.positionsAvailable) || 1),
      applicationOpenAt: openIso,
      applicationCloseAt: closeIso,
      driveDate: driveIso,
      interviewDate: interviewIso,
      eligibility: formState.eligibility,
    };

    setSaving(true);
    try {
      if (editingDrive) {
        await updateDrive(editingDrive.id, payload);
        setToast({ title: `Updated drive "${payload.title}".`, tone: 'success' });
      } else {
        await createDrive(payload);
        setToast({ title: `Created draft drive "${payload.title}".`, tone: 'success' });
      }
      setModalOpen(false);
      await fetchAll();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save placement drive.');
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusAction(
    drive: DriveRecord,
    action: 'publish' | 'unpublish' | 'close' | 'archive'
  ) {
    try {
      await transitionDriveStatus(drive.id, action);
      setToast({ title: `Drive "${drive.title}" updated (${action}).`, tone: 'success' });
      await fetchAll();
    } catch (err) {
      setToast({
        title: err instanceof Error ? err.message : 'Status update failed.',
        tone: 'danger',
      });
    }
  }

  const columns: DataTableColumn<DriveRecord>[] = [
    {
      key: 'title',
      header: 'Role & Company',
      render: (d) => (
        <div>
          <Link
            to={`${basePath}/drives/${d.id}`}
            className="font-semibold text-text hover:text-terracotta-600"
          >
            {d.title}
          </Link>
          <p className="text-[12px] text-text-2">
            {d.companyName} · {JOB_TYPE_LABELS[d.jobType]}
          </p>
        </div>
      ),
    },
    {
      key: 'package',
      header: 'Package / Openings',
      render: (d) => (
        <div className="num">
          <p className="font-medium text-text">{d.packageCtc}</p>
          <p className="text-[12px] text-text-2">{d.positionsAvailable} positions</p>
        </div>
      ),
    },
    {
      key: 'dates',
      header: 'Deadline / Drive Date',
      render: (d) => (
        <div className="text-[12px] num text-text-2">
          <p>Closes: {formatShortDate(d.applicationCloseAt)}</p>
          <p>Drive: {formatShortDate(d.driveDate)}</p>
        </div>
      ),
    },
    {
      key: 'counts',
      header: 'Eligible / Applied',
      align: 'right',
      render: (d) => (
        <div className="text-[12px] num">
          <p className="text-text font-medium">{d.applicationCount ?? 0} applied</p>
          <p className="text-text-2">{d.eligibleStudentCount ?? 0} eligible</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (d) => (
        <Badge variant={DRIVE_STATUS_META[d.status].badge} dot>
          {DRIVE_STATUS_META[d.status].label}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (d) => (
        <div className="inline-flex items-center gap-1">
          <Link
            to={`${basePath}/drives/${d.id}`}
            className="inline-flex items-center justify-center h-8 w-8 rounded-(--radius-control) text-text-2 hover:text-text hover:bg-surface-2"
            aria-label={`View details for ${d.title}`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          {d.status !== 'archived' && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => openEditModal(d)}
              aria-label={`Edit ${d.title}`}
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          )}
          {d.status === 'draft' && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void handleStatusAction(d, 'publish')}
              title="Publish drive"
              aria-label={`Publish ${d.title}`}
            >
              <Send className="h-3.5 w-3.5 text-olive" aria-hidden="true" />
            </Button>
          )}
          {d.status === 'published' && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void handleStatusAction(d, 'close')}
              title="Close applications"
              aria-label={`Close ${d.title}`}
            >
              <Lock className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
            </Button>
          )}
          {(d.status === 'draft' || d.status === 'closed') && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void handleStatusAction(d, 'archive')}
              title="Archive drive"
              aria-label={`Archive ${d.title}`}
            >
              <Archive className="h-3.5 w-3.5 text-text-2" aria-hidden="true" />
            </Button>
          )}
          {d.status === 'closed' && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void handleStatusAction(d, 'publish')}
              title="Reopen drive"
              aria-label={`Reopen ${d.title}`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-olive" aria-hidden="true" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="RECRUITMENT CAMPAIGNS"
        title="Placement Drives"
        subtitle="Create drives, configure academic eligibility rules, publish opportunities, and track intake."
        actions={
          <Button
            onClick={openCreateModal}
            disabled={companies.length === 0}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Create Drive
          </Button>
        }
      />

      {toast && <Toast title={toast.title} tone={toast.tone} onDismiss={() => setToast(null)} />}
      {error && <Toast title="Error loading drives" description={error} tone="danger" />}
      {!loading && companies.length === 0 && (
        <Toast
          tone="warning"
          title="Register an active company first"
          description="At least one active recruiting company is required before creating a placement drive."
        />
      )}

      <Card padding="md" className="space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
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
            placeholder="Search by role title or work location..."
            aria-label="Search drives"
            className="md:max-w-xs"
          />

          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Filter by drive status"
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              options={STATUS_FILTER_OPTIONS}
              className="w-36"
            />
            <Select
              aria-label="Filter by job type"
              value={jobTypeFilter}
              onChange={(e) => {
                setPage(1);
                setJobTypeFilter(e.target.value);
              }}
              options={JOB_TYPE_OPTIONS}
              className="w-42"
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 py-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : drives.length === 0 ? (
          <EmptyState
            icon={<Briefcase className="h-5 w-5" />}
            title="No placement drives found"
            description="Launch a new campus placement drive or clear your active filters."
            action={
              companies.length > 0 ? (
                <Button onClick={openCreateModal} leftIcon={<Plus className="h-4 w-4" />}>
                  Create Drive
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <DataTable columns={columns} rows={drives} getRowKey={(d) => d.id} />
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-2 border-t border-border text-[13px] text-text-2">
                <span className="num">
                  Page {page} of {totalPages} ({total} drives)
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
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingDrive ? `Edit Drive: ${editingDrive.title}` : 'Create Placement Drive'}
        description="Configure role information, timeline dates, and student eligibility rules."
        className="max-w-3xl max-h-[90vh] overflow-y-auto"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="drive-form" loading={saving}>
              {editingDrive ? 'Save Changes' : 'Create Draft Drive'}
            </Button>
          </>
        }
      >
        <form id="drive-form" onSubmit={handleSaveDrive} className="space-y-5">
          {formError && <Toast tone="danger" title={formError} />}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="drive-company" label="Partner Company" required>
              <Select
                id="drive-company"
                value={formState.companyId}
                onChange={(e) => setFormState({ ...formState, companyId: e.target.value })}
                options={companies.map((c) => ({ value: c.id, label: c.name }))}
                required
              />
            </FormField>

            <FormField id="drive-title" label="Job Title" required>
              <TextInput
                id="drive-title"
                value={formState.title}
                onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                placeholder="Associate Software Engineer"
                required
              />
            </FormField>

            <FormField id="drive-type" label="Job Type" required>
              <Select
                id="drive-type"
                value={formState.jobType}
                onChange={(e) => setFormState({ ...formState, jobType: e.target.value as JobType })}
                options={[
                  { value: 'full_time', label: 'Full-Time' },
                  { value: 'internship', label: 'Internship' },
                  { value: 'internship_to_ppo', label: 'Internship + PPO' },
                ]}
              />
            </FormField>

            <FormField id="drive-location" label="Work Location" required>
              <TextInput
                id="drive-location"
                value={formState.workLocation}
                onChange={(e) => setFormState({ ...formState, workLocation: e.target.value })}
                placeholder="Chennai (Hybrid)"
                required
              />
            </FormField>

            <FormField id="drive-ctc" label="Package / Compensation Label" required>
              <TextInput
                id="drive-ctc"
                value={formState.packageCtc}
                onChange={(e) => setFormState({ ...formState, packageCtc: e.target.value })}
                placeholder="8.5 LPA"
                required
              />
            </FormField>

            <div className="grid grid-cols-2 gap-3">
              <FormField id="drive-ctc-num" label="Numeric LPA">
                <TextInput
                  id="drive-ctc-num"
                  type="number"
                  min={0}
                  step={0.1}
                  value={formState.packageNumeric}
                  onChange={(e) => setFormState({ ...formState, packageNumeric: e.target.value })}
                  placeholder="8.5"
                />
              </FormField>
              <FormField id="drive-positions" label="Openings" required>
                <TextInput
                  id="drive-positions"
                  type="number"
                  min={1}
                  max={10000}
                  value={formState.positionsAvailable}
                  onChange={(e) =>
                    setFormState({ ...formState, positionsAvailable: e.target.value })
                  }
                  required
                />
              </FormField>
            </div>

            <FormField id="drive-open" label="Application Opens" required>
              <TextInput
                id="drive-open"
                type="datetime-local"
                value={formState.applicationOpenAt}
                onChange={(e) => setFormState({ ...formState, applicationOpenAt: e.target.value })}
                required
              />
            </FormField>

            <FormField id="drive-close" label="Application Closes" required>
              <TextInput
                id="drive-close"
                type="datetime-local"
                value={formState.applicationCloseAt}
                onChange={(e) => setFormState({ ...formState, applicationCloseAt: e.target.value })}
                required
              />
            </FormField>

            <FormField id="drive-date" label="Campus Drive Date">
              <TextInput
                id="drive-date"
                type="datetime-local"
                value={formState.driveDate}
                onChange={(e) => setFormState({ ...formState, driveDate: e.target.value })}
              />
            </FormField>

            <FormField id="drive-interview" label="Interview Date">
              <TextInput
                id="drive-interview"
                type="datetime-local"
                value={formState.interviewDate}
                onChange={(e) => setFormState({ ...formState, interviewDate: e.target.value })}
              />
            </FormField>
          </div>

          <FormField id="drive-desc" label="Job Description" required>
            <textarea
              id="drive-desc"
              rows={3}
              value={formState.jobDescription}
              onChange={(e) => setFormState({ ...formState, jobDescription: e.target.value })}
              placeholder="Role responsibilities, tech stack, and selection rounds..."
              required
              minLength={10}
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text placeholder:text-text-2 focus:border-terracotta-600"
            />
          </FormField>

          {catalog && (
            <div className="pt-4 border-t border-border space-y-3">
              <h3 className="text-[14px] font-semibold text-text">Eligibility Criteria</h3>
              <EligibilityRulesEditor
                value={formState.eligibility}
                onChange={(next) => setFormState({ ...formState, eligibility: next })}
                catalog={catalog}
              />
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}
