import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Building2, CalendarClock, Plus, UserCheck } from 'lucide-react';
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
import { formatDate, formatDateTime, formatLpa, labelize, statusBadgeVariant } from './placementHelpers';
import {
  placementsApi,
  type DriveRecord,
  type PlacementOverviewResponse,
  type StudentPlacementProfile,
} from './placementsApi';

export function PlacementsDashboardPage() {
  const [overview, setOverview] = useState<PlacementOverviewResponse | null>(null);
  const [drives, setDrives] = useState<DriveRecord[]>([]);
  const [studentProfiles, setStudentProfiles] = useState<StudentPlacementProfile[]>([]);
  const [directory, setDirectory] = useState<Array<{ userId: string; fullName: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [department, setDepartment] = useState('CSE');
  const [program, setProgram] = useState('B.Tech');
  const [batch, setBatch] = useState('2027');
  const [graduationYear, setGraduationYear] = useState(2027);
  const [cgpa, setCgpa] = useState(8.0);
  const [activeBacklogs, setActiveBacklogs] = useState(0);
  const [academicStanding, setAcademicStanding] = useState<'good' | 'probation'>('good');
  const [savingProfile, setSavingProfile] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, dr, profs, dir] = await Promise.all([
        placementsApi.getOverview(),
        placementsApi.listDrives(),
        placementsApi.listStudentProfiles(),
        placementsApi.listStudentDirectory(),
      ]);
      setOverview(ov);
      setDrives(dr);
      setStudentProfiles(profs);
      setDirectory(dir);
      if (dir.length > 0 && !selectedUserId) {
        setSelectedUserId(dir[0].userId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load placement overview.');
    } finally {
      setLoading(false);
    }
  }, [selectedUserId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openProfileModal = (existing?: StudentPlacementProfile) => {
    if (existing) {
      setSelectedUserId(existing.userId);
      setRollNumber(existing.rollNumber);
      setDepartment(existing.department);
      setProgram(existing.program);
      setBatch(existing.batch);
      setGraduationYear(existing.graduationYear);
      setCgpa(existing.cgpa);
      setActiveBacklogs(existing.activeBacklogs);
      setAcademicStanding(existing.academicStanding);
    } else {
      setSelectedUserId(directory[0]?.userId ?? '');
      setRollNumber('');
      setDepartment('CSE');
      setProgram('B.Tech');
      setBatch('2027');
      setGraduationYear(2027);
      setCgpa(8.0);
      setActiveBacklogs(0);
      setAcademicStanding('good');
    }
    setProfileModalOpen(true);
  };

  const handleSaveStudentProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || !rollNumber.trim()) return;
    setSavingProfile(true);
    setError(null);
    try {
      await placementsApi.upsertStudentProfile(selectedUserId, {
        rollNumber: rollNumber.trim(),
        department: department.trim(),
        program: program.trim(),
        batch: batch.trim(),
        graduationYear,
        cgpa,
        activeBacklogs,
        academicStanding,
        resumeUrl: null,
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

  const departments = useMemo(
    () => Array.from(new Set(studentProfiles.map((p) => p.department))).sort(),
    [studentProfiles]
  );
  const filteredProfiles = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return studentProfiles.filter((sp) => {
      if (deptFilter !== 'all' && sp.department !== deptFilter) return false;
      if (!q) return true;
      return (
        sp.fullName.toLowerCase().includes(q) ||
        sp.rollNumber.toLowerCase().includes(q) ||
        sp.department.toLowerCase().includes(q)
      );
    });
  }, [deptFilter, studentProfiles, studentSearch]);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <Skeleton key={idx} className="h-28 w-full" />
          ))}
        </div>
      </div>
    );
  }

  const m = overview?.metrics;
  const openDrives = drives.filter((d) => d.status === 'open');

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Placements' }, { label: 'Overview' }]} />
      <PageHeader
        eyebrow="CampusOps · Placements"
        title="Placement Overview"
        subtitle="Institutional placement metrics, active campus drives, and student readiness profiles."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => openProfileModal()}>
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              Set Student Readiness
            </Button>
            <Link
              to="/placements/drives"
              className="inline-flex items-center gap-2 h-10 px-4 rounded-(--radius-control) bg-terracotta-600 text-nav-text text-[14px] font-medium hover:opacity-90"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Manage Drives
            </Link>
          </div>
        }
      />

      {error && <Toast tone="danger" title="Error" description={error} onDismiss={() => setError(null)} />}
      {notice && (
        <Toast tone="success" title="Saved" description={notice} onDismiss={() => setNotice(null)} />
      )}

      {m && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <Card variant="tinted">
            <p className="text-[12px] font-medium text-text-2">Total Students</p>
            <p className="text-[28px] font-semibold text-text mt-1 num">{m.totalStudents}</p>
            <p className="text-[12px] text-text-2 mt-1 num">{m.eligibleStudents} eligible for open drives</p>
          </Card>
          <Card>
            <p className="text-[12px] font-medium text-text-2">Registered Companies</p>
            <p className="text-[28px] font-semibold text-text mt-1 num">{m.registeredCompanies}</p>
            <p className="text-[12px] text-text-2 mt-1 num">{m.activeDrives} active drives</p>
          </Card>
          <Card>
            <p className="text-[12px] font-medium text-text-2">Applications & Shortlisted</p>
            <p className="text-[28px] font-semibold text-text mt-1 num">{m.totalApplications}</p>
            <p className="text-[12px] text-text-2 mt-1 num">{m.shortlistedCandidates} shortlisted / in progress</p>
          </Card>
          <Card variant="tinted">
            <p className="text-[12px] font-medium text-text-2">Placement Rate</p>
            <p className="text-[28px] font-semibold text-text mt-1 num">{m.placementPercentage}%</p>
            <p className="text-[12px] text-text-2 mt-1 num">
              {m.placedStudents} placed · {m.selectedStudents} selected
            </p>
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="none">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-terracotta-600" aria-hidden="true" />
              <h2 className="text-[16px] font-semibold text-text">Active Placement Drives</h2>
            </div>
            <Link to="/placements/drives" className="text-[13px] font-medium text-terracotta-600 hover:underline">
              View all
            </Link>
          </div>
          {openDrives.length === 0 ? (
            <EmptyState
              title="No active drives"
              description="Create and publish a drive to open student applications."
              className="border-0"
            />
          ) : (
            <ul className="divide-y divide-border">
              {openDrives.slice(0, 5).map((drive) => (
                <li key={drive.id} className="px-5 py-4 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[14px] font-semibold text-text">{drive.title}</p>
                    <p className="text-[12px] text-text-2 mt-0.5">
                      {drive.companyName ?? 'Company'} · {drive.workLocation} · Min CGPA{' '}
                      {drive.eligibility.minCgpa.toFixed(2)}
                    </p>
                    <p className="text-[12px] text-text-2 mt-1 num">
                      {formatLpa(drive.ctcLpa)} · Deadline {formatDate(drive.applicationDeadline)}
                    </p>
                  </div>
                  <Badge variant={statusBadgeVariant(drive.status)}>{labelize(drive.status)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card padding="none">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-terracotta-600" aria-hidden="true" />
              <h2 className="text-[16px] font-semibold text-text">Upcoming Interviews</h2>
            </div>
            <Link to="/placements/applications" className="text-[13px] font-medium text-terracotta-600 hover:underline">
              Manage
            </Link>
          </div>
          {!overview || overview.upcomingInterviews.length === 0 ? (
            <EmptyState
              title="No scheduled interviews"
              description="Schedule interview rounds from the Applications workspace."
              className="border-0"
            />
          ) : (
            <ul className="divide-y divide-border">
              {overview.upcomingInterviews.map((item) => (
                <li key={item.id} className="px-5 py-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[14px] font-semibold text-text">{item.roundName}</p>
                    <p className="text-[12px] text-text-2 mt-0.5 num">
                      {formatDateTime(item.scheduledAt)} · {item.locationOrLink || 'Venue TBD'}
                    </p>
                  </div>
                  <Badge variant={statusBadgeVariant(item.mode)}>{labelize(item.mode)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Student Academic Readiness Table */}
      <Card padding="none">
        <div className="px-5 py-4 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-terracotta-600" aria-hidden="true" />
            <div>
              <h2 className="text-[16px] font-semibold text-text">Student Academic Readiness</h2>
              <p className="text-[12px] text-text-2">
                Linked to existing institutional student memberships (`public.people`).
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-52">
              <SearchInput
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search student or roll no..."
                aria-label="Search student readiness"
              />
            </div>
            <div className="w-32">
              <Select
                aria-label="Filter readiness by department"
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All depts' },
                  ...departments.map((d) => ({ value: d, label: d })),
                ]}
              />
            </div>
            <Button size="sm" variant="secondary" onClick={() => openProfileModal()}>
              Add / Update Student
            </Button>
          </div>
        </div>

        {filteredProfiles.length === 0 ? (
          <EmptyState
            title="No matching student academic criteria"
            description="Configure CGPA, department, program, and batch for student members so eligibility rules can run."
            className="border-0"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[14px]">
              <thead className="bg-surface-2 border-b border-border text-[12px] font-medium text-text-2">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Roll No</th>
                  <th className="px-4 py-3">Dept / Program</th>
                  <th className="px-4 py-3">Batch</th>
                  <th className="px-4 py-3">CGPA</th>
                  <th className="px-4 py-3">Backlogs</th>
                  <th className="px-4 py-3">Standing</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredProfiles.map((sp) => (
                  <tr key={sp.userId} className="bg-surface">
                    <td className="px-4 py-3 font-medium text-text">{sp.fullName}</td>
                    <td className="px-4 py-3 text-text-2 num">{sp.rollNumber}</td>
                    <td className="px-4 py-3 text-text-2">
                      {sp.department} · {sp.program}
                    </td>
                    <td className="px-4 py-3 text-text-2 num">{sp.batch}</td>
                    <td className="px-4 py-3 font-medium text-text num">{sp.cgpa.toFixed(2)}</td>
                    <td className="px-4 py-3 text-text-2 num">{sp.activeBacklogs}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusBadgeVariant(sp.academicStanding)}>
                        {labelize(sp.academicStanding)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="secondary" onClick={() => openProfileModal(sp)}>
                        Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        title="Student Placement Readiness"
        description="Configure academic criteria for an existing student member."
      >
        <form onSubmit={(e) => void handleSaveStudentProfile(e)} className="space-y-4">
          <FormField id="sp-user" label="Student Member" required>
            <Select
              id="sp-user"
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              options={
                directory.length > 0
                  ? directory.map((d) => ({ value: d.userId, label: d.fullName }))
                  : [{ value: '', label: 'No student members found' }]
              }
            />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField id="sp-roll" label="Roll Number" required>
              <TextInput
                id="sp-roll"
                required
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
              />
            </FormField>
            <FormField id="sp-dept" label="Department" required>
              <TextInput
                id="sp-dept"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
            </FormField>
            <FormField id="sp-program" label="Program" required>
              <TextInput
                id="sp-program"
                required
                value={program}
                onChange={(e) => setProgram(e.target.value)}
              />
            </FormField>
            <FormField id="sp-batch" label="Batch" required>
              <TextInput
                id="sp-batch"
                required
                value={batch}
                onChange={(e) => setBatch(e.target.value)}
              />
            </FormField>
            <FormField id="sp-grad-year" label="Graduation Year" required>
              <TextInput
                id="sp-grad-year"
                type="number"
                required
                value={graduationYear}
                onChange={(e) => setGraduationYear(Number(e.target.value))}
              />
            </FormField>
            <FormField id="sp-cgpa" label="CGPA (0–10)" required>
              <TextInput
                id="sp-cgpa"
                type="number"
                step="0.01"
                min="0"
                max="10"
                required
                value={cgpa}
                onChange={(e) => setCgpa(Number(e.target.value))}
              />
            </FormField>
            <FormField id="sp-backlogs" label="Active Backlogs" required>
              <TextInput
                id="sp-backlogs"
                type="number"
                min="0"
                required
                value={activeBacklogs}
                onChange={(e) => setActiveBacklogs(Number(e.target.value))}
              />
            </FormField>
            <FormField id="sp-standing" label="Academic Standing">
              <Select
                id="sp-standing"
                value={academicStanding}
                onChange={(e) => setAcademicStanding(e.target.value as 'good' | 'probation')}
                options={[
                  { value: 'good', label: 'Good Standing' },
                  { value: 'probation', label: 'Probation' },
                ]}
              />
            </FormField>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setProfileModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingProfile} disabled={!selectedUserId}>
              Save Profile
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
