import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Award, CalendarClock, Download, ExternalLink, Eye, FileText } from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { Breadcrumb } from '../../shared/components/Breadcrumb';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { EmptyState } from '../../shared/components/EmptyState';
import { FormField } from '../../shared/components/FormField';
import { Modal } from '../../shared/components/Modal';
import { PageHeader } from '../../shared/components/PageHeader';
import { SearchInput } from '../../shared/components/SearchInput';
import { Select } from '../../shared/components/Select';
import { Skeleton } from '../../shared/components/Skeleton';
import { TextInput } from '../../shared/components/TextInput';
import { Toast } from '../../shared/components/Toast';
import {
  downloadCsv,
  formatDateTime,
  formatLpa,
  labelize,
  statusBadgeVariant,
  toDateTimeLocal,
} from './placementHelpers';
import {
  placementsApi,
  type ApplicationRecord,
  type ApplicationStage,
  type CompanyRecord,
  type DriveRecord,
  type InterviewMode,
} from './placementsApi';

const PAGE_SIZE = 10;

export function ApplicationsPage() {
  const [searchParams] = useSearchParams();
  const initialDriveId = searchParams.get('driveId') ?? 'all';

  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [drives, setDrives] = useState<DriveRecord[]>([]);
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [companyFilter, setCompanyFilter] = useState('all');
  const [driveFilter, setDriveFilter] = useState(initialDriveId);
  const [deptFilter, setDeptFilter] = useState('all');
  const [batchFilter, setBatchFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'cgpa' | 'name'>('newest');
  const [page, setPage] = useState(1);

  const [reviewApp, setReviewApp] = useState<ApplicationRecord | null>(null);
  const [nextStage, setNextStage] = useState<Exclude<ApplicationStage, 'withdrawn'>>('under_review');
  const [officerNotes, setOfficerNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [savingStage, setSavingStage] = useState(false);

  const [interviewApp, setInterviewApp] = useState<ApplicationRecord | null>(null);
  const [roundNumber, setRoundNumber] = useState(1);
  const [roundName, setRoundName] = useState('Technical Interview');
  const [mode, setMode] = useState<InterviewMode>('online');
  const [scheduledAt, setScheduledAt] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [locationOrLink, setLocationOrLink] = useState('');
  const [interviewerName, setInterviewerName] = useState('');
  const [scheduling, setScheduling] = useState(false);

  const [offerApp, setOfferApp] = useState<ApplicationRecord | null>(null);
  const [offeredRole, setOfferedRole] = useState('');
  const [packageCtcLpa, setPackageCtcLpa] = useState(8);
  const [joiningDate, setJoiningDate] = useState('');
  const [offerDeadline, setOfferDeadline] = useState('');
  const [offerReference, setOfferReference] = useState('');
  const [issuingOffer, setIssuingOffer] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [appsData, drivesData, companiesData] = await Promise.all([
        placementsApi.listApplications(),
        placementsApi.listDrives(),
        placementsApi.listCompanies(),
      ]);
      setApplications(appsData);
      setDrives(drivesData);
      setCompanies(companiesData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load applications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const departments = useMemo(
    () =>
      Array.from(
        new Set(applications.map((a) => a.department).filter((d): d is string => Boolean(d)))
      ).sort(),
    [applications]
  );

  const batches = useMemo(
    () =>
      Array.from(
        new Set(applications.map((a) => a.batch).filter((b): b is string => Boolean(b)))
      ).sort(),
    [applications]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = applications.filter((a) => {
      if (companyFilter !== 'all' && a.companyId !== companyFilter) return false;
      if (driveFilter !== 'all' && a.driveId !== driveFilter) return false;
      if (deptFilter !== 'all' && a.department !== deptFilter) return false;
      if (batchFilter !== 'all' && a.batch !== batchFilter) return false;
      if (stageFilter !== 'all' && a.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        a.studentName.toLowerCase().includes(q) ||
        (a.rollNumber ?? '').toLowerCase().includes(q) ||
        (a.companyName ?? '').toLowerCase().includes(q) ||
        (a.driveTitle ?? '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'cgpa') return (b.cgpa ?? 0) - (a.cgpa ?? 0);
      if (sortBy === 'name') return a.studentName.localeCompare(b.studentName);
      return b.appliedAt.localeCompare(a.appliedAt);
    });
  }, [
    applications,
    search,
    companyFilter,
    driveFilter,
    deptFilter,
    batchFilter,
    stageFilter,
    sortBy,
  ]);

  const handleExportCsv = () => {
    downloadCsv(
      'placement-applications.csv',
      ['Candidate', 'Roll Number', 'Department', 'Batch', 'CGPA', 'Company', 'Drive', 'Stage', 'Applied'],
      filtered.map((a) => [
        a.studentName,
        a.rollNumber ?? '',
        a.department ?? '',
        a.batch ?? '',
        a.cgpa !== null ? a.cgpa.toFixed(2) : '',
        a.companyName ?? '',
        a.driveTitle ?? '',
        labelize(a.stage),
        a.appliedAt,
      ])
    );
  };

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page, totalPages]);

  const openReview = (app: ApplicationRecord) => {
    setReviewApp(app);
    setNextStage(app.stage === 'withdrawn' ? 'under_review' : app.stage);
    setOfficerNotes(app.officerNotes ?? '');
    setRejectionReason(app.rejectionReason ?? '');
  };

  const handleStageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewApp) return;
    setSavingStage(true);
    setError(null);
    try {
      await placementsApi.updateApplicationStage(reviewApp.id, {
        stage: nextStage,
        officerNotes: officerNotes.trim(),
        rejectionReason: nextStage === 'rejected' ? rejectionReason.trim() : undefined,
      });
      setNotice(`Application for ${reviewApp.studentName} updated to ${labelize(nextStage)}.`);
      setReviewApp(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update application stage.');
    } finally {
      setSavingStage(false);
    }
  };

  const openInterviewModal = (app: ApplicationRecord) => {
    setInterviewApp(app);
    setRoundNumber(app.interviews.length + 1);
    setRoundName(`Round ${app.interviews.length + 1}`);
    setMode('online');
    setScheduledAt(toDateTimeLocal(new Date(Date.now() + 2 * 86400000).toISOString()));
    setDurationMinutes(45);
    setLocationOrLink('');
    setInterviewerName('');
  };

  const handleScheduleInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interviewApp) return;
    setScheduling(true);
    setError(null);
    try {
      await placementsApi.scheduleInterview(interviewApp.id, {
        roundNumber,
        roundName: roundName.trim(),
        mode,
        scheduledAt: new Date(scheduledAt).toISOString(),
        durationMinutes,
        locationOrLink: locationOrLink.trim(),
        interviewerName: interviewerName.trim(),
      });
      setNotice(`Interview scheduled for ${interviewApp.studentName}.`);
      setInterviewApp(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to schedule interview.');
    } finally {
      setScheduling(false);
    }
  };

  const openOfferModal = (app: ApplicationRecord) => {
    setOfferApp(app);
    setOfferedRole(app.roleTitle ?? '');
    setPackageCtcLpa(app.ctcLpa ?? 8);
    setJoiningDate('');
    setOfferDeadline('');
    setOfferReference('');
  };

  const handleIssueOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerApp) return;
    setIssuingOffer(true);
    setError(null);
    try {
      await placementsApi.issueOffer(offerApp.id, {
        offeredRole: offeredRole.trim(),
        packageCtcLpa: Number(packageCtcLpa),
        joiningDate: joiningDate || undefined,
        offerDeadline: offerDeadline || undefined,
        offerReference: offerReference.trim() || undefined,
      });
      setNotice(`Offer issued to ${offerApp.studentName}.`);
      setOfferApp(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to issue offer.');
    } finally {
      setIssuingOffer(false);
    }
  };

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Placements', href: '/placements' }, { label: 'Applications' }]} />

      <PageHeader
        title="Candidate Applications"
        subtitle="Review student applications, advance recruitment stages, schedule interviews, and issue offers."
        actions={
          <Button
            variant="secondary"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
          >
            Export CSV
          </Button>
        }
      />

      {error && <Toast tone="danger" title="Error" description={error} onDismiss={() => setError(null)} />}
      {notice && (
        <Toast tone="success" title="Updated" description={notice} onDismiss={() => setNotice(null)} />
      )}

      <Card padding="md">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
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
              placeholder="Search student, roll no, company, or drive..."
            />
          </div>
          <div className="md:col-span-2">
            <Select
              aria-label="Filter by company"
              value={companyFilter}
              onChange={(e) => {
                setCompanyFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All Companies' },
                ...companies.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </div>
          <div className="md:col-span-2">
            <Select
              aria-label="Filter by drive"
              value={driveFilter}
              onChange={(e) => {
                setDriveFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All Drives' },
                ...drives.map((d) => ({ value: d.id, label: `${d.companyName ?? 'Co'} — ${d.title}` })),
              ]}
            />
          </div>
          <div className="md:col-span-2 flex gap-2">
            <Select
              aria-label="Filter by department"
              value={deptFilter}
              onChange={(e) => {
                setDeptFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All Depts' },
                ...departments.map((d) => ({ value: d, label: d })),
              ]}
            />
            <Select
              aria-label="Filter by batch"
              value={batchFilter}
              onChange={(e) => {
                setBatchFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All Batches' },
                ...batches.map((b) => ({ value: b, label: b })),
              ]}
            />
          </div>
          <div className="md:col-span-2 flex gap-2">
            <Select
              aria-label="Filter by stage"
              value={stageFilter}
              onChange={(e) => {
                setStageFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All Stages' },
                { value: 'applied', label: 'Applied' },
                { value: 'under_review', label: 'Under Review' },
                { value: 'shortlisted', label: 'Shortlisted' },
                { value: 'assessment', label: 'Assessment' },
                { value: 'interview', label: 'Interview' },
                { value: 'selected', label: 'Selected' },
                { value: 'rejected', label: 'Rejected' },
                { value: 'withdrawn', label: 'Withdrawn' },
              ]}
            />
            <Select
              aria-label="Sort applications"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as 'newest' | 'cgpa' | 'name');
                setPage(1);
              }}
              options={[
                { value: 'newest', label: 'Newest' },
                { value: 'cgpa', label: 'CGPA' },
                { value: 'name', label: 'Name' },
              ]}
            />
          </div>
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : paged.length === 0 ? (
        <EmptyState
          title="No applications found"
          description="Student applications for open placement drives will appear here."
          icon={<FileText className="h-5 w-5" />}
        />
      ) : (
        <Card padding="none">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-surface-2">
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Candidate</th>
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Drive & Company</th>
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Academics</th>
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Stage</th>
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Applied</th>
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider">
                {paged.map((app) => (
                  <tr key={app.id} className="hover:bg-ivory transition-colors">
                    <td className="py-3 px-4">
                      <p className="text-[13px] font-semibold text-text">{app.studentName}</p>
                      <p className="text-[12px] text-text-2 num">{app.rollNumber ?? '—'}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-[13px] font-medium text-text">
                        {app.companyName ?? 'Company'}
                      </p>
                      <p className="text-[12px] text-text-2">
                        {app.driveTitle ?? 'Drive'} · {app.ctcLpa ? formatLpa(app.ctcLpa) : '—'}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-[13px] text-text-2 num">
                      {app.department ?? '—'} ·{' '}
                      {app.cgpa !== null ? `${app.cgpa.toFixed(2)} CGPA` : '—'}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={statusBadgeVariant(app.stage)}>{labelize(app.stage)}</Badge>
                    </td>
                    <td className="py-3 px-4 text-[12px] text-text-2 num">
                      {formatDateTime(app.appliedAt)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                          onClick={() => openReview(app)}
                        >
                          Review
                        </Button>
                        {app.stage !== 'withdrawn' && app.stage !== 'rejected' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            leftIcon={<CalendarClock className="h-3.5 w-3.5" />}
                            onClick={() => openInterviewModal(app)}
                          >
                            Interview
                          </Button>
                        )}
                        {!app.offer &&
                          app.stage !== 'withdrawn' &&
                          app.stage !== 'rejected' && (
                            <Button
                              variant="primary"
                              size="sm"
                              leftIcon={<Award className="h-3.5 w-3.5" />}
                              onClick={() => openOfferModal(app)}
                            >
                              Offer
                            </Button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border text-[13px] text-text-2">
              <span className="num">
                Page {Math.min(page, totalPages)} of {totalPages} ({filtered.length} applications)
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
        </Card>
      )}

      {/* Review & Stage History Modal */}
      <Modal
        open={Boolean(reviewApp)}
        onClose={() => setReviewApp(null)}
        title={`Review — ${reviewApp?.studentName ?? ''}`}
        description={
          reviewApp ? `${reviewApp.companyName ?? 'Company'} · ${reviewApp.driveTitle ?? ''}` : undefined
        }
        className="max-w-2xl"
      >
        {reviewApp && (
          <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
            <div className="p-3 rounded-(--radius-control) bg-surface-2 border border-border text-[13px] space-y-1">
              <p className="font-medium text-text num">
                {reviewApp.rollNumber ?? 'No roll no'} · {reviewApp.department ?? '—'} ·{' '}
                {reviewApp.program ?? '—'} · CGPA{' '}
                {reviewApp.cgpa !== null ? reviewApp.cgpa.toFixed(2) : '—'}
              </p>
              {reviewApp.resumeUrl && (
                <a
                  href={reviewApp.resumeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-terracotta-600 hover:underline"
                >
                  View Submitted Resume <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              {reviewApp.coverNote && (
                <p className="text-text-2 pt-1">Cover Note: {reviewApp.coverNote}</p>
              )}
            </div>

            <div>
              <h3 className="text-[13px] font-semibold text-text mb-2">Application Stage History</h3>
              {reviewApp.history.length === 0 ? (
                <p className="text-[12px] text-text-2">Submitted on {formatDateTime(reviewApp.appliedAt)}</p>
              ) : (
                <div className="space-y-2 border-l-2 border-border pl-3">
                  {reviewApp.history.map((h) => (
                    <div key={h.id} className="text-[12px]">
                      <p className="font-medium text-text">
                        {h.fromStage ? `${labelize(h.fromStage)} → ` : ''}
                        {labelize(h.toStage)}
                      </p>
                      {h.note && <p className="text-text-2">{h.note}</p>}
                      <p className="text-text-2 num">{formatDateTime(h.createdAt)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {reviewApp.stage === 'withdrawn' ? (
              <Toast
                tone="info"
                title="Withdrawn by student"
                description="Withdrawn applications cannot be moved to another stage."
              />
            ) : (
              <form onSubmit={handleStageSubmit} className="space-y-3 pt-2 border-t border-border">
                <FormField id="app-stage" label="Update Stage" required>
                  <Select
                    id="app-stage"
                    value={nextStage}
                    onChange={(e) =>
                      setNextStage(e.target.value as Exclude<ApplicationStage, 'withdrawn'>)
                    }
                    options={[
                      { value: 'applied', label: 'Applied' },
                      { value: 'under_review', label: 'Under Review' },
                      { value: 'shortlisted', label: 'Shortlisted' },
                      { value: 'assessment', label: 'Assessment' },
                      { value: 'interview', label: 'Interview' },
                      { value: 'selected', label: 'Selected' },
                      { value: 'rejected', label: 'Rejected' },
                    ]}
                  />
                </FormField>

                {nextStage === 'rejected' && (
                  <FormField id="app-reject" label="Rejection Reason (shared with student)">
                    <TextInput
                      id="app-reject"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="e.g., Did not meet technical assessment cutoff"
                    />
                  </FormField>
                )}

                <FormField id="app-notes" label="Officer Review Notes">
                  <textarea
                    id="app-notes"
                    rows={2}
                    value={officerNotes}
                    onChange={(e) => setOfficerNotes(e.target.value)}
                    className="w-full rounded-(--radius-control) border border-input-border bg-surface p-3 text-[14px] text-text"
                  />
                </FormField>

                <div className="flex justify-end gap-2">
                  <Button variant="secondary" onClick={() => setReviewApp(null)}>
                    Close
                  </Button>
                  <Button type="submit" variant="primary" loading={savingStage}>
                    Save Stage
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </Modal>

      {/* Schedule Interview Modal */}
      <Modal
        open={Boolean(interviewApp)}
        onClose={() => setInterviewApp(null)}
        title={`Schedule Interview — ${interviewApp?.studentName ?? ''}`}
        className="max-w-xl"
      >
        <form onSubmit={handleScheduleInterview} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField id="iv-round" label="Round Number" required>
              <TextInput
                id="iv-round"
                type="number"
                min={1}
                value={roundNumber}
                onChange={(e) => setRoundNumber(Number(e.target.value))}
                required
              />
            </FormField>
            <FormField id="iv-name" label="Round Name" required>
              <TextInput
                id="iv-name"
                value={roundName}
                onChange={(e) => setRoundName(e.target.value)}
                required
              />
            </FormField>
            <FormField id="iv-mode" label="Interview Mode" required>
              <Select
                id="iv-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as InterviewMode)}
                options={[
                  { value: 'online', label: 'Online' },
                  { value: 'in_person', label: 'In Person' },
                  { value: 'phone', label: 'Phone' },
                ]}
              />
            </FormField>
            <FormField id="iv-dur" label="Duration (Minutes)" required>
              <TextInput
                id="iv-dur"
                type="number"
                min={10}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                required
              />
            </FormField>
            <FormField id="iv-when" label="Scheduled Date & Time" required>
              <TextInput
                id="iv-when"
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                required
              />
            </FormField>
            <FormField id="iv-interviewer" label="Interviewer">
              <TextInput
                id="iv-interviewer"
                value={interviewerName}
                onChange={(e) => setInterviewerName(e.target.value)}
              />
            </FormField>
          </div>
          <FormField id="iv-link" label="Meeting Link or Venue">
            <TextInput
              id="iv-link"
              value={locationOrLink}
              onChange={(e) => setLocationOrLink(e.target.value)}
              placeholder="https:// or Seminar Hall B"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setInterviewApp(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={scheduling}>
              Schedule Interview
            </Button>
          </div>
        </form>
      </Modal>

      {/* Issue Offer Modal */}
      <Modal
        open={Boolean(offerApp)}
        onClose={() => setOfferApp(null)}
        title={`Issue Offer — ${offerApp?.studentName ?? ''}`}
        className="max-w-xl"
      >
        <form onSubmit={handleIssueOffer} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField id="of-role" label="Offered Role" required>
              <TextInput
                id="of-role"
                value={offeredRole}
                onChange={(e) => setOfferedRole(e.target.value)}
                required
              />
            </FormField>
            <FormField id="of-ctc" label="Package CTC (LPA)" required>
              <TextInput
                id="of-ctc"
                type="number"
                step="0.1"
                min={0}
                value={packageCtcLpa}
                onChange={(e) => setPackageCtcLpa(Number(e.target.value))}
                required
              />
            </FormField>
            <FormField id="of-join" label="Joining Date">
              <TextInput
                id="of-join"
                type="date"
                value={joiningDate}
                onChange={(e) => setJoiningDate(e.target.value)}
              />
            </FormField>
            <FormField id="of-dead" label="Response Deadline">
              <TextInput
                id="of-dead"
                type="date"
                value={offerDeadline}
                onChange={(e) => setOfferDeadline(e.target.value)}
              />
            </FormField>
          </div>
          <FormField id="of-ref" label="Offer Reference">
            <TextInput
              id="of-ref"
              value={offerReference}
              onChange={(e) => setOfferReference(e.target.value)}
              placeholder="e.g., RMK-2027-014"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOfferApp(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={issuingOffer}>
              Issue Offer
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
