import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Briefcase,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Eye,
  Send,
  Undo2,
  User,
  X,
  XCircle,
} from 'lucide-react';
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
} from './placementHelpers';
import {
  placementsApi,
  type ApplicationRecord,
  type CompanyRecord,
  type DriveRecord,
  type OfferRecord,
  type StudentPlacementProfile,
} from './placementsApi';

export type StudentPlacementSection =
  | 'opportunities'
  | 'applications'
  | 'interviews'
  | 'offers'
  | 'profile';

const STAGE_STEPS = ['applied', 'shortlisted', 'assessment', 'interview', 'selected'] as const;

export function StudentPlacementsPage({
  section = 'opportunities',
}: {
  section?: StudentPlacementSection;
}) {
  const [drives, setDrives] = useState<DriveRecord[]>([]);
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [profile, setProfile] = useState<StudentPlacementProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [onlyEligible, setOnlyEligible] = useState(false);
  const [typeFilter, setTypeFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'deadline' | 'ctc' | 'company'>('deadline');

  const [detailDrive, setDetailDrive] = useState<DriveRecord | null>(null);

  const [applyDrive, setApplyDrive] = useState<DriveRecord | null>(null);
  const [resumeUrl, setResumeUrl] = useState('');
  const [coverNote, setCoverNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [withdrawTarget, setWithdrawTarget] = useState<ApplicationRecord | null>(null);
  const [offerActionTarget, setOfferActionTarget] = useState<{
    offer: OfferRecord;
    decision: 'accepted' | 'declined';
  } | null>(null);

  const [profileResumeInput, setProfileResumeInput] = useState('');
  const [savingResume, setSavingResume] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [drivesData, companiesData, appsData, offersData, profilesData] = await Promise.all([
        placementsApi.listDrives(),
        placementsApi.listCompanies(),
        placementsApi.listApplications(),
        placementsApi.listOffers(),
        placementsApi.listStudentProfiles(),
      ]);
      setDrives(drivesData);
      setCompanies(companiesData);
      setApplications(appsData);
      setOffers(offersData);
      const prof = profilesData[0] ?? null;
      setProfile(prof);
      setProfileResumeInput(prof?.resumeUrl ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load student placement portal.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const companyById = useMemo(
    () => new Map(companies.map((c) => [c.id, c])),
    [companies]
  );

  const driveById = useMemo(
    () => new Map(drives.map((d) => [d.id, d])),
    [drives]
  );

  const appByDrive = useMemo(() => {
    const map = new Map<string, ApplicationRecord>();
    for (const app of applications) {
      const existing = map.get(app.driveId);
      if (!existing || (existing.stage === 'withdrawn' && app.stage !== 'withdrawn')) {
        map.set(app.driveId, app);
      }
    }
    return map;
  }, [applications]);

  const filteredDrives = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = drives.filter((d) => {
      if (onlyEligible && !d.eligibilityEvaluation?.eligible) return false;
      if (typeFilter !== 'all' && d.employmentType !== typeFilter) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.roleTitle.toLowerCase().includes(q) ||
        d.workLocation.toLowerCase().includes(q) ||
        (d.companyName?.toLowerCase().includes(q) ?? false)
      );
    });
    if (sortBy === 'ctc') {
      return [...list].sort((a, b) => b.ctcLpa - a.ctcLpa);
    }
    if (sortBy === 'company') {
      return [...list].sort((a, b) => (a.companyName ?? '').localeCompare(b.companyName ?? ''));
    }
    return [...list].sort(
      (a, b) =>
        new Date(a.applicationDeadline).getTime() - new Date(b.applicationDeadline).getTime()
    );
  }, [drives, onlyEligible, search, sortBy, typeFilter]);

  const myInterviews = useMemo(() => {
    const items: Array<{ interview: ApplicationRecord['interviews'][number]; application: ApplicationRecord }> = [];
    for (const app of applications) {
      for (const iv of app.interviews) {
        items.push({ interview: iv, application: app });
      }
    }
    return items.sort(
      (a, b) =>
        new Date(a.interview.scheduledAt).getTime() - new Date(b.interview.scheduledAt).getTime()
    );
  }, [applications]);

  const openApply = (drive: DriveRecord) => {
    setApplyDrive(drive);
    setResumeUrl(profile?.resumeUrl ?? '');
    setCoverNote('');
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyDrive) return;
    setSubmitting(true);
    setError(null);
    try {
      await placementsApi.applyToDrive(applyDrive.id, {
        resumeUrl: resumeUrl.trim() || undefined,
        coverNote: coverNote.trim() || undefined,
      });
      setApplyDrive(null);
      setNotice('Application submitted.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit application.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmWithdraw = async () => {
    if (!withdrawTarget) return;
    setSubmitting(true);
    try {
      await placementsApi.withdrawApplication(withdrawTarget.id);
      setWithdrawTarget(null);
      setNotice('Application withdrawn.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to withdraw application.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmOfferDecision = async () => {
    if (!offerActionTarget) return;
    setSubmitting(true);
    try {
      await placementsApi.updateOfferStatus(
        offerActionTarget.offer.id,
        offerActionTarget.decision
      );
      setNotice(`Offer ${offerActionTarget.decision}.`);
      setOfferActionTarget(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update offer response.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveResume = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingResume(true);
    setError(null);
    try {
      const updated = await placementsApi.updateOwnResume(profileResumeInput.trim());
      setProfile(updated);
      setNotice('Placement resume link updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update resume URL.');
    } finally {
      setSavingResume(false);
    }
  };

  const headerMeta: Record<StudentPlacementSection, { title: string; subtitle: string }> = {
    opportunities: {
      title: 'Placement Opportunities',
      subtitle: 'Browse campus recruitment drives, verify eligibility criteria, and apply online.',
    },
    applications: {
      title: 'My Applications',
      subtitle: 'Track stage progress, withdraw early-stage applications, or re-apply while drives remain open.',
    },
    interviews: {
      title: 'My Interviews',
      subtitle: 'View upcoming interview schedules, meeting links, scores, and interviewer feedback.',
    },
    offers: {
      title: 'My Offers',
      subtitle: 'Review placement offers issued to you and accept or decline before the deadline.',
    },
    profile: {
      title: 'Placement Eligibility Profile',
      subtitle: 'Review your verified academic criteria and maintain your placement resume link.',
    },
  };

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: 'Placements', href: '/student/placements' },
          { label: headerMeta[section].title },
        ]}
      />
      <PageHeader
        eyebrow="CampusOps · Student Placements"
        title={headerMeta[section].title}
        subtitle={headerMeta[section].subtitle}
      />

      {error && <Toast tone="danger" title="Error" description={error} onDismiss={() => setError(null)} />}
      {notice && (
        <Toast tone="success" title="Success" description={notice} onDismiss={() => setNotice(null)} />
      )}

      {profile && section !== 'profile' && (
        <Card variant="tinted" className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[15px] font-semibold text-text">
              {profile.fullName}{' '}
              <span className="text-[13px] font-normal text-text-2 num">
                ({profile.rollNumber})
              </span>
            </p>
            <p className="text-[13px] text-text-2">
              {profile.department} · {profile.program} · Batch {profile.batch}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[13px] num">
            <Badge variant="neutral">CGPA {profile.cgpa.toFixed(2)}</Badge>
            <Badge variant="neutral">Backlogs {profile.activeBacklogs}</Badge>
            <Badge variant={statusBadgeVariant(profile.academicStanding)}>
              {labelize(profile.academicStanding)}
            </Badge>
          </div>
        </Card>
      )}

      {!profile && !loading && (
        <Card variant="tinted">
          <p className="text-[14px] text-text-2">
            Your academic placement readiness profile has not been initialized yet. Contact your
            Placement Officer to enable drive applications.
          </p>
        </Card>
      )}

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : section === 'opportunities' ? (
        <>
          <Card padding="sm" className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className="md:col-span-5">
              <SearchInput
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search drives by company, role, or location..."
                aria-label="Search drives"
              />
            </div>
            <div className="md:col-span-3">
              <Select
                aria-label="Filter by employment type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All role types' },
                  { value: 'full_time', label: 'Full Time' },
                  { value: 'internship', label: 'Internship' },
                  { value: 'internship_ppo', label: 'Internship + PPO' },
                ]}
              />
            </div>
            <div className="md:col-span-2">
              <Select
                aria-label="Sort drives"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'deadline' | 'ctc' | 'company')}
                options={[
                  { value: 'deadline', label: 'Sort: Deadline' },
                  { value: 'ctc', label: 'Sort: Highest CTC' },
                  { value: 'company', label: 'Sort: Company' },
                ]}
              />
            </div>
            <div className="md:col-span-2 flex justify-end">
              <Checkbox
                label="Eligible only"
                checked={onlyEligible}
                onChange={(e) => setOnlyEligible(e.target.checked)}
              />
            </div>
          </Card>

          {filteredDrives.length === 0 ? (
            <EmptyState
              icon={<Briefcase className="h-5 w-5" aria-hidden="true" />}
              title="No matching placement drives"
              description="Try clearing the eligibility or search filters."
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {filteredDrives.map((drive) => {
                const evalResult = drive.eligibilityEvaluation;
                const existingApp = appByDrive.get(drive.id);
                const activeApp =
                  existingApp && existingApp.stage !== 'withdrawn' ? existingApp : null;
                const open =
                  drive.status === 'open' &&
                  new Date(drive.applicationDeadline).getTime() >= Date.now();
                const withdrawAllowed =
                  activeApp &&
                  (activeApp.stage === 'applied' || activeApp.stage === 'shortlisted') &&
                  drive.status !== 'completed' &&
                  drive.status !== 'cancelled';

                return (
                  <Card key={drive.id} className="flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[12px] font-semibold text-terracotta-600">
                            {drive.companyName ?? 'Company'}
                          </p>
                          <h3 className="text-[16px] font-semibold text-text mt-0.5">
                            {drive.title}
                          </h3>
                          <p className="text-[12px] text-text-2">
                            {drive.roleTitle} · {labelize(drive.employmentType)} ·{' '}
                            {drive.workLocation}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <Badge variant={statusBadgeVariant(drive.status)}>
                            {labelize(drive.status)}
                          </Badge>
                          {evalResult && (
                            <Badge
                              variant={evalResult.eligible ? 'success' : 'danger'}
                              icon={
                                evalResult.eligible ? (
                                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                ) : (
                                  <XCircle className="h-3 w-3" aria-hidden="true" />
                                )
                              }
                            >
                              {evalResult.eligible ? 'Eligible' : 'Ineligible'}
                            </Badge>
                          )}
                        </div>
                      </div>

                      <p className="text-[14px] text-text-2 mt-3 line-clamp-2">
                        {drive.jobDescription}
                      </p>

                      <div className="mt-4 grid grid-cols-3 gap-2 bg-surface-2 p-3 rounded-(--radius-control) border border-border text-[12px]">
                        <div>
                          <span className="text-text-2 block">CTC</span>
                          <span className="font-semibold text-text num">
                            {formatLpa(drive.ctcLpa)}
                          </span>
                        </div>
                        <div>
                          <span className="text-text-2 block">Stipend</span>
                          <span className="font-semibold text-text num">
                            {formatStipend(drive.stipendMonthly)}
                          </span>
                        </div>
                        <div>
                          <span className="text-text-2 block">Deadline</span>
                          <span className="font-semibold text-text num">
                            {formatDate(drive.applicationDeadline)}
                          </span>
                        </div>
                      </div>

                      {evalResult && !evalResult.eligible && evalResult.reasons.length > 0 && (
                        <p className="mt-3 text-[12px] text-danger">
                          Ineligible: {evalResult.reasons.join(' | ')}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDetailDrive(drive)}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          View Details
                        </Button>
                        {activeApp && (
                          <Badge variant={statusBadgeVariant(activeApp.stage)}>
                            {labelize(activeApp.stage)}
                          </Badge>
                        )}
                      </div>

                      {activeApp ? (
                        withdrawAllowed && (
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => setWithdrawTarget(activeApp)}
                          >
                            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Withdraw
                          </Button>
                        )
                      ) : (
                        <Button
                          size="sm"
                          disabled={!open || !evalResult?.eligible}
                          onClick={() => openApply(drive)}
                        >
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          {existingApp?.stage === 'withdrawn' ? 'Re-apply' : 'Apply Now'}
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      ) : section === 'applications' ? (
        applications.length === 0 ? (
          <EmptyState
            icon={<ClipboardCheck className="h-5 w-5" aria-hidden="true" />}
            title="No applications submitted"
            description="Browse available opportunities and submit your first placement application."
          />
        ) : (
          <div className="space-y-4">
            {applications.map((app) => {
              const drive = driveById.get(app.driveId);
              const canWithdraw =
                (app.stage === 'applied' || app.stage === 'shortlisted') &&
                drive?.status !== 'completed' &&
                drive?.status !== 'cancelled';
              const canReapply =
                app.stage === 'withdrawn' &&
                drive &&
                drive.status === 'open' &&
                new Date(drive.applicationDeadline).getTime() >= Date.now() &&
                drive.eligibilityEvaluation?.eligible &&
                appByDrive.get(app.driveId)?.id === app.id;
              const currentStepIdx = STAGE_STEPS.indexOf(
                app.stage as (typeof STAGE_STEPS)[number]
              );

              return (
                <Card key={app.id} className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <p className="text-[12px] font-semibold text-terracotta-600">
                        {app.companyName}
                      </p>
                      <h3 className="text-[16px] font-semibold text-text">{app.driveTitle}</h3>
                      <p className="text-[12px] text-text-2 num">
                        Applied {formatDateTime(app.appliedAt)} · Updated{' '}
                        {formatDateTime(app.updatedAt)}
                        {app.withdrawnAt ? ` · Withdrawn ${formatDateTime(app.withdrawnAt)}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={statusBadgeVariant(app.stage)}>{labelize(app.stage)}</Badge>
                      {canWithdraw && (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setWithdrawTarget(app)}
                        >
                          Withdraw
                        </Button>
                      )}
                      {canReapply && drive && (
                        <Button size="sm" variant="primary" onClick={() => openApply(drive)}>
                          Re-apply
                        </Button>
                      )}
                    </div>
                  </div>

                  {app.stage !== 'rejected' && app.stage !== 'withdrawn' && (
                    <div className="grid grid-cols-5 gap-1.5 pt-1">
                      {STAGE_STEPS.map((step, idx) => {
                        const reached = currentStepIdx >= idx;
                        return (
                          <div key={step} className="space-y-1">
                            <div
                              className={`h-1.5 rounded-full ${
                                reached ? 'bg-terracotta-600' : 'bg-surface-2 border border-border'
                              }`}
                            />
                            <p
                              className={`text-[11px] text-center ${
                                reached ? 'font-medium text-text' : 'text-text-2'
                              }`}
                            >
                              {labelize(step)}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {(app.coverNote || app.resumeUrl) && (
                    <div className="text-[12px] text-text-2 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                      <span>{app.coverNote ? `Note: ${app.coverNote}` : ''}</span>
                      {app.resumeUrl && (
                        <a
                          href={app.resumeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-terracotta-600 hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          Submitted Resume
                        </a>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )
      ) : section === 'interviews' ? (
        myInterviews.length === 0 ? (
          <EmptyState
            icon={<CalendarClock className="h-5 w-5" aria-hidden="true" />}
            title="No interviews scheduled yet"
            description="When your application advances to an interview round, the schedule and link will appear here."
          />
        ) : (
          <div className="space-y-4">
            {myInterviews.map(({ interview, application }) => (
              <Card key={interview.id} className="space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <p className="text-[12px] font-semibold text-terracotta-600">
                      {application.companyName} — {application.roleTitle}
                    </p>
                    <h3 className="text-[16px] font-semibold text-text">
                      Round {interview.roundNumber}: {interview.roundName}
                    </h3>
                    <p className="text-[12px] text-text-2 num mt-0.5">
                      {formatDateTime(interview.scheduledAt)} · {labelize(interview.mode)} ·{' '}
                      {interview.durationMinutes} min ·{' '}
                      {interview.interviewerName || 'Panel TBD'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {interview.score !== null && (
                      <Badge variant="neutral">Score: {interview.score}/100</Badge>
                    )}
                    <Badge variant={statusBadgeVariant(interview.result)}>
                      {labelize(interview.result)}
                    </Badge>
                  </div>
                </div>
                {interview.locationOrLink && (
                  <p className="text-[13px] text-text-2">
                    <strong className="text-text">Location / Link:</strong> {interview.locationOrLink}
                  </p>
                )}
                {interview.feedback && (
                  <p className="text-[13px] text-text-2 bg-surface-2 p-2.5 rounded-(--radius-control) border border-border">
                    <strong className="text-text">Feedback:</strong> {interview.feedback}
                  </p>
                )}
              </Card>
            ))}
          </div>
        )
      ) : section === 'offers' ? (
        offers.length === 0 ? (
          <EmptyState
            icon={<Award className="h-5 w-5" aria-hidden="true" />}
            title="No offers received yet"
            description="Placement offers issued to you will appear here for acceptance or decline."
          />
        ) : (
          <div className="space-y-4">
            {offers.map((offer) => (
              <Card
                key={offer.id}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="text-[12px] font-semibold text-terracotta-600">
                    {offer.companyName}
                  </p>
                  <h3 className="text-[16px] font-semibold text-text">{offer.offeredRole}</h3>
                  <p className="text-[13px] text-text-2 num">
                    CTC {formatLpa(offer.packageCtcLpa)} · Joining {formatDate(offer.joiningDate)}{' '}
                    · Respond by {formatDate(offer.offerDeadline)}
                  </p>
                  {offer.offerReference && (
                    <p className="text-[12px] text-text-2 num">Ref: {offer.offerReference}</p>
                  )}
                  {offer.notes && <p className="text-[12px] text-text-2">{offer.notes}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant={statusBadgeVariant(offer.status)}>
                    {labelize(offer.status)}
                  </Badge>
                  {offer.status === 'pending' && (
                    <>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          setOfferActionTarget({ offer, decision: 'accepted' })
                        }
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          setOfferActionTarget({ offer, decision: 'declined' })
                        }
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        Decline
                      </Button>
                    </>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )
      ) : !profile ? (
        <EmptyState
          icon={<User className="h-5 w-5" aria-hidden="true" />}
          title="Placement profile not initialized"
          description="Your Placement Officer must configure your academic readiness record before you can edit your resume link."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="space-y-3">
            <h2 className="text-[16px] font-semibold text-text">Academic Eligibility Record</h2>
            <p className="text-[12px] text-text-2">
              Managed by your Placement Officer for eligibility checks.
            </p>
            <dl className="grid grid-cols-2 gap-3 text-[13px] pt-2">
              <div>
                <dt className="text-text-2">Roll Number</dt>
                <dd className="font-semibold text-text num">{profile.rollNumber}</dd>
              </div>
              <div>
                <dt className="text-text-2">Department</dt>
                <dd className="font-semibold text-text">{profile.department}</dd>
              </div>
              <div>
                <dt className="text-text-2">Program</dt>
                <dd className="font-semibold text-text">{profile.program}</dd>
              </div>
              <div>
                <dt className="text-text-2">Batch / Grad Year</dt>
                <dd className="font-semibold text-text num">
                  {profile.batch} ({profile.graduationYear})
                </dd>
              </div>
              <div>
                <dt className="text-text-2">CGPA</dt>
                <dd className="font-semibold text-text num">{profile.cgpa.toFixed(2)}</dd>
              </div>
              <div>
                <dt className="text-text-2">Active Backlogs</dt>
                <dd className="font-semibold text-text num">{profile.activeBacklogs}</dd>
              </div>
            </dl>
          </Card>

          <Card>
            <form onSubmit={(e) => void handleSaveResume(e)} className="space-y-4">
              <div>
                <h2 className="text-[16px] font-semibold text-text">Default Resume Link</h2>
                <p className="text-[12px] text-text-2 mt-0.5">
                  Pre-filled when applying to placement drives.
                </p>
              </div>
              <FormField id="stu-profile-resume" label="Resume URL">
                <TextInput
                  id="stu-profile-resume"
                  type="url"
                  placeholder="https://"
                  value={profileResumeInput}
                  onChange={(e) => setProfileResumeInput(e.target.value)}
                />
              </FormField>
              <Button type="submit" loading={savingResume}>
                Save Resume Link
              </Button>
            </form>
          </Card>
        </div>
      )}

      {/* Drive & Company Details Modal */}
      <Modal
        open={Boolean(detailDrive)}
        onClose={() => setDetailDrive(null)}
        title={detailDrive?.title ?? ''}
        description={
          detailDrive
            ? `${detailDrive.companyName ?? 'Company'} · ${detailDrive.roleTitle}`
            : undefined
        }
        className="max-w-xl max-h-[85vh] overflow-y-auto"
      >
        {detailDrive && (
          <div className="space-y-4 text-[14px]">
            <div className="flex flex-wrap gap-2">
              <Badge variant={statusBadgeVariant(detailDrive.status)}>
                {labelize(detailDrive.status)}
              </Badge>
              <Badge variant="neutral">{labelize(detailDrive.employmentType)}</Badge>
              {companyById.get(detailDrive.companyId) && (
                <Badge variant={statusBadgeVariant(companyById.get(detailDrive.companyId)!.tier)}>
                  {labelize(companyById.get(detailDrive.companyId)!.tier)}
                </Badge>
              )}
            </div>
            <p className="text-text-2">{detailDrive.jobDescription}</p>
            <div className="grid grid-cols-2 gap-3 bg-surface-2 p-3 rounded-(--radius-control) border border-border text-[13px] num">
              <div>Location: {detailDrive.workLocation}</div>
              <div>Openings: {detailDrive.openingsCount}</div>
              <div>CTC: {formatLpa(detailDrive.ctcLpa)}</div>
              <div>Stipend: {formatStipend(detailDrive.stipendMonthly)}</div>
              <div>Deadline: {formatDateTime(detailDrive.applicationDeadline)}</div>
              <div>Drive Date: {formatDate(detailDrive.driveDate)}</div>
            </div>
            {detailDrive.eligibilityEvaluation &&
              detailDrive.eligibilityEvaluation.details.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[13px] font-semibold text-text">Your Eligibility Breakdown</p>
                  {detailDrive.eligibilityEvaluation.details.map((d) => (
                    <div
                      key={d.criterion}
                      className="flex justify-between gap-2 text-[12px] px-3 py-1.5 rounded-(--radius-control) bg-surface-2 border border-border"
                    >
                      <span className="text-text-2">{d.criterion}</span>
                      <span
                        className={
                          d.passed ? 'text-success font-medium num' : 'text-danger font-medium num'
                        }
                      >
                        {d.actual} (req: {d.expected})
                      </span>
                    </div>
                  ))}
                </div>
              )}
          </div>
        )}
      </Modal>

      {/* Apply Modal */}
      <Modal
        open={Boolean(applyDrive)}
        onClose={() => setApplyDrive(null)}
        title={`Apply — ${applyDrive?.title ?? ''}`}
        description="Confirm your resume link and optional cover note."
      >
        <form onSubmit={(e) => void handleApply(e)} className="space-y-3">
          <FormField id="stu-resume" label="Resume URL">
            <TextInput
              id="stu-resume"
              type="url"
              placeholder="https://"
              value={resumeUrl}
              onChange={(e) => setResumeUrl(e.target.value)}
            />
          </FormField>
          <FormField id="stu-cover" label="Cover Note (optional)">
            <textarea
              id="stu-cover"
              rows={3}
              value={coverNote}
              onChange={(e) => setCoverNote(e.target.value)}
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setApplyDrive(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Submit Application
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(withdrawTarget)}
        onClose={() => setWithdrawTarget(null)}
        onConfirm={() => void handleConfirmWithdraw()}
        title="Withdraw Application"
        description={
          withdrawTarget
            ? `Withdraw your application for ${withdrawTarget.driveTitle ?? 'this drive'}? You can re-apply while the drive remains open.`
            : ''
        }
        confirmLabel="Withdraw"
        confirmVariant="danger"
        loading={submitting}
      />

      <ConfirmDialog
        open={Boolean(offerActionTarget)}
        onClose={() => setOfferActionTarget(null)}
        onConfirm={() => void handleConfirmOfferDecision()}
        title={
          offerActionTarget?.decision === 'accepted' ? 'Accept Placement Offer' : 'Decline Placement Offer'
        }
        description={
          offerActionTarget
            ? `Confirm that you want to ${
                offerActionTarget.decision === 'accepted' ? 'accept' : 'decline'
              } the offer from ${offerActionTarget.offer.companyName ?? 'this company'} (${formatLpa(
                offerActionTarget.offer.packageCtcLpa
              )})?`
            : ''
        }
        confirmLabel={offerActionTarget?.decision === 'accepted' ? 'Accept Offer' : 'Decline Offer'}
        confirmVariant={offerActionTarget?.decision === 'accepted' ? 'primary' : 'danger'}
        loading={submitting}
      />
    </div>
  );
}
