import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  Plus,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { BarChart } from '../../shared/components/BarChart';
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
  formatDate,
  formatDateTime,
  formatLpa,
  labelize,
  statusBadgeVariant,
} from './placementHelpers';
import {
  placementsApi,
  type AcademicCatalog,
  type PlacementOverviewResponse,
  type StudentDirectoryEntry,
  type StudentPlacementProfile,
} from './placementsApi';

export function PlacementsDashboardPage() {
  const [overview, setOverview] = useState<PlacementOverviewResponse | null>(null);
  const [studentProfiles, setStudentProfiles] = useState<StudentPlacementProfile[]>([]);
  const [directory, setDirectory] = useState<StudentDirectoryEntry[]>([]);
  const [catalog, setCatalog] = useState<AcademicCatalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<StudentPlacementProfile | null>(null);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [department, setDepartment] = useState('CSE');
  const [program, setProgram] = useState('B.Tech');
  const [batch, setBatch] = useState('2027');
  const [graduationYear, setGraduationYear] = useState(2027);
  const [cgpa, setCgpa] = useState(8.0);
  const [activeBacklogs, setActiveBacklogs] = useState(0);
  const [academicStanding, setAcademicStanding] = useState<'good' | 'probation'>('good');
  const [skillsText, setSkillsText] = useState('');
  const [resumeUrl, setResumeUrl] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [studentSearch, setStudentSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [cohortPage, setCohortPage] = useState(1);
  const COHORT_PAGE_SIZE = 10;

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, profs, dir, cat] = await Promise.all([
        placementsApi.getOverview(),
        placementsApi.listStudentProfiles(),
        placementsApi.listStudentDirectory(),
        placementsApi.getCatalog(),
      ]);
      setOverview(ov);
      setStudentProfiles(profs);
      setDirectory(dir);
      setCatalog(cat);
      setSelectedUserId((prev) => prev || dir[0]?.userId || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load placement overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedDirectoryEntry = useMemo(
    () => directory.find((d) => d.userId === selectedUserId) ?? null,
    [directory, selectedUserId]
  );

  const hasAuthoritativeOpsEnrollment = Boolean(
    editingProfile?.academicSource === 'institutional_ops' || selectedDirectoryEntry?.hasEnrollment
  );

  const openProfileModal = (existing?: StudentPlacementProfile) => {
    if (existing) {
      setEditingProfile(existing);
      setSelectedUserId(existing.userId);
      setRollNumber(existing.rollNumber);
      setDepartment(existing.department);
      setProgram(existing.program);
      setBatch(existing.batch);
      setGraduationYear(existing.graduationYear);
      setCgpa(existing.cgpa);
      setActiveBacklogs(existing.activeBacklogs);
      setAcademicStanding(existing.academicStanding);
      setSkillsText(existing.skills.join(', '));
      setResumeUrl(existing.resumeUrl ?? '');
    } else {
      const firstDir = directory[0];
      setEditingProfile(null);
      setSelectedUserId(firstDir?.userId ?? '');
      setRollNumber(firstDir?.rollNumber ?? '');
      setDepartment(firstDir?.department ?? catalog?.departments[0]?.code ?? 'CSE');
      setProgram(firstDir?.program ?? catalog?.programs[0] ?? 'B.Tech');
      setBatch(firstDir?.batch ?? catalog?.batches[0] ?? '2027');
      setGraduationYear(catalog?.graduationYears[0] ?? new Date().getFullYear());
      setCgpa(firstDir?.cgpa ?? 8.0);
      setActiveBacklogs(0);
      setAcademicStanding('good');
      setSkillsText('');
      setResumeUrl('');
    }
    setProfileModalOpen(true);
  };

  const handleSelectDirectoryStudent = (uid: string) => {
    setSelectedUserId(uid);
    const existing = studentProfiles.find((s) => s.userId === uid) ?? null;
    if (existing) {
      setEditingProfile(existing);
      setRollNumber(existing.rollNumber);
      setDepartment(existing.department);
      setProgram(existing.program);
      setBatch(existing.batch);
      setGraduationYear(existing.graduationYear);
      setCgpa(existing.cgpa);
      setActiveBacklogs(existing.activeBacklogs);
      setAcademicStanding(existing.academicStanding);
      setSkillsText(existing.skills.join(', '));
      setResumeUrl(existing.resumeUrl ?? '');
      return;
    }
    setEditingProfile(null);
    const dir = directory.find((d) => d.userId === uid);
    setRollNumber(dir?.rollNumber ?? '');
    setDepartment(dir?.department ?? catalog?.departments[0]?.code ?? 'CSE');
    setProgram(dir?.program ?? catalog?.programs[0] ?? 'B.Tech');
    setBatch(dir?.batch ?? catalog?.batches[0] ?? '2027');
    setCgpa(dir?.cgpa ?? 8.0);
  };

  const handleSaveStudentProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return;
    if (!hasAuthoritativeOpsEnrollment && !rollNumber.trim()) {
      setError('Roll number is required when student has no Institutional Ops enrollment.');
      return;
    }
    setSavingProfile(true);
    setError(null);
    try {
      const skills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await placementsApi.upsertStudentProfile(selectedUserId, {
        ...(hasAuthoritativeOpsEnrollment
          ? {}
          : {
              rollNumber: rollNumber.trim(),
              department: department.trim(),
              program: program.trim(),
              batch: batch.trim(),
              cgpa,
            }),
        graduationYear,
        activeBacklogs,
        academicStanding,
        skills,
        resumeUrl: resumeUrl.trim(),
      });
      setProfileModalOpen(false);
      setNotice('Student placement readiness profile saved.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save student profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const departments = useMemo(() => {
    const set = new Set<string>(catalog?.departments.map((d) => d.code) ?? []);
    for (const s of studentProfiles) {
      if (s.department) set.add(s.department);
    }
    return Array.from(set).sort();
  }, [catalog, studentProfiles]);

  const filteredProfiles = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return studentProfiles.filter((s) => {
      if (deptFilter !== 'all' && s.department !== deptFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.rollNumber.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q)
      );
    });
  }, [studentProfiles, studentSearch, deptFilter]);

  const cohortTotalPages = Math.max(1, Math.ceil(filteredProfiles.length / COHORT_PAGE_SIZE));
  const pagedProfiles = useMemo(() => {
    const safePage = Math.min(cohortPage, cohortTotalPages);
    const start = (safePage - 1) * COHORT_PAGE_SIZE;
    return filteredProfiles.slice(start, start + COHORT_PAGE_SIZE);
  }, [filteredProfiles, cohortPage, cohortTotalPages]);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-72" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const metrics = overview?.metrics;
  const activeDrives = overview?.activeDrives ?? [];
  const upcomingDeadlines = overview?.upcomingDeadlines ?? activeDrives;
  const upcomingInterviews = overview?.upcomingInterviews ?? [];
  const recentActivities = overview?.recentActivities ?? [];
  const departmentReports = overview?.departmentReports ?? [];

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Placements' }, { label: 'Overview' }]} />

      <PageHeader
        eyebrow={
          catalog?.academicSource === 'institutional_ops'
            ? 'Synced with Institutional Ops Enrollments'
            : 'Placements Operations'
        }
        title="Placement Overview"
        subtitle="Real-time campus placement progress, recruiter activity, and student readiness."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className="h-4 w-4" />}
              onClick={() => void loadData()}
            >
              Refresh
            </Button>
            <Button
              variant="secondary"
              leftIcon={<UserCheck className="h-4 w-4" />}
              onClick={() => openProfileModal()}
              disabled={directory.length === 0}
            >
              Configure Readiness
            </Button>
            <Link to="/placements/drives">
              <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />}>
                Manage Drives
              </Button>
            </Link>
          </div>
        }
      />

      {error && <Toast tone="danger" title="Error" description={error} onDismiss={() => setError(null)} />}
      {notice && (
        <Toast tone="success" title="Updated" description={notice} onDismiss={() => setNotice(null)} />
      )}

      {/* Primary KPI Grid */}
      <section aria-label="Placement overview metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card variant="tinted" padding="md">
          <p className="text-[12px] font-medium text-text-2">Eligible Students</p>
          <p className="text-[28px] font-semibold text-text num mt-1">
            {metrics?.eligibleStudents ?? 0}
          </p>
          <p className="text-[12px] text-text-2 mt-1 num">
            of {metrics?.totalStudents ?? 0} in cohort
          </p>
        </Card>

        <Card padding="md">
          <p className="text-[12px] font-medium text-text-2">Registered Companies</p>
          <p className="text-[28px] font-semibold text-text num mt-1">
            {metrics?.registeredCompanies ?? 0}
          </p>
          <p className="text-[12px] text-text-2 mt-1 num">
            {metrics?.activeDrives ?? 0} active drives open
          </p>
        </Card>

        <Card padding="md">
          <p className="text-[12px] font-medium text-text-2">Applications & Shortlists</p>
          <p className="text-[28px] font-semibold text-text num mt-1">
            {metrics?.totalApplications ?? 0}
          </p>
          <p className="text-[12px] text-text-2 mt-1 num">
            {metrics?.shortlistedCandidates ?? 0} shortlisted
          </p>
        </Card>

        <Card variant="tinted" padding="md">
          <p className="text-[12px] font-medium text-text-2">Placement Rate</p>
          <p className="text-[28px] font-semibold text-terracotta-600 num mt-1">
            {(metrics?.placementPercentage ?? 0).toFixed(1)}%
          </p>
          <p className="text-[12px] text-text-2 mt-1 num">
            {metrics?.placedStudents ?? 0} placed · {metrics?.acceptedOffersCount ?? 0} accepted offers
          </p>
        </Card>
      </section>

      {/* Secondary Package & Conversion Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card padding="md">
          <p className="text-[12px] font-medium text-text-2">Average CTC</p>
          <p className="text-[20px] font-semibold text-text num mt-1">
            {formatLpa(metrics?.averagePackageLpa ?? 0)}
          </p>
          <p className="text-[12px] text-text-2 mt-0.5 num">
            Median {formatLpa(metrics?.medianPackageLpa ?? 0)}
          </p>
        </Card>
        <Card padding="md">
          <p className="text-[12px] font-medium text-text-2">Highest CTC</p>
          <p className="text-[20px] font-semibold text-text num mt-1">
            {formatLpa(metrics?.highestPackageLpa ?? 0)}
          </p>
          <p className="text-[12px] text-text-2 mt-0.5 num">
            Min {formatLpa(metrics?.minPackageLpa ?? 0)}
          </p>
        </Card>
        <Card padding="md">
          <p className="text-[12px] font-medium text-text-2">Offers Issued</p>
          <p className="text-[20px] font-semibold text-text num mt-1">
            {metrics?.totalOffers ?? 0}
          </p>
          <p className="text-[12px] text-text-2 mt-0.5 num">
            {metrics?.pendingOffersCount ?? 0} pending · {metrics?.acceptedOffersCount ?? 0} accepted
          </p>
        </Card>
      </section>

      {/* Active Drives + Upcoming Interviews + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="lg" className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-semibold text-text">Active Placement Drives</h2>
              <p className="text-[13px] text-text-2">Currently open drives accepting student applications</p>
            </div>
            <Link to="/placements/drives" className="text-[13px] font-medium text-terracotta-600 hover:underline">
              View all
            </Link>
          </div>

          {activeDrives.length === 0 ? (
            <EmptyState
              title="No active placement drives"
              description="Open a placement drive so eligible students can view and apply."
              icon={<Briefcase className="h-5 w-5" />}
            />
          ) : (
            <div className="divide-y divide-divider">
              {activeDrives.map((drive) => (
                <div key={drive.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-text truncate">{drive.title}</p>
                    <p className="text-[12px] text-text-2 num truncate">
                      {drive.companyName ?? 'Company'} · {drive.roleTitle} · {formatLpa(drive.ctcLpa)} · Due{' '}
                      {formatDate(drive.applicationDeadline)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="neutral">{drive.applicantsCount} applicants</Badge>
                    <Badge variant={statusBadgeVariant(drive.status)}>{labelize(drive.status)}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card padding="lg" className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-semibold text-text">Upcoming Interviews</h2>
              <p className="text-[13px] text-text-2">Scheduled candidate rounds across drives</p>
            </div>
            <Link to="/placements/interviews" className="text-[13px] font-medium text-terracotta-600 hover:underline">
              Schedule
            </Link>
          </div>

          {upcomingInterviews.length === 0 ? (
            <EmptyState
              title="No upcoming interviews"
              description="Scheduled candidate interview rounds will appear here."
              icon={<CalendarClock className="h-5 w-5" />}
            />
          ) : (
            <div className="divide-y divide-divider">
              {upcomingInterviews.map((iv) => (
                <div key={iv.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-text truncate">
                      {iv.studentName ?? 'Candidate'} {iv.rollNumber ? `(${iv.rollNumber})` : ''}
                    </p>
                    <p className="text-[12px] text-text-2 num truncate">
                      {iv.companyName ?? 'Company'} · Round {iv.roundNumber}: {iv.roundName} ·{' '}
                      {formatDateTime(iv.scheduledAt)}
                    </p>
                  </div>
                  <Badge variant={statusBadgeVariant(iv.result ?? 'scheduled')}>{labelize(iv.mode)}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Department Outcomes Chart + Upcoming Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="lg" className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-semibold text-text">Department Placement Outcomes</h2>
              <p className="text-[13px] text-text-2">
                Live placement percentage across institutional departments
              </p>
            </div>
            <Link
              to="/placements/analytics"
              className="text-[13px] font-medium text-terracotta-600 hover:underline"
            >
              Full reports
            </Link>
          </div>
          {departmentReports.length === 0 ? (
            <EmptyState
              title="No department outcomes yet"
              description="Department placement percentages appear once student records exist."
              icon={<Building2 className="h-5 w-5" />}
            />
          ) : (
            <BarChart
              items={departmentReports.map((d, idx) => ({
                label: d.department,
                value: d.placementPercentage,
                tone: idx % 2 === 0 ? 'olive' : 'terracotta-500',
              }))}
              max={100}
              yLabels={['25%', '50%', '75%', '100%']}
              unitSuffix="%"
            />
          )}
        </Card>

        <Card padding="lg" className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-semibold text-text">Upcoming Drive Deadlines</h2>
              <p className="text-[13px] text-text-2">Earliest closing open placement drives</p>
            </div>
            <Link
              to="/placements/drives"
              className="text-[13px] font-medium text-terracotta-600 hover:underline"
            >
              All drives
            </Link>
          </div>
          {upcomingDeadlines.length === 0 ? (
            <EmptyState
              title="No upcoming drive deadlines"
              description="Published open drives and their application deadlines appear here."
              icon={<CalendarClock className="h-5 w-5" />}
            />
          ) : (
            <div className="divide-y divide-divider">
              {upcomingDeadlines.map((drive) => (
                <div key={drive.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-text truncate">{drive.title}</p>
                    <p className="text-[12px] text-text-2 truncate">
                      {drive.companyName ?? 'Company'} · {drive.roleTitle}
                    </p>
                  </div>
                  <Badge variant="warning" className="shrink-0 num">
                    Due {formatDate(drive.applicationDeadline)}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Recent Placement Activity */}
      <Card padding="lg" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold text-text">Recent Placement Activity</h2>
            <p className="text-[13px] text-text-2">Latest application submissions and stage transitions</p>
          </div>
          <Link to="/placements/applications" className="text-[13px] font-medium text-terracotta-600 hover:underline">
            All applications
          </Link>
        </div>

        {recentActivities.length === 0 ? (
          <EmptyState
            title="No placement activity yet"
            description="Student applications and stage updates will appear here in real time."
            icon={<CheckCircle2 className="h-5 w-5" />}
          />
        ) : (
          <div className="divide-y divide-divider">
            {recentActivities.map((act) => (
              <div key={act.id} className="py-2.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] text-text">
                    <span className="font-semibold">{act.studentName}</span>{' '}
                    {act.fromStage ? `moved from ${labelize(act.fromStage)} to ` : 'entered '}
                    <span className="font-medium">{labelize(act.toStage)}</span>
                    {act.companyName ? ` · ${act.companyName}` : ''}
                    {act.driveTitle ? ` (${act.driveTitle})` : ''}
                  </p>
                  {act.note && <p className="text-[12px] text-text-2 truncate">{act.note}</p>}
                </div>
                <span className="text-[12px] text-text-2 num shrink-0">{formatDateTime(act.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Student Placement Readiness Roster */}
      <Card padding="lg" className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-text">Student Placement Cohort</h2>
            <p className="text-[13px] text-text-2">
              Academic records resolved from Institutional Ops enrollments and placement readiness profiles.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <SearchInput
              value={studentSearch}
              onChange={(e) => {
                setStudentSearch(e.target.value);
                setCohortPage(1);
              }}
              onClear={() => {
                setStudentSearch('');
                setCohortPage(1);
              }}
              placeholder="Search student or roll no..."
              className="w-full sm:w-64"
            />
            <Select
              aria-label="Filter by department"
              value={deptFilter}
              onChange={(e) => {
                setDeptFilter(e.target.value);
                setCohortPage(1);
              }}
              options={[
                { value: 'all', label: 'All Departments' },
                ...departments.map((d) => ({ value: d, label: d })),
              ]}
              className="w-full sm:w-44"
            />
          </div>
        </div>

        {filteredProfiles.length === 0 ? (
          <EmptyState
            title="No student placement profiles found"
            description="Students with Institutional Ops enrollments appear automatically, or configure placement readiness manually."
            icon={<Building2 className="h-5 w-5" />}
          />
        ) : (
          <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-surface-2">
                  <th className="py-2.5 px-3 text-[12px] font-medium text-text-2">Student</th>
                  <th className="py-2.5 px-3 text-[12px] font-medium text-text-2">Department / Batch</th>
                  <th className="py-2.5 px-3 text-[12px] font-medium text-text-2">CGPA</th>
                  <th className="py-2.5 px-3 text-[12px] font-medium text-text-2">Backlogs</th>
                  <th className="py-2.5 px-3 text-[12px] font-medium text-text-2">Standing</th>
                  <th className="py-2.5 px-3 text-[12px] font-medium text-text-2">Source</th>
                  <th className="py-2.5 px-3 text-[12px] font-medium text-text-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider">
                {pagedProfiles.map((stu) => (
                  <tr key={stu.userId} className="hover:bg-ivory transition-colors">
                    <td className="py-3 px-3">
                      <p className="text-[13px] font-medium text-text">{stu.fullName}</p>
                      <p className="text-[12px] text-text-2 num">{stu.rollNumber || 'No roll no'}</p>
                    </td>
                    <td className="py-3 px-3 text-[13px] text-text-2">
                      {stu.department} · {stu.program} · <span className="num">{stu.batch}</span>
                    </td>
                    <td className="py-3 px-3 text-[13px] font-medium text-text num">
                      {stu.cgpa.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-[13px] text-text-2 num">{stu.activeBacklogs}</td>
                    <td className="py-3 px-3">
                      <Badge variant={statusBadgeVariant(stu.academicStanding)}>
                        {labelize(stu.academicStanding)}
                      </Badge>
                    </td>
                    <td className="py-3 px-3">
                      <Badge variant={stu.academicSource === 'institutional_ops' ? 'success' : 'neutral'}>
                        {stu.academicSource === 'institutional_ops' ? 'Ops Synced' : 'Placement Profile'}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <Button variant="secondary" size="sm" onClick={() => openProfileModal(stu)}>
                        Edit Readiness
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {cohortTotalPages > 1 && (
            <div className="flex items-center justify-between pt-3 border-t border-border text-[13px] text-text-2">
              <span className="num">
                Page {Math.min(cohortPage, cohortTotalPages)} of {cohortTotalPages} (
                {filteredProfiles.length} students)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={cohortPage <= 1}
                  onClick={() => setCohortPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={cohortPage >= cohortTotalPages}
                  onClick={() => setCohortPage((p) => Math.min(cohortTotalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
          </>
        )}
      </Card>

      {/* Configure / Edit Student Readiness Modal */}
      <Modal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        title={editingProfile ? `Placement Readiness — ${editingProfile.fullName}` : 'Configure Student Placement Readiness'}
        description={
          hasAuthoritativeOpsEnrollment
            ? 'Academic identity (roll number, department, program, batch, CGPA) is synced from Institutional Ops.'
            : 'Configure placement readiness and fallback academic details for this student.'
        }
        className="max-w-xl"
      >
        <form onSubmit={handleSaveStudentProfile} className="space-y-4">
          {!editingProfile && (
            <FormField id="stu-select" label="Student Member" required>
              <Select
                id="stu-select"
                value={selectedUserId}
                onChange={(e) => handleSelectDirectoryStudent(e.target.value)}
                options={directory.map((d) => ({
                  value: d.userId,
                  label: d.rollNumber ? `${d.fullName} (${d.rollNumber})` : d.fullName,
                }))}
              />
            </FormField>
          )}

          {hasAuthoritativeOpsEnrollment ? (
            <div className="p-3 rounded-(--radius-control) bg-ivory border border-border text-[13px] space-y-1">
              <p className="font-medium text-text">
                Institutional Enrollment Linked: {rollNumber || 'N/A'}
              </p>
              <p className="text-text-2 num">
                {department} · {program} · Batch {batch} · CGPA {cgpa.toFixed(2)}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField id="stu-roll" label="Roll Number" required>
                <TextInput
                  id="stu-roll"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  required
                />
              </FormField>
              <FormField id="stu-dept" label="Department" required>
                <TextInput
                  id="stu-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  required
                />
              </FormField>
              <FormField id="stu-prog" label="Program" required>
                <TextInput
                  id="stu-prog"
                  value={program}
                  onChange={(e) => setProgram(e.target.value)}
                  required
                />
              </FormField>
              <FormField id="stu-batch" label="Batch" required>
                <TextInput
                  id="stu-batch"
                  value={batch}
                  onChange={(e) => setBatch(e.target.value)}
                  required
                />
              </FormField>
              <FormField id="stu-cgpa" label="CGPA (0 - 10)" required>
                <TextInput
                  id="stu-cgpa"
                  type="number"
                  step="0.01"
                  min={0}
                  max={10}
                  value={cgpa}
                  onChange={(e) => setCgpa(Number(e.target.value))}
                  required
                />
              </FormField>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField id="stu-grad" label="Graduation Year" required>
              <TextInput
                id="stu-grad"
                type="number"
                min={2000}
                max={2100}
                value={graduationYear}
                onChange={(e) => setGraduationYear(Number(e.target.value))}
                required
              />
            </FormField>
            <FormField id="stu-backlogs" label="Active Backlogs" required>
              <TextInput
                id="stu-backlogs"
                type="number"
                min={0}
                max={50}
                value={activeBacklogs}
                onChange={(e) => setActiveBacklogs(Number(e.target.value))}
                required
              />
            </FormField>
            <FormField id="stu-standing" label="Academic Standing" required>
              <Select
                id="stu-standing"
                value={academicStanding}
                onChange={(e) => setAcademicStanding(e.target.value as 'good' | 'probation')}
                options={[
                  { value: 'good', label: 'Good Standing' },
                  { value: 'probation', label: 'Probation' },
                ]}
              />
            </FormField>
          </div>

          <FormField id="stu-skills" label="Skills (comma-separated)">
            <TextInput
              id="stu-skills"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="TypeScript, SQL, React"
            />
          </FormField>

          <FormField id="stu-resume" label="Resume URL">
            <TextInput
              id="stu-resume"
              type="url"
              value={resumeUrl}
              onChange={(e) => setResumeUrl(e.target.value)}
              placeholder="https://"
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setProfileModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingProfile}>
              Save Profile
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
