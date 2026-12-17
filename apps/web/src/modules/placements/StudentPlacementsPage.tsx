import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Award,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileText,
  Save,
  User,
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
import { Tabs } from '../../shared/components/Tabs';
import { TextInput } from '../../shared/components/TextInput';
import { Toast } from '../../shared/components/Toast';
import { useProfile } from '../profile/useProfile';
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
  type InterviewRecord,
  type OfferRecord,
  type StudentPlacementProfile,
} from './placementsApi';

export type StudentPlacementSection =
  | 'opportunities'
  | 'applications'
  | 'interviews'
  | 'offers'
  | 'profile';

const SECTION_PATH: Record<StudentPlacementSection, string> = {
  opportunities: '/student/placements',
  applications: '/student/placements/applications',
  interviews: '/student/placements/interviews',
  offers: '/student/placements/offers',
  profile: '/student/placements/profile',
};

const STAGE_STEPS = [
  'applied',
  'under_review',
  'shortlisted',
  'assessment',
  'interview',
  'selected',
] as const;

export function StudentPlacementsPage({
  section = 'opportunities',
}: {
  section?: StudentPlacementSection;
}) {
  const navigate = useNavigate();
  const { profile: authProfile } = useProfile();

  const [drives, setDrives] = useState<DriveRecord[]>([]);
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [interviews, setInterviews] = useState<InterviewRecord[]>([]);
  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [studentProfile, setStudentProfile] = useState<StudentPlacementProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [companyFilter, setCompanyFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [workModeFilter, setWorkModeFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [onlyEligible, setOnlyEligible] = useState(false);
  const [sortBy, setSortBy] = useState<'deadline' | 'ctc' | 'company'>('deadline');
  const [oppPage, setOppPage] = useState(1);
  const OPP_PAGE_SIZE = 10;

  const [detailDrive, setDetailDrive] = useState<DriveRecord | null>(null);
  const [applyDrive, setApplyDrive] = useState<DriveRecord | null>(null);
  const [resumeUrl, setResumeUrl] = useState('');
  const [coverNote, setCoverNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [withdrawTarget, setWithdrawTarget] = useState<ApplicationRecord | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const [offerActionTarget, setOfferActionTarget] = useState<{
    offer: OfferRecord;
    decision: 'accepted' | 'declined';
  } | null>(null);
  const [respondingOffer, setRespondingOffer] = useState(false);

  const [profileResume, setProfileResume] = useState('');
  const [profileSkills, setProfileSkills] = useState('');
  const [profileLinkedin, setProfileLinkedin] = useState('');
  const [profilePortfolio, setProfilePortfolio] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [drivesData, companiesData, appsData, ivData, offersData, profilesData] =
        await Promise.all([
          placementsApi.listDrives(),
          placementsApi.listCompanies(),
          placementsApi.listApplications(),
          placementsApi.listInterviews(),
          placementsApi.listOffers(),
          placementsApi.listStudentProfiles(),
        ]);
      setDrives(drivesData);
      setCompanies(companiesData);
      setApplications(appsData);
      setInterviews(ivData);
      setOffers(offersData);
      const prof = profilesData[0] ?? null;
      setStudentProfile(prof);
      setProfileResume(prof?.resumeUrl ?? '');
      setProfileSkills(prof?.skills.join(', ') ?? '');
      setProfileLinkedin(prof?.linkedinUrl ?? '');
      setProfilePortfolio(prof?.portfolioUrl ?? '');
      setProfilePhone(prof?.phone ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load placement portal.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const companyById = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);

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

  const departmentOptions = useMemo(() => {
    const set = new Set<string>();
    if (studentProfile?.department) set.add(studentProfile.department);
    for (const d of drives) {
      for (const dept of d.eligibility.allowedDepartments) {
        set.add(dept);
      }
    }
    return Array.from(set).sort();
  }, [drives, studentProfile]);

  const filteredDrives = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = drives.filter((d) => {
      if (onlyEligible && !d.eligibilityEvaluation?.eligible) return false;
      if (companyFilter !== 'all' && d.companyId !== companyFilter) return false;
      if (
        deptFilter !== 'all' &&
        d.eligibility.allowedDepartments.length > 0 &&
        !d.eligibility.allowedDepartments.some(
          (dept) => dept.toLowerCase() === deptFilter.toLowerCase()
        )
      ) {
        return false;
      }
      if (workModeFilter !== 'all' && d.workMode !== workModeFilter) return false;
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
      if (sortBy === 'ctc') return b.ctcLpa - a.ctcLpa;
      if (sortBy === 'company') return (a.companyName ?? '').localeCompare(b.companyName ?? '');
      return new Date(a.applicationDeadline).getTime() - new Date(b.applicationDeadline).getTime();
    });
  }, [drives, search, companyFilter, deptFilter, workModeFilter, typeFilter, onlyEligible, sortBy]);

  const oppTotalPages = Math.max(1, Math.ceil(filteredDrives.length / OPP_PAGE_SIZE));
  const pagedDrives = useMemo(() => {
    const safePage = Math.min(oppPage, oppTotalPages);
    const start = (safePage - 1) * OPP_PAGE_SIZE;
    return filteredDrives.slice(start, start + OPP_PAGE_SIZE);
  }, [filteredDrives, oppPage, oppTotalPages]);

  const openApplyModal = (drive: DriveRecord) => {
    setApplyDrive(drive);
    setResumeUrl(studentProfile?.resumeUrl ?? '');
    setCoverNote('');
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyDrive) return;
    setSubmitting(true);
    setError(null);
    try {
      await placementsApi.applyToDrive(applyDrive.id, {
        resumeUrl: resumeUrl.trim(),
        coverNote: coverNote.trim(),
      });
      setNotice(`Application submitted to ${applyDrive.companyName ?? applyDrive.title}.`);
      setApplyDrive(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit application.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmWithdraw = async () => {
    if (!withdrawTarget) return;
    setWithdrawing(true);
    setError(null);
    try {
      await placementsApi.withdrawApplication(withdrawTarget.id);
      setNotice('Application withdrawn.');
      setWithdrawTarget(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to withdraw application.');
    } finally {
      setWithdrawing(false);
    }
  };

  const handleConfirmOfferDecision = async () => {
    if (!offerActionTarget) return;
    setRespondingOffer(true);
    setError(null);
    try {
      await placementsApi.updateOfferStatus(
        offerActionTarget.offer.id,
        offerActionTarget.decision
      );
      setNotice(`Offer ${offerActionTarget.decision}.`);
      setOfferActionTarget(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to respond to offer.');
    } finally {
      setRespondingOffer(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setError(null);
    try {
      const skills = profileSkills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await placementsApi.updateOwnProfile({
        resumeUrl: profileResume.trim(),
        skills,
        linkedinUrl: profileLinkedin.trim(),
        portfolioUrl: profilePortfolio.trim(),
        phone: profilePhone.trim(),
      });
      setNotice('Placement profile updated.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update placement profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Student', href: '/student' }, { label: 'Placements' }]} />

      <PageHeader
        eyebrow={
          studentProfile
            ? `${studentProfile.department} · ${studentProfile.program} · CGPA ${studentProfile.cgpa.toFixed(2)}`
            : 'Student Placements Portal'
        }
        title="Campus Placements"
        subtitle="Explore eligible campus drives, track application progress, view interviews, and respond to offers."
      />

      <Tabs
        ariaLabel="Student placement sections"
        activeId={section}
        onChange={(id) => navigate(SECTION_PATH[id as StudentPlacementSection])}
        items={[
          { id: 'opportunities', label: 'Opportunities', icon: <Briefcase className="h-4 w-4" /> },
          { id: 'applications', label: 'My Applications', icon: <FileText className="h-4 w-4" /> },
          { id: 'interviews', label: 'My Interviews', icon: <CalendarClock className="h-4 w-4" /> },
          { id: 'offers', label: 'My Offers', icon: <Award className="h-4 w-4" /> },
          { id: 'profile', label: 'Placement Profile', icon: <User className="h-4 w-4" /> },
        ]}
        className="overflow-x-auto"
      />

      {error && <Toast tone="danger" title="Error" description={error} onDismiss={() => setError(null)} />}
      {notice && (
        <Toast tone="success" title="Updated" description={notice} onDismiss={() => setNotice(null)} />
      )}

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : (
        <>
          {section === 'opportunities' && (
            <div className="space-y-4">
              <Card padding="md">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                  <div className="md:col-span-3">
                    <SearchInput
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setOppPage(1);
                      }}
                      onClear={() => {
                        setSearch('');
                        setOppPage(1);
                      }}
                      placeholder="Search company, role, location..."
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Select
                      aria-label="Filter by company"
                      value={companyFilter}
                      onChange={(e) => {
                        setCompanyFilter(e.target.value);
                        setOppPage(1);
                      }}
                      options={[
                        { value: 'all', label: 'All Companies' },
                        ...companies.map((c) => ({ value: c.id, label: c.name })),
                      ]}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Select
                      aria-label="Filter by department"
                      value={deptFilter}
                      onChange={(e) => {
                        setDeptFilter(e.target.value);
                        setOppPage(1);
                      }}
                      options={[
                        { value: 'all', label: 'All Departments' },
                        ...departmentOptions.map((d) => ({ value: d, label: d })),
                      ]}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Select
                      aria-label="Filter by work mode"
                      value={workModeFilter}
                      onChange={(e) => {
                        setWorkModeFilter(e.target.value);
                        setOppPage(1);
                      }}
                      options={[
                        { value: 'all', label: 'All Work Modes' },
                        { value: 'on_site', label: 'On-site' },
                        { value: 'hybrid', label: 'Hybrid' },
                        { value: 'remote', label: 'Remote' },
                      ]}
                    />
                  </div>
                  <div className="md:col-span-3 flex gap-2">
                    <Select
                      aria-label="Filter by job type"
                      value={typeFilter}
                      onChange={(e) => {
                        setTypeFilter(e.target.value);
                        setOppPage(1);
                      }}
                      options={[
                        { value: 'all', label: 'All Types' },
                        { value: 'full_time', label: 'Full Time' },
                        { value: 'internship', label: 'Internship' },
                        { value: 'internship_ppo', label: 'Internship + PPO' },
                      ]}
                    />
                    <Select
                      aria-label="Sort drives"
                      value={sortBy}
                      onChange={(e) => {
                        setSortBy(e.target.value as 'deadline' | 'ctc' | 'company');
                        setOppPage(1);
                      }}
                      options={[
                        { value: 'deadline', label: 'Deadline' },
                        { value: 'ctc', label: 'Highest CTC' },
                        { value: 'company', label: 'Company' },
                      ]}
                    />
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-divider">
                  <Checkbox
                    id="only-eligible"
                    label="Show only drives where I meet all eligibility criteria"
                    checked={onlyEligible}
                    onChange={(e) => {
                      setOnlyEligible(e.target.checked);
                      setOppPage(1);
                    }}
                  />
                </div>
              </Card>

              {filteredDrives.length === 0 ? (
                <EmptyState
                  title="No placement opportunities match"
                  description="Check back soon or clear your search filters to view all published campus drives."
                  icon={<Briefcase className="h-5 w-5" />}
                />
              ) : (
                <div className="space-y-4">
                  {pagedDrives.map((drive) => {
                    const existingApp = appByDrive.get(drive.id);
                    const isOpenWindow =
                      drive.status === 'open' &&
                      new Date(drive.applicationOpenAt).getTime() <= Date.now() &&
                      new Date(drive.applicationDeadline).getTime() >= Date.now();
                    const eligible = drive.eligibilityEvaluation?.eligible ?? false;
                    const company = companyById.get(drive.companyId);

                    return (
                      <Card key={drive.id} padding="lg">
                        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="text-[16px] font-semibold text-text">
                                {drive.companyName ?? company?.name ?? 'Company'} — {drive.roleTitle}
                              </h2>
                              <Badge variant={statusBadgeVariant(drive.status)}>
                                {labelize(drive.status)}
                              </Badge>
                              <Badge variant={eligible ? 'success' : 'danger'}>
                                {eligible ? 'Eligible' : 'Not Eligible'}
                              </Badge>
                              {existingApp && existingApp.stage !== 'withdrawn' && (
                                <Badge variant={statusBadgeVariant(existingApp.stage)}>
                                  Applied · {labelize(existingApp.stage)}
                                </Badge>
                              )}
                            </div>
                            <p className="text-[13px] text-text-2">
                              {drive.title} · {drive.workLocation} ({labelize(drive.workMode)}) ·{' '}
                              {labelize(drive.employmentType)}
                            </p>
                            <p className="text-[12px] text-text-2 num">
                              CTC {formatLpa(drive.ctcLpa)} · Stipend{' '}
                              {formatStipend(drive.stipendMonthly)} · Min CGPA{' '}
                              {drive.eligibility.minCgpa.toFixed(2)} · Deadline{' '}
                              {formatDateTime(drive.applicationDeadline)}
                            </p>
                            {!eligible && drive.eligibilityEvaluation?.reasons.length ? (
                              <p className="text-[12px] text-danger">
                                {drive.eligibilityEvaluation.reasons[0]}
                              </p>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setDetailDrive(drive)}
                            >
                              View Details
                            </Button>
                            {(!existingApp || existingApp.stage === 'withdrawn') && (
                              <Button
                                variant="primary"
                                size="sm"
                                disabled={!isOpenWindow || !eligible}
                                onClick={() => openApplyModal(drive)}
                              >
                                {isOpenWindow ? 'Apply Now' : 'Closed'}
                              </Button>
                            )}
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                  {oppTotalPages > 1 && (
                    <div className="flex items-center justify-between pt-2 text-[13px] text-text-2">
                      <span className="num">
                        Page {Math.min(oppPage, oppTotalPages)} of {oppTotalPages} (
                        {filteredDrives.length} opportunities)
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={oppPage <= 1}
                          onClick={() => setOppPage((p) => Math.max(1, p - 1))}
                        >
                          Previous
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={oppPage >= oppTotalPages}
                          onClick={() => setOppPage((p) => Math.min(oppTotalPages, p + 1))}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {section === 'applications' && (
            <div className="space-y-4">
              {applications.length === 0 ? (
                <EmptyState
                  title="No applications submitted yet"
                  description="Browse open placement opportunities and submit your application."
                  icon={<FileText className="h-5 w-5" />}
                  action={
                    <Button
                      variant="primary"
                      onClick={() => navigate('/student/placements')}
                    >
                      Browse Opportunities
                    </Button>
                  }
                />
              ) : (
                applications.map((app) => {
                  const canWithdraw = ['applied', 'under_review', 'shortlisted'].includes(app.stage);
                  const stepIdx = STAGE_STEPS.indexOf(app.stage as (typeof STAGE_STEPS)[number]);
                  return (
                    <Card key={app.id} padding="lg" className="space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-[16px] font-semibold text-text">
                              {app.companyName ?? 'Company'} — {app.roleTitle ?? app.driveTitle}
                            </h2>
                            <Badge variant={statusBadgeVariant(app.stage)}>
                              {labelize(app.stage)}
                            </Badge>
                          </div>
                          <p className="text-[12px] text-text-2 num mt-1">
                            Applied {formatDateTime(app.appliedAt)} ·{' '}
                            {app.ctcLpa ? formatLpa(app.ctcLpa) : ''}
                          </p>
                        </div>
                        {canWithdraw && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setWithdrawTarget(app)}
                          >
                            Withdraw Application
                          </Button>
                        )}
                      </div>

                      {app.stage !== 'rejected' && app.stage !== 'withdrawn' && (
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                          {STAGE_STEPS.map((st, idx) => {
                            const reached = stepIdx >= idx;
                            return (
                              <div
                                key={st}
                                className={`px-2.5 py-1.5 rounded-(--radius-control) border text-center text-[12px] font-medium ${
                                  reached
                                    ? 'bg-ivory border-terracotta-600 text-terracotta-600'
                                    : 'bg-surface-2 border-border text-text-2'
                                }`}
                              >
                                {labelize(st)}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {app.rejectionReason && (
                        <Toast
                          tone="danger"
                          title="Application Feedback"
                          description={app.rejectionReason}
                        />
                      )}
                      {app.officerNotes && (
                        <p className="text-[13px] text-text-2">
                          Placement Cell Note: {app.officerNotes}
                        </p>
                      )}

                      {app.history.length > 0 && (
                        <div className="pt-2 border-t border-divider space-y-1.5">
                          <p className="text-[12px] font-medium text-text">Application History</p>
                          <div className="space-y-1">
                            {app.history.map((h) => (
                              <p key={h.id} className="text-[12px] text-text-2 num">
                                {formatDateTime(h.createdAt)} —{' '}
                                {h.fromStage
                                  ? `${labelize(h.fromStage)} → ${labelize(h.toStage)}`
                                  : labelize(h.toStage)}
                              </p>
                            ))}
                          </div>
                        </div>
                      )}
                    </Card>
                  );
                })
              )}
            </div>
          )}

          {section === 'interviews' && (
            <div className="space-y-3">
              {interviews.length === 0 ? (
                <EmptyState
                  title="No scheduled interviews"
                  description="When you are shortlisted for an interview round, schedule details will appear here."
                  icon={<CalendarClock className="h-5 w-5" />}
                />
              ) : (
                interviews.map((iv) => (
                  <Card key={iv.id} padding="md">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-[15px] font-semibold text-text">
                            {iv.companyName ?? 'Company'} — Round {iv.roundNumber}: {iv.roundName}
                          </h2>
                          <Badge variant={statusBadgeVariant(iv.result)}>{labelize(iv.result)}</Badge>
                          <Badge variant="neutral">{labelize(iv.mode)}</Badge>
                        </div>
                        <p className="text-[12px] text-text-2 num">
                          {formatDateTime(iv.scheduledAt)} ({iv.durationMinutes} min)
                          {iv.interviewerName ? ` · Panel: ${iv.interviewerName}` : ''}
                          {iv.score !== null ? ` · Score: ${iv.score}` : ''}
                        </p>
                        {iv.locationOrLink && (
                          <p className="text-[13px] text-terracotta-600">{iv.locationOrLink}</p>
                        )}
                        {iv.feedback && (
                          <p className="text-[13px] text-text-2">Feedback: {iv.feedback}</p>
                        )}
                      </div>
                    </div>
                  </Card>
                ))
              )}
            </div>
          )}

          {section === 'offers' && (
            <div className="space-y-4">
              {offers.length === 0 ? (
                <EmptyState
                  title="No offers received yet"
                  description="Official placement offers issued to you will appear here."
                  icon={<Award className="h-5 w-5" />}
                />
              ) : (
                offers.map((offer) => (
                  <Card key={offer.id} padding="lg">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-[16px] font-semibold text-text">
                            {offer.companyName ?? 'Company'} — {offer.offeredRole}
                          </h2>
                          <Badge variant={statusBadgeVariant(offer.status)}>
                            {labelize(offer.status)}
                          </Badge>
                        </div>
                        <p className="text-[14px] font-semibold text-terracotta-600 num">
                          {formatLpa(offer.packageCtcLpa)}
                        </p>
                        <p className="text-[12px] text-text-2 num">
                          Issued {formatDate(offer.issuedAt)}
                          {offer.offerDeadline ? ` · Respond by ${formatDate(offer.offerDeadline)}` : ''}
                          {offer.joiningDate ? ` · Joining ${formatDate(offer.joiningDate)}` : ''}
                          {offer.offerReference ? ` · Ref: ${offer.offerReference}` : ''}
                        </p>
                        {offer.respondedAt && (
                          <p className="text-[12px] text-text-2 num">
                            Response recorded on {formatDateTime(offer.respondedAt)} ({labelize(offer.status)})
                          </p>
                        )}
                        {offer.notes && <p className="text-[13px] text-text-2">{offer.notes}</p>}
                      </div>

                      {offer.status === 'pending' && (() => {
                        const todayUtc = new Date().toISOString().slice(0, 10);
                        const isExpiredDeadline = Boolean(
                          offer.offerDeadline && todayUtc > offer.offerDeadline
                        );
                        return (
                          <div className="flex flex-col items-end gap-1.5 shrink-0">
                            <div className="flex items-center gap-2">
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  setOfferActionTarget({ offer, decision: 'declined' })
                                }
                              >
                                Decline
                              </Button>
                              <Button
                                variant="primary"
                                size="sm"
                                disabled={isExpiredDeadline}
                                onClick={() =>
                                  setOfferActionTarget({ offer, decision: 'accepted' })
                                }
                              >
                                Accept Offer
                              </Button>
                            </div>
                            {isExpiredDeadline && (
                              <span className="text-[12px] text-danger">
                                Response deadline passed
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </Card>
                ))
              )}
            </div>
          )}

          {section === 'profile' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <Card variant="tinted" padding="lg" className="lg:col-span-5 space-y-4">
                <div>
                  <h2 className="text-[16px] font-semibold text-text">
                    Institutional Academic Identity
                  </h2>
                  <p className="text-[12px] text-text-2">
                    Verified academic details managed by your institution.
                  </p>
                </div>

                {!studentProfile ? (
                  <EmptyState
                    title="Placement profile not initialized"
                    description="Ask your Placement Officer to initialize your placement readiness record or link your Institutional Ops enrollment."
                    icon={<User className="h-5 w-5" />}
                  />
                ) : (
                  <dl className="space-y-2.5 text-[13px]">
                    <div className="flex justify-between gap-2">
                      <dt className="text-text-2">Full Name</dt>
                      <dd className="font-medium text-text">{studentProfile.fullName}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-text-2">Institutional Email</dt>
                      <dd className="font-medium text-text">
                        {studentProfile.email ?? authProfile.email ?? '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-text-2">Roll Number</dt>
                      <dd className="font-medium text-text num">{studentProfile.rollNumber || '—'}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-text-2">Department / Program</dt>
                      <dd className="font-medium text-text">
                        {studentProfile.department} · {studentProfile.program}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-text-2">Batch / Grad Year</dt>
                      <dd className="font-medium text-text num">
                        {studentProfile.batch} ({studentProfile.graduationYear})
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-text-2">CGPA</dt>
                      <dd className="font-semibold text-text num">
                        {studentProfile.cgpa.toFixed(2)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-text-2">Active Backlogs</dt>
                      <dd className="font-medium text-text num">{studentProfile.activeBacklogs}</dd>
                    </div>
                    <div className="flex justify-between gap-2 items-center">
                      <dt className="text-text-2">Academic Standing</dt>
                      <dd>
                        <Badge variant={statusBadgeVariant(studentProfile.academicStanding)}>
                          {labelize(studentProfile.academicStanding)}
                        </Badge>
                      </dd>
                    </div>
                  </dl>
                )}
              </Card>

              <Card padding="lg" className="lg:col-span-7">
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div>
                    <h2 className="text-[16px] font-semibold text-text">
                      Self-Service Placement Details
                    </h2>
                    <p className="text-[13px] text-text-2">
                      Keep your resume link, skills, and contact details updated for recruiters.
                    </p>
                  </div>

                  <FormField id="sp-resume" label="Resume URL">
                    <TextInput
                      id="sp-resume"
                      type="url"
                      placeholder="https://"
                      value={profileResume}
                      onChange={(e) => setProfileResume(e.target.value)}
                    />
                  </FormField>

                  <FormField id="sp-skills" label="Skills (comma-separated)">
                    <TextInput
                      id="sp-skills"
                      placeholder="React, TypeScript, PostgreSQL, Java"
                      value={profileSkills}
                      onChange={(e) => setProfileSkills(e.target.value)}
                    />
                  </FormField>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FormField id="sp-phone" label="Contact Phone">
                      <TextInput
                        id="sp-phone"
                        value={profilePhone}
                        onChange={(e) => setProfilePhone(e.target.value)}
                      />
                    </FormField>
                    <FormField id="sp-linkedin" label="LinkedIn URL">
                      <TextInput
                        id="sp-linkedin"
                        type="url"
                        placeholder="https://"
                        value={profileLinkedin}
                        onChange={(e) => setProfileLinkedin(e.target.value)}
                      />
                    </FormField>
                  </div>

                  <FormField id="sp-portfolio" label="Portfolio / GitHub URL">
                    <TextInput
                      id="sp-portfolio"
                      type="url"
                      placeholder="https://"
                      value={profilePortfolio}
                      onChange={(e) => setProfilePortfolio(e.target.value)}
                    />
                  </FormField>

                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      variant="primary"
                      leftIcon={<Save className="h-4 w-4" />}
                      loading={savingProfile}
                      disabled={!studentProfile}
                    >
                      Save Placement Profile
                    </Button>
                  </div>
                </form>
              </Card>
            </div>
          )}
        </>
      )}

      {/* Drive Detail Modal */}
      <Modal
        open={Boolean(detailDrive)}
        onClose={() => setDetailDrive(null)}
        title={detailDrive ? `${detailDrive.companyName ?? 'Company'} — ${detailDrive.roleTitle}` : ''}
        description={detailDrive?.title}
        className="max-w-2xl"
      >
        {detailDrive && (
          <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
            <div className="flex flex-wrap gap-2">
              <Badge variant={statusBadgeVariant(detailDrive.status)}>
                {labelize(detailDrive.status)}
              </Badge>
              <Badge variant="neutral">{formatLpa(detailDrive.ctcLpa)}</Badge>
              <Badge variant="neutral">{detailDrive.workLocation}</Badge>
              <Badge variant="neutral">{labelize(detailDrive.workMode)}</Badge>
            </div>

            <p className="text-[14px] text-text-2 whitespace-pre-line">{detailDrive.jobDescription}</p>

            <div>
              <h3 className="text-[14px] font-semibold text-text mb-2">Your Eligibility Breakdown</h3>
              <div className="divide-y divide-divider border border-border rounded-(--radius-control) px-3">
                {(detailDrive.eligibilityEvaluation?.details ?? []).map((det) => (
                  <div key={det.criterion} className="py-2 flex items-center justify-between gap-2 text-[13px]">
                    <div>
                      <p className="font-medium text-text">{det.criterion}</p>
                      <p className="text-[12px] text-text-2 num">
                        Required: {det.expected} · Yours: {det.actual}
                      </p>
                    </div>
                    {det.passed ? (
                      <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
                    ) : (
                      <XCircle className="h-4 w-4 text-danger shrink-0" />
                    )}
                  </div>
                ))}
              </div>
              {detailDrive.eligibility.additionalRequirements && (
                <p className="text-[12px] text-text-2 mt-2">
                  Additional Notes: {detailDrive.eligibility.additionalRequirements}
                </p>
              )}
            </div>

            {companyById.get(detailDrive.companyId)?.website && (
              <a
                href={companyById.get(detailDrive.companyId)!.website!}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[13px] text-terracotta-600 hover:underline"
              >
                Company Website <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}
      </Modal>

      {/* Apply Modal */}
      <Modal
        open={Boolean(applyDrive)}
        onClose={() => setApplyDrive(null)}
        title={`Apply — ${applyDrive?.companyName ?? applyDrive?.title ?? ''}`}
        description={applyDrive ? `${applyDrive.roleTitle} · ${formatLpa(applyDrive.ctcLpa)}` : undefined}
        className="max-w-lg"
      >
        <form onSubmit={handleApply} className="space-y-4">
          <FormField id="ap-resume" label="Resume URL">
            <TextInput
              id="ap-resume"
              type="url"
              placeholder="https://"
              value={resumeUrl}
              onChange={(e) => setResumeUrl(e.target.value)}
            />
          </FormField>
          <FormField id="ap-note" label="Cover Note (Optional)">
            <textarea
              id="ap-note"
              rows={3}
              value={coverNote}
              onChange={(e) => setCoverNote(e.target.value)}
              className="w-full rounded-(--radius-control) border border-input-border bg-surface p-3 text-[14px] text-text"
              placeholder="Briefly highlight relevant projects or coursework..."
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setApplyDrive(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              Submit Application
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(withdrawTarget)}
        title="Withdraw this application?"
        description="Withdrawing cancels your active application for this drive. You may re-apply before the deadline if eligible."
        confirmLabel="Withdraw Application"
        confirmVariant="danger"
        loading={withdrawing}
        onCancel={() => setWithdrawTarget(null)}
        onConfirm={() => void handleConfirmWithdraw()}
      />

      <ConfirmDialog
        open={Boolean(offerActionTarget)}
        title={`${offerActionTarget?.decision === 'accepted' ? 'Accept' : 'Decline'} this placement offer?`}
        description="Offer responses are recorded immediately and cannot be reversed by students."
        confirmLabel={offerActionTarget?.decision === 'accepted' ? 'Accept Offer' : 'Decline Offer'}
        confirmVariant={offerActionTarget?.decision === 'accepted' ? 'primary' : 'danger'}
        loading={respondingOffer}
        onCancel={() => setOfferActionTarget(null)}
        onConfirm={() => void handleConfirmOfferDecision()}
      />
    </div>
  );
}
