import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Briefcase,
  Calendar,
  CheckCircle2,
  MapPin,
  Megaphone,
  XCircle,
} from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { EmptyState } from '../../shared/components/EmptyState';
import { FormField } from '../../shared/components/FormField';
import { Modal } from '../../shared/components/Modal';
import { PageHeader } from '../../shared/components/PageHeader';
import { Skeleton } from '../../shared/components/Skeleton';
import { Tabs } from '../../shared/components/Tabs';
import { TextInput } from '../../shared/components/TextInput';
import { Toast } from '../../shared/components/Toast';
import { PlacementAdapterNotice } from './PlacementAdapterNotice';
import {
  applyToDrive,
  getApplicationDetail,
  getStudentPlacementOverview,
  withdrawApplication,
  type ApplicationRecord,
  type StudentDriveItem,
  type StudentOverviewResponse,
} from './placementsApi';
import {
  APPLICATION_STATUS_META,
  formatDateTime,
  formatShortDate,
  JOB_TYPE_LABELS,
} from './placementStatus';

export function StudentPlacementsPage() {
  const [data, setData] = useState<StudentOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; tone: 'success' | 'danger' } | null>(null);
  const [tab, setTab] = useState('drives');
  const [eligibleOnly, setEligibleOnly] = useState(false);

  const [applyTarget, setApplyTarget] = useState<StudentDriveItem | null>(null);
  const [studentNote, setStudentNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [selectedApp, setSelectedApp] = useState<ApplicationRecord | null>(null);
  const [appDetailOpen, setAppDetailOpen] = useState(false);
  const [loadingAppDetail, setLoadingAppDetail] = useState(false);
  const [withdrawReason, setWithdrawReason] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getStudentPlacementOverview();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load placement opportunities.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  async function handleApply(e: React.FormEvent) {
    e.preventDefault();
    if (!applyTarget) return;
    setSubmitting(true);
    try {
      await applyToDrive(applyTarget.id, studentNote.trim());
      setToast({
        title: `Application submitted to ${applyTarget.companyName} (${applyTarget.title}).`,
        tone: 'success',
      });
      setApplyTarget(null);
      setStudentNote('');
      await loadOverview();
    } catch (err) {
      setToast({
        title: err instanceof Error ? err.message : 'Unable to submit application.',
        tone: 'danger',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function openApplicationTimeline(app: ApplicationRecord) {
    setAppDetailOpen(true);
    setLoadingAppDetail(true);
    setSelectedApp(app);
    setWithdrawReason('');
    try {
      const full = await getApplicationDetail(app.id);
      setSelectedApp(full);
    } catch (err) {
      setToast({
        title: err instanceof Error ? err.message : 'Unable to load application history.',
        tone: 'danger',
      });
    } finally {
      setLoadingAppDetail(false);
    }
  }

  async function handleWithdraw() {
    if (!selectedApp) return;
    setWithdrawing(true);
    try {
      const updated = await withdrawApplication(selectedApp.id, withdrawReason.trim());
      setSelectedApp(updated);
      setToast({ title: 'Application withdrawn.', tone: 'success' });
      await loadOverview();
    } catch (err) {
      setToast({
        title: err instanceof Error ? err.message : 'Unable to withdraw application.',
        tone: 'danger',
      });
    } finally {
      setWithdrawing(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-14 w-72" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <PageHeader title="Campus Placements" subtitle="Eligible opportunities and your application status." />
        <Toast tone="danger" title="Unable to load placements" description={error ?? 'Unknown error'} />
      </div>
    );
  }

  const displayedDrives = eligibleOnly ? data.drives.filter((d) => d.eligible) : data.drives;
  const canWithdraw =
    selectedApp &&
    ['applied', 'shortlisted', 'assessment', 'interview'].includes(selectedApp.status);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="CAREER & PLACEMENT PORTAL"
        title="Campus Placements"
        subtitle="Discover eligible placement drives, submit applications before deadlines, and track your interview progress."
      />

      {toast && <Toast title={toast.title} tone={toast.tone} onDismiss={() => setToast(null)} />}
      <PlacementAdapterNotice source={data.academicDataSource} />

      {data.student && (
        <Card variant="tinted" padding="md">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[12px] text-text-2">Academic Eligibility Profile</p>
              <p className="text-[16px] font-semibold text-text mt-0.5">
                {data.student.fullName} · <span className="num">{data.student.regNo}</span>
              </p>
              <p className="text-[13px] text-text-2 mt-0.5 num">
                {data.student.department} · {data.student.program} ({data.student.batch}) ·
                Graduating {data.student.graduationYear}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-[11px] text-text-2">Current CGPA</p>
                <p className="text-[20px] font-semibold text-text num">
                  {data.student.cgpa.toFixed(2)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-text-2">Active Backlogs</p>
                <p className="text-[20px] font-semibold text-text num">
                  {data.student.activeBacklogs}
                </p>
              </div>
            </div>
          </div>
        </Card>
      )}

      {data.selectedPlacements.length > 0 && (
        <Card padding="lg" className="border-olive/40 bg-ivory">
          <div className="flex items-start gap-3">
            <Award className="h-5 w-5 text-olive shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-[16px] font-semibold text-text">Selected Placement Offer</h2>
              {data.selectedPlacements.map((offer) => (
                <p key={offer.id} className="text-[14px] text-text">
                  Congratulations! You have been selected for{' '}
                  <span className="font-semibold">{offer.driveTitle}</span> at{' '}
                  <span className="font-semibold">{offer.companyName}</span> (
                  <span className="num">{offer.offerCtc || offer.packageCtc}</span>).
                </p>
              ))}
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="lg" className="lg:col-span-6 space-y-3">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-terracotta-600" aria-hidden="true" />
            <h2 className="text-[15px] font-semibold text-text">Upcoming Interview Schedule</h2>
          </div>
          {data.upcomingInterviews.length === 0 ? (
            <p className="text-[13px] text-text-2">
              No scheduled interviews or assessments yet. Shortlisted drives will appear here.
            </p>
          ) : (
            <div className="divide-y divide-divider">
              {data.upcomingInterviews.map((iv) => (
                <div key={iv.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[14px] font-medium text-text">
                      {iv.companyName} — {iv.driveTitle}
                    </p>
                    <p className="text-[12px] text-text-2 num">
                      {iv.interviewDate
                        ? `Interview: ${formatDateTime(iv.interviewDate)}`
                        : `Drive: ${formatDateTime(iv.driveDate)}`}
                    </p>
                  </div>
                  <Badge variant={APPLICATION_STATUS_META[iv.status].badge}>
                    {APPLICATION_STATUS_META[iv.status].label}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card padding="lg" className="lg:col-span-6 space-y-3">
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-terracotta-600" aria-hidden="true" />
            <h2 className="text-[15px] font-semibold text-text">Placement Announcements</h2>
          </div>
          {data.announcements.length === 0 ? (
            <p className="text-[13px] text-text-2">No placement notices published right now.</p>
          ) : (
            <div className="divide-y divide-divider">
              {data.announcements.slice(0, 4).map((ann) => (
                <div key={ann.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[14px] font-medium text-text">{ann.title}</p>
                    <span className="text-[11px] text-text-2 num">
                      {formatShortDate(ann.publishedAt)}
                    </span>
                  </div>
                  <p className="text-[12px] text-text-2 mt-0.5">{ann.body}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Tabs
        activeId={tab}
        onChange={setTab}
        items={[
          { id: 'drives', label: `Available Drives (${data.drives.length})` },
          { id: 'applications', label: `My Applications (${data.applications.length})` },
        ]}
      />

      {tab === 'drives' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] text-text-2">
              Showing {displayedDrives.length} campus placement opportunities
            </p>
            <Button
              size="sm"
              variant={eligibleOnly ? 'primary' : 'secondary'}
              onClick={() => setEligibleOnly((v) => !v)}
            >
              {eligibleOnly ? 'Showing Eligible Only' : 'Filter: Eligible Only'}
            </Button>
          </div>

          {displayedDrives.length === 0 ? (
            <EmptyState
              icon={<Briefcase className="h-5 w-5" />}
              title="No matching placement drives"
              description="Check back soon for new campus recruitment drives matching your profile."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {displayedDrives.map((drive) => {
                const nowMs = Date.now();
                const windowOpen =
                  drive.status === 'published' &&
                  nowMs >= new Date(drive.applicationOpenAt).getTime() &&
                  nowMs <= new Date(drive.applicationCloseAt).getTime();

                return (
                  <Card key={drive.id} padding="lg" className="flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[12px] font-medium text-text-2">
                            {drive.companyName} · {JOB_TYPE_LABELS[drive.jobType]}
                          </p>
                          <h3 className="text-[17px] font-semibold text-text mt-0.5">
                            {drive.title}
                          </h3>
                        </div>
                        {drive.eligible ? (
                          <Badge variant="success" icon={<CheckCircle2 className="h-3 w-3" />}>
                            Eligible
                          </Badge>
                        ) : (
                          <Badge variant="danger" icon={<XCircle className="h-3 w-3" />}>
                            Ineligible
                          </Badge>
                        )}
                      </div>

                      <p className="text-[13px] text-text-2 line-clamp-3">{drive.jobDescription}</p>

                      <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-text-2 num">
                        <span className="font-semibold text-text">{drive.packageCtc}</span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          {drive.workLocation}
                        </span>
                        <span>Deadline: {formatShortDate(drive.applicationCloseAt)}</span>
                      </div>

                      {!drive.eligible && drive.eligibilityReasons.length > 0 && (
                        <div className="p-2.5 rounded-(--radius-control) bg-surface-2 border border-border text-[12px] text-danger space-y-0.5">
                          {drive.eligibilityReasons.map((r) => (
                            <p key={r}>{r}</p>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-border flex items-center justify-between gap-3">
                      {drive.myApplication ? (
                        <>
                          <Badge
                            variant={APPLICATION_STATUS_META[drive.myApplication.status].badge}
                            dot
                          >
                            Applied · {APPLICATION_STATUS_META[drive.myApplication.status].label}
                          </Badge>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => void openApplicationTimeline(drive.myApplication!)}
                          >
                            Track Progress
                          </Button>
                        </>
                      ) : (
                        <>
                          <span className="text-[12px] text-text-2 num">
                            {drive.positionsAvailable} openings
                          </span>
                          <Button
                            size="sm"
                            disabled={!drive.eligible || !windowOpen}
                            onClick={() => {
                              setApplyTarget(drive);
                              setStudentNote('');
                            }}
                          >
                            {!windowOpen
                              ? 'Applications Closed'
                              : drive.eligible
                                ? 'Apply Now'
                                : 'Not Eligible'}
                          </Button>
                        </>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'applications' && (
        <div className="space-y-4">
          {data.applications.length === 0 ? (
            <EmptyState
              title="You haven't applied to any drives yet"
              description="Explore the Available Drives tab to apply for eligible placement opportunities."
            />
          ) : (
            <div className="space-y-3">
              {data.applications.map((app) => (
                <Card
                  key={app.id}
                  padding="md"
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="text-[15px] font-semibold text-text">
                        {app.companyName} — {app.driveTitle}
                      </h3>
                      <Badge variant={APPLICATION_STATUS_META[app.status].badge} dot>
                        {APPLICATION_STATUS_META[app.status].label}
                      </Badge>
                    </div>
                    <p className="text-[12px] text-text-2 mt-1 num">
                      {app.packageCtc} · Applied on {formatShortDate(app.appliedAt)}
                      {app.interviewDate ? ` · Interview: ${formatShortDate(app.interviewDate)}` : ''}
                    </p>
                  </div>

                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void openApplicationTimeline(app)}
                  >
                    View Status & Timeline
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal
        open={Boolean(applyTarget)}
        onClose={() => setApplyTarget(null)}
        title={applyTarget ? `Apply: ${applyTarget.companyName} — ${applyTarget.title}` : 'Apply'}
        description={
          applyTarget
            ? `${applyTarget.packageCtc} · Application closes ${formatDateTime(applyTarget.applicationCloseAt)}`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setApplyTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" form="student-apply-form" loading={submitting}>
              Submit Application
            </Button>
          </>
        }
      >
        <form id="student-apply-form" onSubmit={handleApply} className="space-y-4">
          <p className="text-[13px] text-text-2">
            Your verified institution profile and academic eligibility details will be shared with
            the Placement Cell for this drive.
          </p>
          <FormField id="student-apply-note" label="Note for Placement Officer (Optional)">
            <textarea
              id="student-apply-note"
              rows={3}
              value={studentNote}
              onChange={(e) => setStudentNote(e.target.value)}
              placeholder="Mention relevant project experience, portfolio link, or scheduling notes..."
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text placeholder:text-text-2 focus:border-terracotta-600"
            />
          </FormField>
        </form>
      </Modal>

      <Modal
        open={appDetailOpen}
        onClose={() => setAppDetailOpen(false)}
        title={selectedApp ? `${selectedApp.companyName} — ${selectedApp.driveTitle}` : 'Application'}
        description="Your private application status history and placement updates."
        className="max-w-xl"
      >
        {loadingAppDetail || !selectedApp ? (
          <Skeleton className="h-36 w-full" />
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3 p-3 rounded-(--radius-control) bg-surface-2 border border-border">
              <div>
                <p className="text-[12px] text-text-2">Current Stage</p>
                <p className="text-[15px] font-semibold text-text">
                  {APPLICATION_STATUS_META[selectedApp.status].label}
                </p>
              </div>
              <Badge variant={APPLICATION_STATUS_META[selectedApp.status].badge} dot>
                {APPLICATION_STATUS_META[selectedApp.status].label}
              </Badge>
            </div>

            {selectedApp.officerNote && (
              <div className="p-3 rounded-(--radius-control) bg-ivory border border-border text-[13px]">
                <p className="text-[12px] font-medium text-text-2">Placement Cell Note</p>
                <p className="text-text mt-0.5">{selectedApp.officerNote}</p>
              </div>
            )}

            <div className="space-y-2">
              <h3 className="text-[14px] font-semibold text-text">Progress Timeline</h3>
              {!selectedApp.history || selectedApp.history.length === 0 ? (
                <p className="text-[13px] text-text-2">Application submitted.</p>
              ) : (
                <ol className="space-y-2.5">
                  {selectedApp.history.map((h) => (
                    <li
                      key={h.id}
                      className="flex items-start justify-between gap-3 text-[13px] border-l-2 border-champagne-200 pl-3 py-0.5"
                    >
                      <div>
                        <p className="font-medium text-text">
                          {APPLICATION_STATUS_META[h.toStatus].label}
                        </p>
                        {h.note && <p className="text-[12px] text-text-2 mt-0.5">{h.note}</p>}
                      </div>
                      <span className="text-[12px] text-text-2 num shrink-0">
                        {formatDateTime(h.changedAt)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {canWithdraw && (
              <div className="pt-4 border-t border-border space-y-3">
                <FormField id="withdraw-reason" label="Withdraw Application (Optional Reason)">
                  <TextInput
                    id="withdraw-reason"
                    value={withdrawReason}
                    onChange={(e) => setWithdrawReason(e.target.value)}
                    placeholder="Reason for withdrawing from this drive"
                  />
                </FormField>
                <Button
                  variant="danger"
                  size="sm"
                  loading={withdrawing}
                  onClick={() => void handleWithdraw()}
                >
                  Withdraw Application
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
