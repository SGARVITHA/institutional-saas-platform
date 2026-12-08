import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  MapPin,
  Users,
  XCircle,
} from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { DataTable, type DataTableColumn } from '../../shared/components/DataTable';
import { EmptyState } from '../../shared/components/EmptyState';
import { PageHeader } from '../../shared/components/PageHeader';
import { Skeleton } from '../../shared/components/Skeleton';
import { Tabs } from '../../shared/components/Tabs';
import { Toast } from '../../shared/components/Toast';
import { EligibilityRulesEditor } from './EligibilityRulesEditor';
import { PlacementAdapterNotice } from './PlacementAdapterNotice';
import { usePlacementBasePath, usePlacementRole } from './PlacementPathContext';
import {
  getDriveDetail,
  getDriveEligibility,
  getPlacementCatalog,
  listApplications,
  transitionDriveStatus,
  updateDriveEligibility,
  type AcademicCatalog,
  type ApplicationRecord,
  type CompanyRecord,
  type DriveRecord,
  type EligibilityRosterResponse,
  type EligibilityRules,
} from './placementsApi';
import {
  APPLICATION_STATUS_META,
  DRIVE_STATUS_META,
  formatDateTime,
  JOB_TYPE_LABELS,
} from './placementStatus';

export function DriveDetailPage() {
  const basePath = usePlacementBasePath();
  const { id } = useParams<{ id: string }>();
  const role = usePlacementRole();
  const isOfficer = role === 'placement_officer';

  const [tab, setTab] = useState('overview');
  const [drive, setDrive] = useState<DriveRecord | null>(null);
  const [company, setCompany] = useState<CompanyRecord | null>(null);
  const [eligibility, setEligibility] = useState<EligibilityRosterResponse | null>(null);
  const [catalog, setCatalog] = useState<AcademicCatalog | null>(null);
  const [rulesDraft, setRulesDraft] = useState<EligibilityRules | null>(null);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [eligFilter, setEligFilter] = useState<'all' | 'eligible' | 'ineligible'>('all');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingRules, setSavingRules] = useState(false);
  const [toast, setToast] = useState<{ title: string; tone: 'success' | 'danger' } | null>(null);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [detailRes, eligRes, catalogRes, appsRes] = await Promise.all([
        getDriveDetail(id),
        getDriveEligibility(id),
        getPlacementCatalog(),
        listApplications({ driveId: id, page: 1, pageSize: 100 }),
      ]);
      setDrive(detailRes.drive);
      setCompany(detailRes.company);
      setEligibility(eligRes);
      setRulesDraft(eligRes.rules);
      setCatalog(catalogRes);
      setApplications(appsRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load placement drive details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  async function handleSaveRules() {
    if (!id || !rulesDraft) return;
    setSavingRules(true);
    try {
      await updateDriveEligibility(id, rulesDraft);
      setToast({ title: 'Eligibility criteria updated and student counts recalculated.', tone: 'success' });
      await loadDetail();
    } catch (err) {
      setToast({
        title: err instanceof Error ? err.message : 'Failed to save eligibility rules.',
        tone: 'danger',
      });
    } finally {
      setSavingRules(false);
    }
  }

  async function handleDriveStatus(action: 'publish' | 'unpublish' | 'close' | 'archive') {
    if (!drive) return;
    try {
      await transitionDriveStatus(drive.id, action);
      setToast({ title: `Drive status updated (${action}).`, tone: 'success' });
      await loadDetail();
    } catch (err) {
      setToast({
        title: err instanceof Error ? err.message : 'Unable to update drive status.',
        tone: 'danger',
      });
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-14 w-80" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error || !drive) {
    return (
      <div className="space-y-4">
        <Link
          to={`${basePath}/drives`}
          className="inline-flex items-center gap-1.5 text-[13px] text-terracotta-600 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Drives
        </Link>
        <Toast tone="danger" title="Drive unavailable" description={error ?? 'Drive not found.'} />
      </div>
    );
  }

  const filteredStudents = (eligibility?.students ?? []).filter((s) => {
    if (eligFilter === 'eligible') return s.eligible;
    if (eligFilter === 'ineligible') return !s.eligible;
    return true;
  });

  const studentColumns: DataTableColumn<EligibilityRosterResponse['students'][number]>[] = [
    {
      key: 'student',
      header: 'Student',
      render: (s) => (
        <div>
          <p className="font-medium text-text">{s.fullName}</p>
          <p className="text-[12px] text-text-2 num">{s.regNo}</p>
        </div>
      ),
    },
    {
      key: 'academic',
      header: 'Department / Batch',
      render: (s) => (
        <span className="text-text-2 num">
          {s.department} · {s.program} ({s.batch})
        </span>
      ),
    },
    {
      key: 'metrics',
      header: 'CGPA / Backlogs',
      align: 'right',
      render: (s) => (
        <span className="num text-text">
          {s.cgpa.toFixed(2)} CGPA · {s.activeBacklogs} backlogs
        </span>
      ),
    },
    {
      key: 'eligible',
      header: 'Eligibility',
      render: (s) =>
        s.eligible ? (
          <Badge variant="success" icon={<CheckCircle2 className="h-3 w-3" />}>
            Eligible
          </Badge>
        ) : (
          <Badge variant="danger" icon={<XCircle className="h-3 w-3" />}>
            Ineligible
          </Badge>
        ),
    },
    {
      key: 'reasons',
      header: 'Evaluation Notes',
      render: (s) =>
        s.eligible ? (
          <span className="text-[12px] text-text-2">Meets all drive requirements</span>
        ) : (
          <ul className="text-[12px] text-danger space-y-0.5">
            {s.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        ),
    },
  ];

  const applicationColumns: DataTableColumn<ApplicationRecord>[] = [
    {
      key: 'student',
      header: 'Applicant',
      render: (a) => (
        <div>
          <p className="font-medium text-text">{a.studentName}</p>
          <p className="text-[12px] text-text-2 num">
            {a.studentRegNo} · {a.studentDepartment}
          </p>
        </div>
      ),
    },
    {
      key: 'cgpa',
      header: 'CGPA',
      align: 'right',
      render: (a) => <span className="num">{a.studentCgpa.toFixed(2)}</span>,
    },
    {
      key: 'appliedAt',
      header: 'Applied On',
      render: (a) => <span className="text-text-2 num">{formatDateTime(a.appliedAt)}</span>,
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
  ];

  return (
    <div className="space-y-6">
      <div>
        <Link
          to={`${basePath}/drives`}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-terracotta-600 hover:underline mb-3"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Drives
        </Link>

        <PageHeader
          eyebrow={drive.companyName.toUpperCase()}
          title={drive.title}
          subtitle={`${JOB_TYPE_LABELS[drive.jobType]} · ${drive.packageCtc} · ${drive.positionsAvailable} positions`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={DRIVE_STATUS_META[drive.status].badge} dot>
                {DRIVE_STATUS_META[drive.status].label}
              </Badge>
              {isOfficer && drive.status === 'draft' && (
                <Button size="sm" onClick={() => void handleDriveStatus('publish')}>
                  Publish Drive
                </Button>
              )}
              {isOfficer && drive.status === 'published' && (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void handleDriveStatus('unpublish')}
                  >
                    Unpublish
                  </Button>
                  <Button size="sm" onClick={() => void handleDriveStatus('close')}>
                    Close Drive
                  </Button>
                </>
              )}
              {isOfficer && drive.status === 'closed' && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void handleDriveStatus('publish')}
                >
                  Reopen
                </Button>
              )}
            </div>
          }
        />
      </div>

      {toast && <Toast title={toast.title} tone={toast.tone} onDismiss={() => setToast(null)} />}
      {eligibility && <PlacementAdapterNotice source={eligibility.academicDataSource} />}

      <Tabs
        activeId={tab}
        onChange={setTab}
        items={[
          { id: 'overview', label: 'Drive Overview' },
          {
            id: 'eligibility',
            label: `Eligibility (${eligibility?.summary.eligibleCount ?? 0} eligible)`,
          },
          { id: 'applications', label: `Applications (${applications.length})` },
        ]}
      />

      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card padding="lg" className="lg:col-span-8 space-y-5">
            <div>
              <h2 className="text-[16px] font-semibold text-text mb-2">Role Description</h2>
              <p className="text-[14px] text-text leading-relaxed whitespace-pre-line">
                {drive.jobDescription}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-border text-[13px]">
              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-text-2 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-text-2">Work Location</p>
                  <p className="font-medium text-text">{drive.workLocation}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Users className="h-4 w-4 text-text-2 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-text-2">Eligible Students</p>
                  <p className="font-medium text-text num">
                    {eligibility?.summary.eligibleCount ?? 0} of{' '}
                    {eligibility?.summary.totalStudents ?? 0} students
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Calendar className="h-4 w-4 text-text-2 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-text-2">Application Window</p>
                  <p className="font-medium text-text num">
                    {formatDateTime(drive.applicationOpenAt)} →{' '}
                    {formatDateTime(drive.applicationCloseAt)}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Calendar className="h-4 w-4 text-text-2 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-text-2">Drive & Interview Dates</p>
                  <p className="font-medium text-text num">
                    Drive: {formatDateTime(drive.driveDate)} · Interview:{' '}
                    {formatDateTime(drive.interviewDate)}
                  </p>
                </div>
              </div>
            </div>
          </Card>

          <Card variant="tinted" padding="lg" className="lg:col-span-4 space-y-3">
            <h2 className="text-[16px] font-semibold text-text">Partner Company</h2>
            <p className="text-[15px] font-semibold text-text">{company?.name ?? drive.companyName}</p>
            {company && (
              <>
                <p className="text-[13px] text-text-2">
                  {company.industry} · {company.location}
                </p>
                {company.description && (
                  <p className="text-[13px] text-text leading-relaxed">{company.description}</p>
                )}
                <div className="pt-3 border-t border-border text-[12px] text-text-2 space-y-1">
                  {company.contactName && <p>Contact: {company.contactName}</p>}
                  {company.contactEmail && <p>Email: {company.contactEmail}</p>}
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      {tab === 'eligibility' && (
        <div className="space-y-6">
          {catalog && rulesDraft && (
            <Card padding="lg" className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-[16px] font-semibold text-text">Eligibility Configuration</h2>
                  <p className="text-[13px] text-text-2">
                    Configure academic requirements and evaluate student eligibility automatically.
                  </p>
                </div>
                {isOfficer && (
                  <Button onClick={() => void handleSaveRules()} loading={savingRules}>
                    Save Eligibility Rules
                  </Button>
                )}
              </div>

              <EligibilityRulesEditor
                value={rulesDraft}
                onChange={setRulesDraft}
                catalog={catalog}
                disabled={!isOfficer}
              />
            </Card>
          )}

          <Card padding="lg" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-text">Student Eligibility Breakdown</h2>
                <p className="text-[13px] text-text-2 num">
                  {eligibility?.summary.eligibleCount ?? 0} eligible ·{' '}
                  {eligibility?.summary.ineligibleCount ?? 0} ineligible
                </p>
              </div>
              <div className="flex items-center gap-2">
                {(['all', 'eligible', 'ineligible'] as const).map((mode) => (
                  <Button
                    key={mode}
                    size="sm"
                    variant={eligFilter === mode ? 'primary' : 'secondary'}
                    onClick={() => setEligFilter(mode)}
                  >
                    {mode === 'all' ? 'All' : mode === 'eligible' ? 'Eligible' : 'Ineligible'}
                  </Button>
                ))}
              </div>
            </div>

            {filteredStudents.length === 0 ? (
              <EmptyState
                title="No students in this filter"
                description="No student records matched the selected eligibility filter."
              />
            ) : (
              <DataTable
                columns={studentColumns}
                rows={filteredStudents}
                getRowKey={(s) => s.studentId}
              />
            )}
          </Card>
        </div>
      )}

      {tab === 'applications' && (
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-semibold text-text">Drive Applications</h2>
              <p className="text-[13px] text-text-2">
                Students who applied to {drive.title}.
              </p>
            </div>
            <Link
              to={`${basePath}/applications`}
              className="text-[13px] font-medium text-terracotta-600 hover:underline"
            >
              Manage in Applications Console →
            </Link>
          </div>

          {applications.length === 0 ? (
            <EmptyState
              title="No applications submitted yet"
              description="Applications for this drive will appear once eligible students apply."
            />
          ) : (
            <DataTable columns={applicationColumns} rows={applications} getRowKey={(a) => a.id} />
          )}
        </Card>
      )}
    </div>
  );
}
