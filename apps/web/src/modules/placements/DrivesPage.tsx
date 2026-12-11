import { useCallback, useEffect, useMemo, useState } from 'react';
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
  formatLpa,
  formatStipend,
  labelize,
  statusBadgeVariant,
  toDateTimeLocal,
} from './placementHelpers';
import {
  placementsApi,
  type CompanyRecord,
  type DriveRecord,
  type DriveStatus,
  type EligibilityEvaluation,
  type EmploymentType,
  type StudentPlacementProfile,
} from './placementsApi';

interface DriveFormState {
  companyId: string;
  title: string;
  roleTitle: string;
  employmentType: EmploymentType;
  jobDescription: string;
  workLocation: string;
  ctcLpa: number;
  stipendMonthly: string;
  openingsCount: number;
  applicationDeadline: string;
  driveDate: string;
  status: DriveStatus;
  minCgpa: number;
  maxActiveBacklogs: number;
  allowedDepartmentsText: string;
  allowedProgramsText: string;
  allowedBatchesText: string;
  allowedYearsText: string;
  allowAlreadyPlaced: boolean;
  additionalRequirements: string;
}

function defaultForm(companyId: string): DriveFormState {
  return {
    companyId,
    title: '',
    roleTitle: '',
    employmentType: 'full_time',
    jobDescription: '',
    workLocation: '',
    ctcLpa: 8,
    stipendMonthly: '',
    openingsCount: 5,
    applicationDeadline: toDateTimeLocal(new Date(Date.now() + 14 * 86400000).toISOString()),
    driveDate: toDateTimeLocal(new Date(Date.now() + 21 * 86400000).toISOString()),
    status: 'open',
    minCgpa: 7.0,
    maxActiveBacklogs: 0,
    allowedDepartmentsText: '',
    allowedProgramsText: '',
    allowedBatchesText: '',
    allowedYearsText: '',
    allowAlreadyPlaced: false,
    additionalRequirements: '',
  };
}

function splitCsvField(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function splitYearField(value: string): number[] {
  return splitCsvField(value)
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n >= 2000 && n <= 2100);
}

export function DrivesPage() {
  const [drives, setDrives] = useState<DriveRecord[]>([]);
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'deadline' | 'ctc'>('newest');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DriveRecord | null>(null);
  const [form, setForm] = useState<DriveFormState>(() => defaultForm(''));
  const [saving, setSaving] = useState(false);

  const [viewingDrive, setViewingDrive] = useState<DriveRecord | null>(null);

  const [poolDrive, setPoolDrive] = useState<DriveRecord | null>(null);
  const [poolItems, setPoolItems] = useState<
    Array<{ student: StudentPlacementProfile; evaluation: EligibilityEvaluation }>
  >([]);
  const [poolLoading, setPoolLoading] = useState(false);

  const [statusConfirm, setStatusConfirm] = useState<{
    drive: DriveRecord;
    nextStatus: DriveStatus;
    label: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [drivesData, companiesData] = await Promise.all([
        placementsApi.listDrives(),
        placementsApi.listCompanies(),
      ]);
      setDrives(drivesData);
      setCompanies(companiesData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load placement drives.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredDrives = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = drives.filter((d) => {
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.roleTitle.toLowerCase().includes(q) ||
        d.workLocation.toLowerCase().includes(q) ||
        (d.companyName?.toLowerCase().includes(q) ?? false)
      );
    });
    if (sortBy === 'deadline') {
      return [...list].sort(
        (a, b) =>
          new Date(a.applicationDeadline).getTime() - new Date(b.applicationDeadline).getTime()
      );
    }
    if (sortBy === 'ctc') {
      return [...list].sort((a, b) => b.ctcLpa - a.ctcLpa);
    }
    return list;
  }, [drives, search, sortBy, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(defaultForm(companies[0]?.id ?? ''));
    setFormOpen(true);
  };

  const openEdit = (drive: DriveRecord) => {
    setEditing(drive);
    setForm({
      companyId: drive.companyId,
      title: drive.title,
      roleTitle: drive.roleTitle,
      employmentType: drive.employmentType,
      jobDescription: drive.jobDescription,
      workLocation: drive.workLocation,
      ctcLpa: drive.ctcLpa,
      stipendMonthly: drive.stipendMonthly !== null ? String(drive.stipendMonthly) : '',
      openingsCount: drive.openingsCount,
      applicationDeadline: toDateTimeLocal(drive.applicationDeadline),
      driveDate: toDateTimeLocal(drive.driveDate),
      status: drive.status,
      minCgpa: drive.eligibility.minCgpa,
      maxActiveBacklogs: drive.eligibility.maxActiveBacklogs,
      allowedDepartmentsText: drive.eligibility.allowedDepartments.join(', '),
      allowedProgramsText: drive.eligibility.allowedPrograms.join(', '),
      allowedBatchesText: drive.eligibility.allowedBatches.join(', '),
      allowedYearsText: drive.eligibility.allowedGraduationYears.join(', '),
      allowAlreadyPlaced: drive.eligibility.allowAlreadyPlaced,
      additionalRequirements: drive.eligibility.additionalRequirements ?? '',
    });
    setFormOpen(true);
  };

  const openPoolModal = async (drive: DriveRecord) => {
    setPoolDrive(drive);
    setPoolLoading(true);
    try {
      const pool = await placementsApi.getEligibilityPool(drive.id);
      setPoolItems(pool);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate eligibility pool.');
    } finally {
      setPoolLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        companyId: form.companyId,
        title: form.title,
        roleTitle: form.roleTitle,
        employmentType: form.employmentType,
        jobDescription: form.jobDescription,
        workLocation: form.workLocation,
        ctcLpa: form.ctcLpa,
        stipendMonthly: form.stipendMonthly ? Number(form.stipendMonthly) : null,
        openingsCount: form.openingsCount,
        applicationDeadline: new Date(form.applicationDeadline).toISOString(),
        driveDate: form.driveDate ? new Date(form.driveDate).toISOString() : null,
        status: form.status,
        eligibility: {
          minCgpa: form.minCgpa,
          maxActiveBacklogs: form.maxActiveBacklogs,
          allowedDepartments: splitCsvField(form.allowedDepartmentsText),
          allowedPrograms: splitCsvField(form.allowedProgramsText),
          allowedBatches: splitCsvField(form.allowedBatchesText),
          allowedGraduationYears: splitYearField(form.allowedYearsText),
          allowAlreadyPlaced: form.allowAlreadyPlaced,
          additionalRequirements: form.additionalRequirements.trim() || undefined,
        },
      };
      if (editing) {
        await placementsApi.updateDrive(editing.id, payload);
        setNotice(`Drive "${form.title}" updated.`);
      } else {
        await placementsApi.createDrive(payload);
        setNotice(`Drive "${form.title}" created.`);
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
    if (!statusConfirm) return;
    setSaving(true);
    try {
      await placementsApi.updateDrive(statusConfirm.drive.id, {
        status: statusConfirm.nextStatus,
      });
      setNotice(`Drive "${statusConfirm.drive.title}" marked as ${labelize(statusConfirm.nextStatus)}.`);
      setStatusConfirm(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update drive status.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Placements', href: '/placements' }, { label: 'Placement Drives' }]} />
      <PageHeader
        eyebrow="CampusOps · Placements"
        title="Placement Drives"
        subtitle="Create drives, publish or archive recruitment cycles, configure eligibility rules, and inspect eligible pools."
        actions={
          <Button onClick={openCreate} disabled={companies.length === 0}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Drive
          </Button>
        }
      />

      {error && <Toast tone="danger" title="Error" description={error} onDismiss={() => setError(null)} />}
      {notice && (
        <Toast tone="success" title="Saved" description={notice} onDismiss={() => setNotice(null)} />
      )}

      <Card padding="sm" className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by drive title, role, company, or location..."
            aria-label="Search drives"
          />
        </div>
        <div className="md:col-span-3">
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'open', label: 'Open' },
              { value: 'draft', label: 'Draft' },
              { value: 'closed', label: 'Closed' },
              { value: 'completed', label: 'Completed' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
          />
        </div>
        <div className="md:col-span-3">
          <Select
            aria-label="Sort drives"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'deadline' | 'ctc')}
            options={[
              { value: 'newest', label: 'Sort: Recently created' },
              { value: 'deadline', label: 'Sort: Upcoming deadline' },
              { value: 'ctc', label: 'Sort: Highest CTC' },
            ]}
          />
        </div>
      </Card>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : filteredDrives.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-5 w-5" aria-hidden="true" />}
          title="No placement drives found"
          description={
            companies.length === 0
              ? 'Register a company first before creating a placement drive.'
              : 'Create a placement drive or adjust your search filters.'
          }
          action={
            companies.length > 0 ? <Button onClick={openCreate}>Create Drive</Button> : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredDrives.map((drive) => (
            <Card key={drive.id} className="flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[12px] font-semibold text-terracotta-600">
                      {drive.companyName ?? 'Company'}
                    </p>
                    <h3 className="text-[16px] font-semibold text-text mt-0.5">{drive.title}</h3>
                    <p className="text-[12px] text-text-2 mt-0.5">
                      {drive.roleTitle} · {labelize(drive.employmentType)} · {drive.workLocation}
                    </p>
                  </div>
                  <Badge variant={statusBadgeVariant(drive.status)}>{labelize(drive.status)}</Badge>
                </div>

                <p className="text-[14px] text-text-2 mt-3 line-clamp-2">{drive.jobDescription}</p>

                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 bg-surface-2 rounded-(--radius-control) p-3 border border-border text-[12px]">
                  <div>
                    <span className="text-text-2 block">CTC</span>
                    <span className="font-semibold text-text num">{formatLpa(drive.ctcLpa)}</span>
                  </div>
                  <div>
                    <span className="text-text-2 block">Stipend</span>
                    <span className="font-semibold text-text num">
                      {formatStipend(drive.stipendMonthly)}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-2 block">Min CGPA</span>
                    <span className="font-semibold text-text num">
                      {drive.eligibility.minCgpa.toFixed(2)} (BL ≤{' '}
                      {drive.eligibility.maxActiveBacklogs})
                    </span>
                  </div>
                  <div>
                    <span className="text-text-2 block">Deadline</span>
                    <span className="font-semibold text-text num">
                      {formatDate(drive.applicationDeadline)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] text-text-2">
                  {drive.eligibility.allowedDepartments.length > 0
                    ? `Depts: ${drive.eligibility.allowedDepartments.join(', ')}`
                    : 'All Departments'}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setViewingDrive(drive)}
                    aria-label={`View ${drive.title}`}
                  >
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => void openPoolModal(drive)}>
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    Pool
                  </Button>
                  {drive.status === 'draft' && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() =>
                        setStatusConfirm({ drive, nextStatus: 'open', label: 'Publish Drive' })
                      }
                    >
                      Publish
                    </Button>
                  )}
                  {drive.status === 'open' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setStatusConfirm({ drive, nextStatus: 'closed', label: 'Close Applications' })
                      }
                    >
                      Close
                    </Button>
                  )}
                  {(drive.status === 'open' || drive.status === 'closed') && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setStatusConfirm({
                          drive,
                          nextStatus: 'completed',
                          label: 'Archive (Completed)',
                        })
                      }
                    >
                      Archive
                    </Button>
                  )}
                  <Button size="sm" variant="secondary" onClick={() => openEdit(drive)}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Drive Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Placement Drive' : 'Create Placement Drive'}
        className="max-w-3xl max-h-[90vh] overflow-y-auto"
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField id="dr-company" label="Company" required>
              <Select
                id="dr-company"
                value={form.companyId}
                onChange={(e) => setForm((s) => ({ ...s, companyId: e.target.value }))}
                options={companies.map((c) => ({ value: c.id, label: c.name }))}
              />
            </FormField>
            <FormField id="dr-status" label="Status">
              <Select
                id="dr-status"
                value={form.status}
                onChange={(e) => setForm((s) => ({ ...s, status: e.target.value as DriveStatus }))}
                options={[
                  { value: 'draft', label: 'Draft' },
                  { value: 'open', label: 'Open' },
                  { value: 'closed', label: 'Closed' },
                  { value: 'completed', label: 'Completed' },
                  { value: 'cancelled', label: 'Cancelled' },
                ]}
              />
            </FormField>
            <FormField id="dr-title" label="Drive Title" required className="sm:col-span-2">
              <TextInput
                id="dr-title"
                required
                value={form.title}
                onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))}
              />
            </FormField>
            <FormField id="dr-role" label="Role Title" required>
              <TextInput
                id="dr-role"
                required
                value={form.roleTitle}
                onChange={(e) => setForm((s) => ({ ...s, roleTitle: e.target.value }))}
              />
            </FormField>
            <FormField id="dr-type" label="Employment Type">
              <Select
                id="dr-type"
                value={form.employmentType}
                onChange={(e) =>
                  setForm((s) => ({ ...s, employmentType: e.target.value as EmploymentType }))
                }
                options={[
                  { value: 'full_time', label: 'Full Time' },
                  { value: 'internship', label: 'Internship' },
                  { value: 'internship_ppo', label: 'Internship + PPO' },
                ]}
              />
            </FormField>
            <FormField id="dr-location" label="Work Location" required>
              <TextInput
                id="dr-location"
                required
                value={form.workLocation}
                onChange={(e) => setForm((s) => ({ ...s, workLocation: e.target.value }))}
              />
            </FormField>
            <FormField id="dr-ctc" label="CTC (LPA)" required>
              <TextInput
                id="dr-ctc"
                type="number"
                step="0.25"
                min="0"
                required
                value={form.ctcLpa}
                onChange={(e) => setForm((s) => ({ ...s, ctcLpa: Number(e.target.value) || 0 }))}
              />
            </FormField>
            <FormField id="dr-stipend" label="Monthly Stipend (optional)">
              <TextInput
                id="dr-stipend"
                type="number"
                min="0"
                value={form.stipendMonthly}
                onChange={(e) => setForm((s) => ({ ...s, stipendMonthly: e.target.value }))}
              />
            </FormField>
            <FormField id="dr-openings" label="Openings" required>
              <TextInput
                id="dr-openings"
                type="number"
                min="1"
                required
                value={form.openingsCount}
                onChange={(e) =>
                  setForm((s) => ({ ...s, openingsCount: Math.max(1, Number(e.target.value)) }))
                }
              />
            </FormField>
            <FormField id="dr-deadline" label="Application Deadline" required>
              <TextInput
                id="dr-deadline"
                type="datetime-local"
                required
                value={form.applicationDeadline}
                onChange={(e) => setForm((s) => ({ ...s, applicationDeadline: e.target.value }))}
              />
            </FormField>
            <FormField id="dr-date" label="Drive Date">
              <TextInput
                id="dr-date"
                type="datetime-local"
                value={form.driveDate}
                onChange={(e) => setForm((s) => ({ ...s, driveDate: e.target.value }))}
              />
            </FormField>
            <FormField id="dr-desc" label="Job Description" required className="sm:col-span-2">
              <textarea
                id="dr-desc"
                rows={3}
                required
                value={form.jobDescription}
                onChange={(e) => setForm((s) => ({ ...s, jobDescription: e.target.value }))}
                className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text"
              />
            </FormField>
          </div>

          <div className="pt-3 border-t border-border space-y-3">
            <h3 className="text-[14px] font-semibold text-text">Eligibility Criteria</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField id="dr-cgpa" label="Min CGPA (0–10)">
                <TextInput
                  id="dr-cgpa"
                  type="number"
                  step="0.1"
                  min="0"
                  max="10"
                  value={form.minCgpa}
                  onChange={(e) =>
                    setForm((s) => ({ ...s, minCgpa: Number(e.target.value) || 0 }))
                  }
                />
              </FormField>
              <FormField id="dr-backlogs" label="Max Active Backlogs">
                <TextInput
                  id="dr-backlogs"
                  type="number"
                  min="0"
                  value={form.maxActiveBacklogs}
                  onChange={(e) =>
                    setForm((s) => ({
                      ...s,
                      maxActiveBacklogs: Math.max(0, Number(e.target.value)),
                    }))
                  }
                />
              </FormField>
              <FormField
                id="dr-depts"
                label="Allowed Departments (comma-separated, blank = all)"
              >
                <TextInput
                  id="dr-depts"
                  placeholder="CSE, IT, ECE"
                  value={form.allowedDepartmentsText}
                  onChange={(e) =>
                    setForm((s) => ({ ...s, allowedDepartmentsText: e.target.value }))
                  }
                />
              </FormField>
              <FormField
                id="dr-programs"
                label="Allowed Programs (comma-separated, blank = all)"
              >
                <TextInput
                  id="dr-programs"
                  placeholder="B.Tech, MCA"
                  value={form.allowedProgramsText}
                  onChange={(e) =>
                    setForm((s) => ({ ...s, allowedProgramsText: e.target.value }))
                  }
                />
              </FormField>
              <FormField
                id="dr-batches"
                label="Allowed Batches (comma-separated, blank = all)"
              >
                <TextInput
                  id="dr-batches"
                  placeholder="2027"
                  value={form.allowedBatchesText}
                  onChange={(e) => setForm((s) => ({ ...s, allowedBatchesText: e.target.value }))}
                />
              </FormField>
              <FormField
                id="dr-years"
                label="Allowed Graduation Years (comma-separated, blank = all)"
              >
                <TextInput
                  id="dr-years"
                  placeholder="2027, 2028"
                  value={form.allowedYearsText}
                  onChange={(e) => setForm((s) => ({ ...s, allowedYearsText: e.target.value }))}
                />
              </FormField>
              <FormField
                id="dr-extra"
                label="Additional Requirements (optional)"
                className="sm:col-span-2"
              >
                <TextInput
                  id="dr-extra"
                  placeholder="e.g., Strong DSA and backend portfolio"
                  value={form.additionalRequirements}
                  onChange={(e) =>
                    setForm((s) => ({ ...s, additionalRequirements: e.target.value }))
                  }
                />
              </FormField>
              <div className="flex items-center pt-1 sm:col-span-2">
                <Checkbox
                  label="Allow already placed students"
                  checked={form.allowAlreadyPlaced}
                  onChange={(e) =>
                    setForm((s) => ({ ...s, allowAlreadyPlaced: e.target.checked }))
                  }
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Update Drive' : 'Create Drive'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Drive Details Modal */}
      <Modal
        open={Boolean(viewingDrive)}
        onClose={() => setViewingDrive(null)}
        title={viewingDrive?.title ?? ''}
        description={
          viewingDrive
            ? `${viewingDrive.companyName ?? 'Company'} · ${viewingDrive.roleTitle}`
            : undefined
        }
        className="max-w-xl"
      >
        {viewingDrive && (
          <div className="space-y-4 text-[14px]">
            <div className="flex flex-wrap gap-2">
              <Badge variant={statusBadgeVariant(viewingDrive.status)}>
                {labelize(viewingDrive.status)}
              </Badge>
              <Badge variant="neutral">{labelize(viewingDrive.employmentType)}</Badge>
            </div>
            <p className="text-text-2">{viewingDrive.jobDescription}</p>
            <div className="grid grid-cols-2 gap-3 bg-surface-2 p-3 rounded-(--radius-control) border border-border text-[13px] num">
              <div>Location: {viewingDrive.workLocation}</div>
              <div>Openings: {viewingDrive.openingsCount}</div>
              <div>CTC: {formatLpa(viewingDrive.ctcLpa)}</div>
              <div>Stipend: {formatStipend(viewingDrive.stipendMonthly)}</div>
              <div>Deadline: {formatDate(viewingDrive.applicationDeadline)}</div>
              <div>Drive Date: {formatDate(viewingDrive.driveDate)}</div>
            </div>
            <div className="text-[13px] space-y-1">
              <p className="font-semibold text-text">Eligibility Rules</p>
              <p className="text-text-2 num">
                Min CGPA: {viewingDrive.eligibility.minCgpa.toFixed(2)} · Max Backlogs:{' '}
                {viewingDrive.eligibility.maxActiveBacklogs}
              </p>
              <p className="text-text-2">
                Departments:{' '}
                {viewingDrive.eligibility.allowedDepartments.join(', ') || 'All Departments'}
              </p>
              <p className="text-text-2">
                Programs: {viewingDrive.eligibility.allowedPrograms.join(', ') || 'All Programs'}
              </p>
              <p className="text-text-2">
                Batches: {viewingDrive.eligibility.allowedBatches.join(', ') || 'All Batches'}
              </p>
              {viewingDrive.eligibility.additionalRequirements && (
                <p className="text-text-2">
                  Notes: {viewingDrive.eligibility.additionalRequirements}
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Eligibility Pool Modal */}
      <Modal
        open={Boolean(poolDrive)}
        onClose={() => setPoolDrive(null)}
        title={`Eligibility Pool — ${poolDrive?.title ?? ''}`}
        description="Evaluated against configured student placement readiness records."
        className="max-w-3xl max-h-[85vh] overflow-y-auto"
      >
        {poolLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : poolItems.length === 0 ? (
          <EmptyState
            title="No student placement profiles configured"
            description="Configure student academic profiles on Placement Overview first."
          />
        ) : (
          <div className="space-y-3">
            {poolItems.map(({ student, evaluation }) => (
              <div
                key={student.userId}
                className="p-3 rounded-(--radius-control) border border-border bg-surface-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div>
                  <p className="text-[14px] font-semibold text-text">
                    {student.fullName}{' '}
                    <span className="text-[12px] font-normal text-text-2 num">
                      ({student.rollNumber})
                    </span>
                  </p>
                  <p className="text-[12px] text-text-2 num">
                    {student.department} · {student.program} · CGPA {student.cgpa.toFixed(2)} ·
                    Backlogs {student.activeBacklogs}
                  </p>
                  {!evaluation.eligible && (
                    <p className="text-[12px] text-danger mt-1">{evaluation.reasons.join(' | ')}</p>
                  )}
                </div>
                <Badge
                  variant={evaluation.eligible ? 'success' : 'danger'}
                  icon={
                    evaluation.eligible ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    )
                  }
                >
                  {evaluation.eligible ? 'Eligible' : 'Ineligible'}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(statusConfirm)}
        onClose={() => setStatusConfirm(null)}
        onConfirm={() => void handleConfirmStatusChange()}
        title={statusConfirm?.label ?? 'Confirm Drive Update'}
        description={
          statusConfirm
            ? `Change status of "${statusConfirm.drive.title}" to ${labelize(statusConfirm.nextStatus)}?`
            : ''
        }
        confirmLabel={statusConfirm?.label ?? 'Confirm'}
        loading={saving}
      />
    </div>
  );
}
