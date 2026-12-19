import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, CheckCircle2, Eye, Pencil, Plus, Users, XCircle } from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { Breadcrumb } from '../../shared/components/Breadcrumb';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { Checkbox } from '../../shared/components/Checkbox';
import { EmptyState } from '../../shared/components/EmptyState';
import { FormField } from '../../shared/components/FormField';
import { Modal } from '../../shared/components/Modal';
import { PageHeader } from '../../shared/components/PageHeader';
import { SearchInput } from '../../shared/components/SearchInput';
import { Select } from '../../shared/components/Select';
import { Skeleton } from '../../shared/components/Skeleton';
import { TextInput } from '../../shared/components/TextInput';
import { Toast } from '../../shared/components/Toast';
import { ConfirmDialog } from './ConfirmDialog';
import {
  formatDate,
  formatDateTime,
  formatLpa,
  formatStipend,
  labelize,
  statusBadgeVariant,
  toDateTimeLocal,
} from './placementHelpers';
import {
  placementsApi,
  type AcademicCatalog,
  type ApplicationRecord,
  type CompanyRecord,
  type DriveRecord,
  type DriveStatus,
  type EmploymentType,
  type WorkMode,
} from './placementsApi';

interface DriveFormState {
  companyId: string;
  title: string;
  roleTitle: string;
  employmentType: EmploymentType;
  workMode: WorkMode;
  jobDescription: string;
  workLocation: string;
  ctcLpa: number;
  stipendMonthly: string;
  openingsCount: number;
  applicationOpenAt: string;
  applicationDeadline: string;
  driveDate: string;
  status: DriveStatus;
  minCgpa: number;
  maxActiveBacklogs: number;
  allowedDepartmentsText: string;
  allowedProgramsText: string;
  allowedBatchesText: string;
  allowedGraduationYearsText: string;
  allowAlreadyPlaced: boolean;
  additionalRequirements: string;
}

const DEFAULT_OPEN_AT = toDateTimeLocal(new Date().toISOString());
const DEFAULT_DEADLINE = toDateTimeLocal(new Date(Date.now() + 14 * 86400000).toISOString());

const EMPTY_FORM: DriveFormState = {
  companyId: '',
  title: '',
  roleTitle: '',
  employmentType: 'full_time',
  workMode: 'on_site',
  jobDescription: '',
  workLocation: '',
  ctcLpa: 8,
  stipendMonthly: '',
  openingsCount: 5,
  applicationOpenAt: DEFAULT_OPEN_AT,
  applicationDeadline: DEFAULT_DEADLINE,
  driveDate: '',
  status: 'draft',
  minCgpa: 7.0,
  maxActiveBacklogs: 0,
  allowedDepartmentsText: '',
  allowedProgramsText: '',
  allowedBatchesText: '',
  allowedGraduationYearsText: '',
  allowAlreadyPlaced: false,
  additionalRequirements: '',
};

const PAGE_SIZE = 10;

function parseCsvList(input: string): string[] {
  return input
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function DrivesPage() {
  const [drives, setDrives] = useState<DriveRecord[]>([]);
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [catalog, setCatalog] = useState<AcademicCatalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'deadline' | 'ctc' | 'applicants'>('newest');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DriveRecord | null>(null);
  const [form, setForm] = useState<DriveFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [detailDrive, setDetailDrive] = useState<DriveRecord | null>(null);
  const [statusAction, setStatusAction] = useState<{
    drive: DriveRecord;
    nextStatus: DriveStatus;
  } | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [drivesData, companiesData, appsData, cat] = await Promise.all([
        placementsApi.listDrives(),
        placementsApi.listCompanies(),
        placementsApi.listApplications(),
        placementsApi.getCatalog(),
      ]);
      setDrives(drivesData);
      setCompanies(companiesData);
      setApplications(appsData);
      setCatalog(cat);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load placement drives.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = drives.filter((d) => {
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (typeFilter !== 'all' && d.employmentType !== typeFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.roleTitle.toLowerCase().includes(q) ||
        (d.companyName ?? '').toLowerCase().includes(q) ||
        d.workLocation.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'deadline') return a.applicationDeadline.localeCompare(b.applicationDeadline);
      if (sortBy === 'ctc') return b.ctcLpa - a.ctcLpa;
      if (sortBy === 'applicants') return b.applicantsCount - a.applicantsCount;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [drives, search, statusFilter, typeFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page, totalPages]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      companyId: companies.find((c) => c.status === 'active')?.id ?? companies[0]?.id ?? '',
      applicationOpenAt: toDateTimeLocal(new Date().toISOString()),
      applicationDeadline: toDateTimeLocal(new Date(Date.now() + 14 * 86400000).toISOString()),
    });
    setFormOpen(true);
  };

  const openEdit = (d: DriveRecord) => {
    setEditing(d);
    setForm({
      companyId: d.companyId,
      title: d.title,
      roleTitle: d.roleTitle,
      employmentType: d.employmentType,
      workMode: d.workMode,
      jobDescription: d.jobDescription,
      workLocation: d.workLocation,
      ctcLpa: d.ctcLpa,
      stipendMonthly: d.stipendMonthly !== null ? String(d.stipendMonthly) : '',
      openingsCount: d.openingsCount,
      applicationOpenAt: toDateTimeLocal(d.applicationOpenAt),
      applicationDeadline: toDateTimeLocal(d.applicationDeadline),
      driveDate: toDateTimeLocal(d.driveDate),
      status: d.status,
      minCgpa: d.eligibility.minCgpa,
      maxActiveBacklogs: d.eligibility.maxActiveBacklogs,
      allowedDepartmentsText: d.eligibility.allowedDepartments.join(', '),
      allowedProgramsText: d.eligibility.allowedPrograms.join(', '),
      allowedBatchesText: d.eligibility.allowedBatches.join(', '),
      allowedGraduationYearsText: d.eligibility.allowedGraduationYears.join(', '),
      allowAlreadyPlaced: d.eligibility.allowAlreadyPlaced,
      additionalRequirements: d.eligibility.additionalRequirements ?? '',
    });
    setFormOpen(true);
  };

  const toggleCatalogChip = (
    field: 'allowedDepartmentsText' | 'allowedProgramsText' | 'allowedBatchesText',
    val: string
  ) => {
    setForm((prev) => {
      const current = parseCsvList(prev[field]);
      const exists = current.some((c) => c.toLowerCase() === val.toLowerCase());
      const next = exists
        ? current.filter((c) => c.toLowerCase() !== val.toLowerCase())
        : [...current, val];
      return { ...prev, [field]: next.join(', ') };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const openIso = form.applicationOpenAt
        ? new Date(form.applicationOpenAt).toISOString()
        : new Date().toISOString();
      const deadlineIso = new Date(form.applicationDeadline).toISOString();

      if (new Date(deadlineIso).getTime() < new Date(openIso).getTime()) {
        throw new Error('Application deadline must be on or after the opening date.');
      }

      const payload = {
        companyId: form.companyId,
        title: form.title.trim(),
        roleTitle: form.roleTitle.trim(),
        employmentType: form.employmentType,
        workMode: form.workMode,
        jobDescription: form.jobDescription.trim(),
        workLocation: form.workLocation.trim(),
        ctcLpa: Number(form.ctcLpa),
        stipendMonthly: form.stipendMonthly.trim() ? Number(form.stipendMonthly) : null,
        openingsCount: Number(form.openingsCount),
        applicationOpenAt: openIso,
        applicationDeadline: deadlineIso,
        driveDate: form.driveDate ? new Date(form.driveDate).toISOString() : null,
        status: form.status,
        eligibility: {
          minCgpa: Number(form.minCgpa),
          maxActiveBacklogs: Number(form.maxActiveBacklogs),
          allowedDepartments: parseCsvList(form.allowedDepartmentsText),
          allowedPrograms: parseCsvList(form.allowedProgramsText),
          allowedBatches: parseCsvList(form.allowedBatchesText),
          allowedGraduationYears: parseCsvList(form.allowedGraduationYearsText)
            .map((y) => Number(y))
            .filter((n) => Number.isInteger(n)),
          allowAlreadyPlaced: form.allowAlreadyPlaced,
          additionalRequirements: form.additionalRequirements.trim(),
        },
      };

      if (editing) {
        await placementsApi.updateDrive(editing.id, payload);
        setNotice(`${form.title} updated.`);
      } else {
        await placementsApi.createDrive(payload);
        setNotice(`${form.title} created.`);
      }
      setFormOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save drive.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!statusAction) return;
    setUpdatingStatus(true);
    setError(null);
    try {
      await placementsApi.updateDrive(statusAction.drive.id, {
        status: statusAction.nextStatus,
      });
      setNotice(`Drive status updated to ${labelize(statusAction.nextStatus)}.`);
      setStatusAction(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update drive status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const detailApplicants = useMemo(() => {
    if (!detailDrive) return [];
    return applications.filter((a) => a.driveId === detailDrive.id);
  }, [applications, detailDrive]);

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Placements', href: '/placements' }, { label: 'Drives' }]} />

      <PageHeader
        title="Placement Drives"
        subtitle="Create recruitment drives, configure academic eligibility rules, and track drive pipelines."
        actions={
          <Button
            variant="primary"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={openCreate}
            disabled={companies.length === 0}
          >
            Create Drive
          </Button>
        }
      />

      {error && <Toast tone="danger" title="Error" description={error} onDismiss={() => setError(null)} />}
      {notice && (
        <Toast tone="success" title="Updated" description={notice} onDismiss={() => setNotice(null)} />
      )}

      <Card padding="md">
        <div className="flex flex-col md:flex-row gap-3">
          <SearchInput
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            onClear={() => {
              setSearch('');
              setPage(1);
            }}
            placeholder="Search by drive title, role, company, or location..."
            className="flex-1"
          />
          <Select
            aria-label="Filter by drive status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'draft', label: 'Draft' },
              { value: 'open', label: 'Open' },
              { value: 'closed', label: 'Closed' },
              { value: 'completed', label: 'Completed' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
            className="w-full md:w-44"
          />
          <Select
            aria-label="Filter by employment type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Types' },
              { value: 'full_time', label: 'Full Time' },
              { value: 'internship', label: 'Internship' },
              { value: 'internship_ppo', label: 'Internship + PPO' },
            ]}
            className="w-full md:w-48"
          />
          <Select
            aria-label="Sort drives"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as 'newest' | 'deadline' | 'ctc' | 'applicants');
              setPage(1);
            }}
            options={[
              { value: 'newest', label: 'Newest First' },
              { value: 'deadline', label: 'Earliest Deadline' },
              { value: 'ctc', label: 'Highest CTC' },
              { value: 'applicants', label: 'Most Applicants' },
            ]}
            className="w-full md:w-44"
          />
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : paged.length === 0 ? (
        <EmptyState
          title="No placement drives found"
          description={
            companies.length === 0
              ? 'Register a partner company before creating a placement drive.'
              : 'Create a placement drive to publish openings and evaluate student eligibility.'
          }
          icon={<Briefcase className="h-5 w-5" />}
          action={
            companies.length > 0 ? (
              <Button variant="primary" onClick={openCreate}>
                Create First Drive
              </Button>
            ) : (
              <Link to="/placements/companies">
                <Button variant="primary">Add a Company</Button>
              </Link>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          {paged.map((drive) => (
            <Card key={drive.id} padding="lg">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[16px] font-semibold text-text">{drive.title}</h2>
                    <Badge variant={statusBadgeVariant(drive.status)}>{labelize(drive.status)}</Badge>
                    <Badge variant="neutral">{labelize(drive.employmentType)}</Badge>
                    <Badge variant="neutral">{labelize(drive.workMode)}</Badge>
                  </div>
                  <p className="text-[13px] text-text-2">
                    {drive.companyName ?? 'Company'} · {drive.roleTitle} · {drive.workLocation}
                  </p>
                  <p className="text-[12px] text-text-2 num">
                    CTC {formatLpa(drive.ctcLpa)} · Stipend {formatStipend(drive.stipendMonthly)} ·{' '}
                    {drive.openingsCount} openings · {drive.applicantsCount} applicants · Opens{' '}
                    {formatDate(drive.applicationOpenAt)} · Closes{' '}
                    {formatDate(drive.applicationDeadline)}
                  </p>
                  <p className="text-[12px] text-text-2 num">
                    Min CGPA {drive.eligibility.minCgpa.toFixed(2)} · Max Backlogs{' '}
                    {drive.eligibility.maxActiveBacklogs}
                    {drive.eligibility.allowedDepartments.length > 0
                      ? ` · Depts: ${drive.eligibility.allowedDepartments.join(', ')}`
                      : ' · All Departments'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    leftIcon={<Eye className="h-3.5 w-3.5" />}
                    onClick={() => setDetailDrive(drive)}
                  >
                    Details
                  </Button>
                  <Link to={`/placements/eligibility?driveId=${drive.id}`}>
                    <Button variant="secondary" size="sm" leftIcon={<Users className="h-3.5 w-3.5" />}>
                      Eligibility Pool
                    </Button>
                  </Link>
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<Pencil className="h-3.5 w-3.5" />}
                    onClick={() => openEdit(drive)}
                  >
                    Edit
                  </Button>
                  {drive.status === 'draft' && (
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                      onClick={() => setStatusAction({ drive, nextStatus: 'open' })}
                    >
                      Open Drive
                    </Button>
                  )}
                  {drive.status === 'open' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<XCircle className="h-3.5 w-3.5" />}
                      onClick={() => setStatusAction({ drive, nextStatus: 'closed' })}
                    >
                      Close
                    </Button>
                  )}
                  {drive.status === 'closed' && (
                    <>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setStatusAction({ drive, nextStatus: 'open' })}
                      >
                        Reopen
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                        onClick={() => setStatusAction({ drive, nextStatus: 'completed' })}
                      >
                        Complete
                      </Button>
                    </>
                  )}
                  {(drive.status === 'draft' || drive.status === 'open' || drive.status === 'closed') && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setStatusAction({ drive, nextStatus: 'cancelled' })}
                    >
                      Archive / Cancel
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-[13px] text-text-2">
              <span className="num">
                Page {Math.min(page, totalPages)} of {totalPages} ({filtered.length} drives)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Drive Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.title}` : 'Create Placement Drive'}
        className="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField id="dr-company" label="Partner Company" required>
              <Select
                id="dr-company"
                value={form.companyId}
                onChange={(e) => setForm((f) => ({ ...f, companyId: e.target.value }))}
                options={companies.map((c) => ({ value: c.id, label: c.name }))}
              />
            </FormField>
            <FormField id="dr-status" label="Drive Status" required>
              <Select
                id="dr-status"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as DriveStatus }))}
                options={[
                  { value: 'draft', label: 'Draft' },
                  { value: 'open', label: 'Open' },
                  { value: 'closed', label: 'Closed' },
                  { value: 'completed', label: 'Completed' },
                  { value: 'cancelled', label: 'Cancelled' },
                ]}
              />
            </FormField>
            <FormField id="dr-title" label="Drive Title" required>
              <TextInput
                id="dr-title"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                required
              />
            </FormField>
            <FormField id="dr-role" label="Role Title" required>
              <TextInput
                id="dr-role"
                value={form.roleTitle}
                onChange={(e) => setForm((f) => ({ ...f, roleTitle: e.target.value }))}
                required
              />
            </FormField>
            <FormField id="dr-type" label="Employment Type" required>
              <Select
                id="dr-type"
                value={form.employmentType}
                onChange={(e) =>
                  setForm((f) => ({ ...f, employmentType: e.target.value as EmploymentType }))
                }
                options={[
                  { value: 'full_time', label: 'Full Time' },
                  { value: 'internship', label: 'Internship' },
                  { value: 'internship_ppo', label: 'Internship + PPO' },
                ]}
              />
            </FormField>
            <FormField id="dr-mode" label="Work Mode" required>
              <Select
                id="dr-mode"
                value={form.workMode}
                onChange={(e) => setForm((f) => ({ ...f, workMode: e.target.value as WorkMode }))}
                options={[
                  { value: 'on_site', label: 'On-site' },
                  { value: 'hybrid', label: 'Hybrid' },
                  { value: 'remote', label: 'Remote' },
                ]}
              />
            </FormField>
            <FormField id="dr-loc" label="Work Location" required>
              <TextInput
                id="dr-loc"
                value={form.workLocation}
                onChange={(e) => setForm((f) => ({ ...f, workLocation: e.target.value }))}
                required
              />
            </FormField>
            <FormField id="dr-openings" label="Openings Count" required>
              <TextInput
                id="dr-openings"
                type="number"
                min={1}
                value={form.openingsCount}
                onChange={(e) => setForm((f) => ({ ...f, openingsCount: Number(e.target.value) }))}
                required
              />
            </FormField>
            <FormField id="dr-ctc" label="Package CTC (LPA)" required>
              <TextInput
                id="dr-ctc"
                type="number"
                step="0.1"
                min={0}
                value={form.ctcLpa}
                onChange={(e) => setForm((f) => ({ ...f, ctcLpa: Number(e.target.value) }))}
                required
              />
            </FormField>
            <FormField id="dr-stipend" label="Monthly Stipend (Optional)">
              <TextInput
                id="dr-stipend"
                type="number"
                min={0}
                value={form.stipendMonthly}
                onChange={(e) => setForm((f) => ({ ...f, stipendMonthly: e.target.value }))}
              />
            </FormField>
            <FormField id="dr-open-at" label="Applications Open Date" required>
              <TextInput
                id="dr-open-at"
                type="datetime-local"
                value={form.applicationOpenAt}
                onChange={(e) => setForm((f) => ({ ...f, applicationOpenAt: e.target.value }))}
                required
              />
            </FormField>
            <FormField id="dr-deadline" label="Application Closing Date" required>
              <TextInput
                id="dr-deadline"
                type="datetime-local"
                value={form.applicationDeadline}
                onChange={(e) => setForm((f) => ({ ...f, applicationDeadline: e.target.value }))}
                required
              />
            </FormField>
            <FormField id="dr-date" label="Campus Drive Date (Optional)">
              <TextInput
                id="dr-date"
                type="datetime-local"
                value={form.driveDate}
                onChange={(e) => setForm((f) => ({ ...f, driveDate: e.target.value }))}
              />
            </FormField>
          </div>

          <FormField id="dr-desc" label="Job Description" required>
            <textarea
              id="dr-desc"
              rows={3}
              required
              value={form.jobDescription}
              onChange={(e) => setForm((f) => ({ ...f, jobDescription: e.target.value }))}
              className="w-full rounded-(--radius-control) border border-input-border bg-surface p-3 text-[14px] text-text"
            />
          </FormField>

          <div className="pt-3 border-t border-border space-y-3">
            <h3 className="text-[14px] font-semibold text-text">Eligibility Rules</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField id="el-cgpa" label="Minimum CGPA" required>
                <TextInput
                  id="el-cgpa"
                  type="number"
                  step="0.01"
                  min={0}
                  max={10}
                  value={form.minCgpa}
                  onChange={(e) => setForm((f) => ({ ...f, minCgpa: Number(e.target.value) }))}
                  required
                />
              </FormField>
              <FormField id="el-backlogs" label="Max Active Backlogs" required>
                <TextInput
                  id="el-backlogs"
                  type="number"
                  min={0}
                  max={50}
                  value={form.maxActiveBacklogs}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, maxActiveBacklogs: Number(e.target.value) }))
                  }
                  required
                />
              </FormField>
            </div>

            <FormField id="el-depts" label="Allowed Departments (comma-separated, blank = all)">
              <TextInput
                id="el-depts"
                placeholder="CSE, IT, ECE"
                value={form.allowedDepartmentsText}
                onChange={(e) =>
                  setForm((f) => ({ ...f, allowedDepartmentsText: e.target.value }))
                }
              />
              {catalog && catalog.departments.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {catalog.departments.map((d) => (
                    <button
                      key={d.code}
                      type="button"
                      onClick={() => toggleCatalogChip('allowedDepartmentsText', d.code)}
                      className="text-[12px] px-2 py-0.5 rounded-full border border-border bg-surface-2 hover:bg-ivory text-text cursor-pointer"
                    >
                      + {d.code}
                    </button>
                  ))}
                </div>
              )}
            </FormField>

            <FormField id="el-progs" label="Allowed Programs (comma-separated, blank = all)">
              <TextInput
                id="el-progs"
                placeholder="B.Tech, MCA"
                value={form.allowedProgramsText}
                onChange={(e) => setForm((f) => ({ ...f, allowedProgramsText: e.target.value }))}
              />
              {catalog && catalog.programs.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {catalog.programs.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => toggleCatalogChip('allowedProgramsText', p)}
                      className="text-[12px] px-2 py-0.5 rounded-full border border-border bg-surface-2 hover:bg-ivory text-text cursor-pointer"
                    >
                      + {p}
                    </button>
                  ))}
                </div>
              )}
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField id="el-batches" label="Allowed Batches (comma-separated)">
                <TextInput
                  id="el-batches"
                  placeholder="2027"
                  value={form.allowedBatchesText}
                  onChange={(e) => setForm((f) => ({ ...f, allowedBatchesText: e.target.value }))}
                />
              </FormField>
              <FormField id="el-years" label="Allowed Graduation Years (comma-separated)">
                <TextInput
                  id="el-years"
                  placeholder="2027, 2028"
                  value={form.allowedGraduationYearsText}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, allowedGraduationYearsText: e.target.value }))
                  }
                />
              </FormField>
            </div>

            <Checkbox
              id="el-placed"
              label="Allow students who have already accepted an offer"
              checked={form.allowAlreadyPlaced}
              onChange={(e) => setForm((f) => ({ ...f, allowAlreadyPlaced: e.target.checked }))}
            />

            <FormField id="el-req" label="Selection Process / Rounds & Additional Requirements">
              <TextInput
                id="el-req"
                placeholder="e.g., Round 1: Online Assessment -> Round 2: Technical -> Round 3: HR"
                value={form.additionalRequirements}
                onChange={(e) =>
                  setForm((f) => ({ ...f, additionalRequirements: e.target.value }))
                }
              />
            </FormField>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {editing ? 'Update Drive' : 'Create Drive'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Drive Detail Modal */}
      <Modal
        open={Boolean(detailDrive)}
        onClose={() => setDetailDrive(null)}
        title={detailDrive?.title ?? 'Drive Details'}
        description={
          detailDrive
            ? `${detailDrive.companyName ?? 'Company'} · ${detailDrive.roleTitle} · ${labelize(detailDrive.workMode)}`
            : undefined
        }
        className="max-w-2xl"
      >
        {detailDrive && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant={statusBadgeVariant(detailDrive.status)}>
                {labelize(detailDrive.status)}
              </Badge>
              <Badge variant="neutral">{formatLpa(detailDrive.ctcLpa)}</Badge>
              <Badge variant="neutral">{detailDrive.workLocation}</Badge>
              <Badge variant="neutral">{detailDrive.openingsCount} openings</Badge>
            </div>

            <p className="text-[14px] text-text-2 whitespace-pre-line">{detailDrive.jobDescription}</p>

            <div className="p-3 rounded-(--radius-control) bg-surface-2 border border-border text-[13px] space-y-1 num">
              <p>
                Window: {formatDateTime(detailDrive.applicationOpenAt)} →{' '}
                {formatDateTime(detailDrive.applicationDeadline)}
              </p>
              <p>
                Eligibility: CGPA &ge; {detailDrive.eligibility.minCgpa.toFixed(2)}, Max Backlogs &le;{' '}
                {detailDrive.eligibility.maxActiveBacklogs}
              </p>
              {detailDrive.eligibility.additionalRequirements && (
                <p>Selection & Requirements: {detailDrive.eligibility.additionalRequirements}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-[14px] font-semibold text-text">
                  Applicants ({detailApplicants.length})
                </h3>
                <Link
                  to={`/placements/applications?driveId=${detailDrive.id}`}
                  className="text-[13px] font-medium text-terracotta-600 hover:underline"
                >
                  Manage in Applications
                </Link>
              </div>
              {detailApplicants.length === 0 ? (
                <p className="text-[13px] text-text-2">No applications submitted for this drive yet.</p>
              ) : (
                <div className="divide-y divide-divider border border-border rounded-(--radius-control) px-3 max-h-56 overflow-y-auto">
                  {detailApplicants.map((app) => (
                    <div key={app.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[13px] font-medium text-text">{app.studentName}</p>
                        <p className="text-[12px] text-text-2 num">
                          {app.rollNumber ?? '—'} · {app.department ?? '—'} · CGPA{' '}
                          {app.cgpa !== null ? app.cgpa.toFixed(2) : '—'}
                        </p>
                      </div>
                      <Badge variant={statusBadgeVariant(app.stage)}>{labelize(app.stage)}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(statusAction)}
        title={`Set "${statusAction?.drive.title ?? ''}" to ${labelize(statusAction?.nextStatus ?? '')}?`}
        description="Changing drive status immediately updates student visibility and application availability."
        confirmLabel={`Mark ${labelize(statusAction?.nextStatus ?? '')}`}
        loading={updatingStatus}
        onCancel={() => setStatusAction(null)}
        onConfirm={() => void handleConfirmStatusChange()}
      />
    </div>
  );
}
