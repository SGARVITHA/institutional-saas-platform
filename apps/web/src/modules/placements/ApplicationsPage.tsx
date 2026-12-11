import { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, CalendarPlus, ClipboardCheck, ExternalLink, Eye } from 'lucide-react';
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
import { ConfirmDialog } from './ConfirmDialog';
import { formatDateTime, labelize, statusBadgeVariant, toDateTimeLocal } from './placementHelpers';
import {
  placementsApi,
  type ApplicationRecord,
  type ApplicationStage,
  type DriveRecord,
  type InterviewMode,
} from './placementsApi';

const PAGE_SIZE = 10;

export function ApplicationsPage() {
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [drives, setDrives] = useState<DriveRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [driveFilter, setDriveFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'recent' | 'cgpa' | 'name'>('recent');
  const [page, setPage] = useState(1);

  const [detailApp, setDetailApp] = useState<ApplicationRecord | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ApplicationRecord | null>(null);

  const [interviewApp, setInterviewApp] = useState<ApplicationRecord | null>(null);
  const [roundNumber, setRoundNumber] = useState(1);
  const [roundName, setRoundName] = useState('Technical Interview');
  const [mode, setMode] = useState<InterviewMode>('online');
  const [scheduledAt, setScheduledAt] = useState(() =>
    toDateTimeLocal(new Date(Date.now() + 2 * 86400000).toISOString())
  );
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [locationOrLink, setLocationOrLink] = useState('');
  const [interviewerName, setInterviewerName] = useState('');
  const [saving, setSaving] = useState(false);

  const [offerApp, setOfferApp] = useState<ApplicationRecord | null>(null);
  const [offeredRole, setOfferedRole] = useState('');
  const [packageCtcLpa, setPackageCtcLpa] = useState(8);
  const [joiningDate, setJoiningDate] = useState('');
  const [offerDeadline, setOfferDeadline] = useState('');
  const [offerReference, setOfferReference] = useState('');
  const [offerNotes, setOfferNotes] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [appsData, drivesData] = await Promise.all([
        placementsApi.listApplications(),
        placementsApi.listDrives(),
      ]);
      setApplications(appsData);
      setDrives(drivesData);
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

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = applications.filter((app) => {
      if (driveFilter !== 'all' && app.driveId !== driveFilter) return false;
      if (stageFilter !== 'all' && app.stage !== stageFilter) return false;
      if (deptFilter !== 'all' && app.department !== deptFilter) return false;
      if (!q) return true;
      return (
        app.studentName.toLowerCase().includes(q) ||
        (app.rollNumber?.toLowerCase().includes(q) ?? false) ||
        (app.driveTitle?.toLowerCase().includes(q) ?? false) ||
        (app.companyName?.toLowerCase().includes(q) ?? false)
      );
    });
    if (sortBy === 'cgpa') {
      return [...list].sort((a, b) => (b.cgpa ?? 0) - (a.cgpa ?? 0));
    }
    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.studentName.localeCompare(b.studentName));
    }
    return list;
  }, [applications, deptFilter, driveFilter, search, sortBy, stageFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredApps.length / PAGE_SIZE));
  const pagedApps = useMemo(
    () => filteredApps.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredApps, page]
  );

  const handleStageChange = async (
    app: ApplicationRecord,
    stage: Exclude<ApplicationStage, 'withdrawn'>
  ) => {
    if (stage === 'rejected') {
      setRejectTarget(app);
      return;
    }
    try {
      await placementsApi.updateApplicationStage(app.id, { stage });
      setNotice(`${app.studentName} moved to ${labelize(stage)}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update application stage.');
    }
  };

  const confirmReject = async () => {
    if (!rejectTarget) return;
    setSaving(true);
    try {
      await placementsApi.updateApplicationStage(rejectTarget.id, { stage: 'rejected' });
      setNotice(`${rejectTarget.studentName} marked as Rejected.`);
      setRejectTarget(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reject application.');
    } finally {
      setSaving(false);
    }
  };

  const openScheduleModal = (app: ApplicationRecord) => {
    setInterviewApp(app);
    setRoundNumber(app.interviews.length + 1);
    setRoundName(`Round ${app.interviews.length + 1} — Technical / HR`);
    setMode('online');
    setLocationOrLink('');
    setInterviewerName('');
  };

  const openOfferModal = (app: ApplicationRecord) => {
    setOfferApp(app);
    setOfferedRole(app.roleTitle ?? '');
    setPackageCtcLpa(app.ctcLpa ?? 8);
    setJoiningDate('');
    setOfferDeadline('');
    setOfferReference('');
    setOfferNotes('');
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interviewApp) return;
    setSaving(true);
    try {
      await placementsApi.scheduleInterview(interviewApp.id, {
        roundNumber,
        roundName,
        mode,
        scheduledAt: new Date(scheduledAt).toISOString(),
        durationMinutes,
        locationOrLink: locationOrLink.trim() || undefined,
        interviewerName: interviewerName.trim() || undefined,
      });
      setInterviewApp(null);
      setNotice('Interview round scheduled.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to schedule interview.');
    } finally {
      setSaving(false);
    }
  };

  const handleOfferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerApp) return;
    setSaving(true);
    try {
      await placementsApi.issueOffer(offerApp.id, {
        offeredRole,
        packageCtcLpa,
        joiningDate: joiningDate || undefined,
        offerDeadline: offerDeadline || undefined,
        offerReference: offerReference.trim() || undefined,
        notes: offerNotes.trim() || undefined,
      });
      setOfferApp(null);
      setNotice('Offer issued to candidate.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to issue offer.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Placements', href: '/placements' }, { label: 'Applications' }]} />
      <PageHeader
        eyebrow="CampusOps · Placements"
        title="Applications"
        subtitle="Review student applications, shortlist candidates, schedule interview rounds, and issue offers."
      />

      {error && <Toast tone="danger" title="Error" description={error} onDismiss={() => setError(null)} />}
      {notice && (
        <Toast tone="success" title="Updated" description={notice} onDismiss={() => setNotice(null)} />
      )}

      <Card padding="sm" className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-4">
          <SearchInput
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search student, roll no, company, or drive..."
            aria-label="Search applications"
          />
        </div>
        <div className="md:col-span-3">
          <Select
            aria-label="Filter by drive"
            value={driveFilter}
            onChange={(e) => {
              setDriveFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All drives' },
              ...drives.map((d) => ({ value: d.id, label: d.title })),
            ]}
          />
        </div>
        <div className="md:col-span-2">
          <Select
            aria-label="Filter by stage"
            value={stageFilter}
            onChange={(e) => {
              setStageFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All stages' },
              { value: 'applied', label: 'Applied' },
              { value: 'shortlisted', label: 'Shortlisted' },
              { value: 'assessment', label: 'Assessment' },
              { value: 'interview', label: 'Interview' },
              { value: 'selected', label: 'Selected' },
              { value: 'rejected', label: 'Rejected' },
              { value: 'withdrawn', label: 'Withdrawn' },
            ]}
          />
        </div>
        <div className="md:col-span-1">
          <Select
            aria-label="Filter by department"
            value={deptFilter}
            onChange={(e) => {
              setDeptFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'Depts' },
              ...departments.map((d) => ({ value: d, label: d })),
            ]}
          />
        </div>
        <div className="md:col-span-2">
          <Select
            aria-label="Sort applications"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'recent' | 'cgpa' | 'name')}
            options={[
              { value: 'recent', label: 'Sort: Recent' },
              { value: 'cgpa', label: 'Sort: CGPA' },
              { value: 'name', label: 'Sort: Name' },
            ]}
          />
        </div>
      </Card>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : filteredApps.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="h-5 w-5" aria-hidden="true" />}
          title="No matching applications"
          description="Student applications for open drives will appear here."
        />
      ) : (
        <Card padding="none">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[14px]">
              <thead className="bg-surface-2 border-b border-border text-[12px] font-medium text-text-2">
                <tr>
                  <th className="px-4 py-3">Candidate</th>
                  <th className="px-4 py-3">Drive & Company</th>
                  <th className="px-4 py-3">Applied</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pagedApps.map((app) => (
                  <tr key={app.id} className="bg-surface">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-text">{app.studentName}</p>
                      <p className="text-[12px] text-text-2 num">
                        {app.rollNumber || '—'} · {app.department || '—'} · CGPA{' '}
                        {app.cgpa !== null ? app.cgpa.toFixed(2) : '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-text">{app.companyName}</p>
                      <p className="text-[12px] text-text-2">{app.driveTitle}</p>
                    </td>
                    <td className="px-4 py-3.5 text-[12px] text-text-2 num">
                      {formatDateTime(app.appliedAt)}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={statusBadgeVariant(app.stage)}>{labelize(app.stage)}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDetailApp(app)}
                          aria-label={`Inspect ${app.studentName}`}
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        {app.stage !== 'withdrawn' && (
                          <>
                            <div className="w-36">
                              <Select
                                aria-label={`Stage for ${app.studentName}`}
                                value={app.stage}
                                onChange={(e) =>
                                  void handleStageChange(
                                    app,
                                    e.target.value as Exclude<ApplicationStage, 'withdrawn'>
                                  )
                                }
                                options={[
                                  { value: 'applied', label: 'Applied' },
                                  { value: 'shortlisted', label: 'Shortlisted' },
                                  { value: 'assessment', label: 'Assessment' },
                                  { value: 'interview', label: 'Interview' },
                                  { value: 'selected', label: 'Selected' },
                                  { value: 'rejected', label: 'Rejected' },
                                ]}
                              />
                            </div>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => openScheduleModal(app)}
                            >
                              <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                              Interview
                            </Button>
                            {!app.offer && app.stage !== 'rejected' && (
                              <Button size="sm" variant="primary" onClick={() => openOfferModal(app)}>
                                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                                Offer
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 border-t border-border flex items-center justify-between text-[13px] text-text-2">
            <span className="num">
              Page {page} of {totalPages} ({filteredApps.length} applications)
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Application Detail Modal */}
      <Modal
        open={Boolean(detailApp)}
        onClose={() => setDetailApp(null)}
        title={detailApp?.studentName ?? 'Application Details'}
        description={
          detailApp ? `${detailApp.companyName ?? ''} — ${detailApp.driveTitle ?? ''}` : undefined
        }
        className="max-w-lg"
      >
        {detailApp && (
          <div className="space-y-3 text-[14px]">
            <div className="flex items-center gap-2">
              <Badge variant={statusBadgeVariant(detailApp.stage)}>
                {labelize(detailApp.stage)}
              </Badge>
              <span className="text-[12px] text-text-2 num">
                {detailApp.rollNumber} · {detailApp.department} · CGPA{' '}
                {detailApp.cgpa !== null ? detailApp.cgpa.toFixed(2) : '—'}
              </span>
            </div>
            {detailApp.resumeUrl && (
              <a
                href={detailApp.resumeUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-terracotta-600 hover:underline text-[13px]"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                View Candidate Resume
              </a>
            )}
            <div className="bg-surface-2 p-3 rounded-(--radius-control) border border-border">
              <p className="text-[12px] font-semibold text-text-2">Cover Note</p>
              <p className="text-text mt-1">{detailApp.coverNote || 'No cover note submitted.'}</p>
            </div>
            {detailApp.officerNotes && (
              <div className="bg-surface-2 p-3 rounded-(--radius-control) border border-border">
                <p className="text-[12px] font-semibold text-text-2">Officer Notes</p>
                <p className="text-text mt-1">{detailApp.officerNotes}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        onConfirm={() => void confirmReject()}
        title="Reject Candidate Application"
        description={
          rejectTarget
            ? `Mark ${rejectTarget.studentName}'s application for ${rejectTarget.driveTitle ?? 'this drive'} as Rejected?`
            : ''
        }
        confirmLabel="Reject Application"
        confirmVariant="danger"
        loading={saving}
      />

      {/* Schedule Interview Modal */}
      <Modal
        open={Boolean(interviewApp)}
        onClose={() => setInterviewApp(null)}
        title="Schedule Interview Round"
        description={interviewApp ? `Candidate: ${interviewApp.studentName}` : undefined}
        className="max-w-lg"
      >
        <form onSubmit={(e) => void handleScheduleSubmit(e)} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <FormField id="iv-round-num" label="Round #" required>
              <TextInput
                id="iv-round-num"
                type="number"
                min="1"
                required
                value={roundNumber}
                onChange={(e) => setRoundNumber(Math.max(1, Number(e.target.value)))}
              />
            </FormField>
            <FormField id="iv-mode" label="Mode">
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
          </div>
          <FormField id="iv-round-name" label="Round Name" required>
            <TextInput
              id="iv-round-name"
              required
              value={roundName}
              onChange={(e) => setRoundName(e.target.value)}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField id="iv-scheduled-at" label="Scheduled At" required>
              <TextInput
                id="iv-scheduled-at"
                type="datetime-local"
                required
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
              />
            </FormField>
            <FormField id="iv-duration" label="Duration (mins)" required>
              <TextInput
                id="iv-duration"
                type="number"
                min="10"
                required
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Math.max(10, Number(e.target.value)))}
              />
            </FormField>
          </div>
          <FormField id="iv-location" label="Meeting Link or Room">
            <TextInput
              id="iv-location"
              value={locationOrLink}
              onChange={(e) => setLocationOrLink(e.target.value)}
            />
          </FormField>
          <FormField id="iv-interviewer" label="Interviewer">
            <TextInput
              id="iv-interviewer"
              value={interviewerName}
              onChange={(e) => setInterviewerName(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setInterviewApp(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Schedule
            </Button>
          </div>
        </form>
      </Modal>

      {/* Issue Offer Modal */}
      <Modal
        open={Boolean(offerApp)}
        onClose={() => setOfferApp(null)}
        title="Issue Placement Offer"
        description={offerApp ? `Candidate: ${offerApp.studentName}` : undefined}
        className="max-w-lg"
      >
        <form onSubmit={(e) => void handleOfferSubmit(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField id="of-role" label="Offered Role" required>
              <TextInput
                id="of-role"
                required
                value={offeredRole}
                onChange={(e) => setOfferedRole(e.target.value)}
              />
            </FormField>
            <FormField id="of-ctc" label="Package CTC (LPA)" required>
              <TextInput
                id="of-ctc"
                type="number"
                step="0.25"
                min="0"
                required
                value={packageCtcLpa}
                onChange={(e) => setPackageCtcLpa(Number(e.target.value) || 0)}
              />
            </FormField>
            <FormField id="of-joining" label="Joining Date">
              <TextInput
                id="of-joining"
                type="date"
                value={joiningDate}
                onChange={(e) => setJoiningDate(e.target.value)}
              />
            </FormField>
            <FormField id="of-deadline" label="Offer Deadline">
              <TextInput
                id="of-deadline"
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
            />
          </FormField>
          <FormField id="of-notes" label="Notes">
            <textarea
              id="of-notes"
              rows={2}
              value={offerNotes}
              onChange={(e) => setOfferNotes(e.target.value)}
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setOfferApp(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Issue Offer
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
