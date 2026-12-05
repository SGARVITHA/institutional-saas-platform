import { ArrowLeft, Plus, UserPlus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../shared/components/Button';
import { EmptyState } from '../../shared/components/EmptyState';
import { SearchInput } from '../../shared/components/SearchInput';
import { Skeleton } from '../../shared/components/Skeleton';
import { useAuth } from '../auth/AuthProvider';
import { opsApi } from './opsApi';
import {
  AssignStudentsDrawer,
  CreateBatchModal,
  CreateCourseModal,
  CreateDepartmentModal,
} from './OpsModals';
import {
  personName,
  type Batch,
  type Course,
  type Department,
  type Program,
  type StudentEnrollment,
} from './opsTypes';

type StructureTab = 'departments' | 'programs_batches' | 'courses' | 'enrollments';

export function AcademicStructurePage() {
  const { id: routeDeptId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { session, role } = useAuth();
  const accessToken = session?.access_token ?? '';
  const userId = session?.user?.id ?? '';

  const [tab, setTab] = useState<StructureTab>(
    routeDeptId ? 'programs_batches' : 'departments'
  );
  const [departments, setDepartments] = useState<Department[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrollments, setEnrollments] = useState<StudentEnrollment[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [assignDrawerOpen, setAssignDrawerOpen] = useState(false);

  const loadAll = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const [depts, progs, allBatches, allCourses] = await Promise.all([
        opsApi.listDepartments(accessToken),
        opsApi.listPrograms(accessToken, routeDeptId),
        opsApi.listBatches(accessToken),
        opsApi.listCourses(accessToken, routeDeptId),
      ]);
      setDepartments(depts);
      setPrograms(progs);

      const allowedProgramIds = new Set(progs.map((p) => p.id));
      const scopedBatches = routeDeptId
        ? allBatches.filter((b) => allowedProgramIds.has(b.program_id))
        : allBatches;
      setBatches(scopedBatches);
      setCourses(allCourses);

      const activeBatch =
        selectedBatchId && scopedBatches.some((b) => b.id === selectedBatchId)
          ? selectedBatchId
          : scopedBatches[0]?.id ?? '';
      setSelectedBatchId(activeBatch);

      if (activeBatch) {
        const enrollRows = await opsApi.listBatchEnrollments(accessToken, activeBatch);
        setEnrollments(enrollRows);
      } else {
        setEnrollments([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load academic structure.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, routeDeptId, selectedBatchId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const activeDepartment = routeDeptId
    ? departments.find((d) => d.id === routeDeptId) ?? null
    : null;

  const canAdmin = role === 'institution_admin';
  const canHodWrite =
    role === 'institution_admin' ||
    (role === 'hod' && (!routeDeptId || activeDepartment?.hod_user_id === userId));

  const q = searchQuery.trim().toLowerCase();
  const deptNameMap = new Map(departments.map((d) => [d.id, d]));
  const progNameMap = new Map(programs.map((p) => [p.id, p]));

  const tabs: Array<{ key: StructureTab; label: string }> = [
    ...(!routeDeptId ? [{ key: 'departments' as const, label: 'Departments' }] : []),
    { key: 'programs_batches', label: 'Programs & Batches' },
    { key: 'courses', label: 'Courses' },
    { key: 'enrollments', label: 'Student Enrollments' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-divider pb-5">
        <div>
          {routeDeptId && (
            <button
              type="button"
              onClick={() => navigate('/operations/structure')}
              className="mb-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-text-2 hover:text-text cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Departments
            </button>
          )}
          <h1 className="font-display text-4xl font-semibold tracking-tight text-text">
            {activeDepartment ? (
              <>
                {activeDepartment.code} <span className="italic font-medium">Structure</span>
              </>
            ) : (
              <>
                Academic <span className="italic font-medium">Structure</span>
              </>
            )}
          </h1>
          <p className="mt-1 text-[14px] text-text-2">
            {activeDepartment
              ? `${activeDepartment.name} • HOD: ${personName(activeDepartment.hod_user_id)}`
              : 'Departments, degree programs, semester batches, courses, and student enrollments.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search..."
            className="w-48"
          />
          {canAdmin && !routeDeptId && (
            <Button variant="secondary" onClick={() => setDeptModalOpen(true)}>
              <Plus className="h-4 w-4" />
              New Department
            </Button>
          )}
          {canHodWrite && (
            <>
              <Button variant="secondary" onClick={() => setBatchModalOpen(true)}>
                <Plus className="h-4 w-4" />
                New Batch
              </Button>
              <Button variant="secondary" onClick={() => setCourseModalOpen(true)}>
                <Plus className="h-4 w-4" />
                New Course
              </Button>
              <Button onClick={() => setAssignDrawerOpen(true)}>
                <UserPlus className="h-4 w-4" />
                Assign Students
              </Button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-(--radius-card) border border-danger/30 bg-champagne-100 px-4 py-3 text-[14px] text-danger">
          {error}
        </div>
      )}

      <div className="flex gap-6 border-b border-divider">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={[
              'border-b-2 pb-3 text-[14px] font-medium transition-colors cursor-pointer',
              tab === t.key
                ? 'border-terracotta-600 text-text'
                : 'border-transparent text-text-2 hover:text-text',
            ].join(' ')}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3 rounded-(--radius-card) border border-border bg-surface p-6">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : (
        <>
          {tab === 'departments' && !routeDeptId && (
            <div className="overflow-hidden rounded-(--radius-card) border border-border bg-surface">
              {departments.length === 0 ? (
                <EmptyState title="No departments" description="Create a department to begin." />
              ) : (
                <table className="w-full border-collapse text-left text-[14px]">
                  <thead>
                    <tr className="border-b border-divider bg-ivory/80 text-[12px] font-medium uppercase tracking-wider text-text-2">
                      <th className="px-6 py-3">Department Name</th>
                      <th className="px-4 py-3">Code</th>
                      <th className="px-6 py-3">Head of Department</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-divider">
                    {departments
                      .filter(
                        (d) =>
                          !q ||
                          d.name.toLowerCase().includes(q) ||
                          d.code.toLowerCase().includes(q)
                      )
                      .map((d) => (
                        <tr
                          key={d.id}
                          onClick={() => navigate(`/operations/departments/${d.id}`)}
                          className="cursor-pointer hover:bg-ivory"
                        >
                          <td className="px-6 py-3.5 font-medium text-text">{d.name}</td>
                          <td className="px-4 py-3.5">
                            <span className="rounded-md border border-champagne-200 bg-champagne-100 px-2 py-0.5 text-[12px] font-semibold text-text">
                              {d.code}
                            </span>
                          </td>
                          <td className="px-6 py-3.5 text-text-2">
                            {personName(d.hod_user_id)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === 'programs_batches' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="rounded-(--radius-card) border border-border bg-surface lg:col-span-5">
                <div className="border-b border-divider px-5 py-3.5">
                  <h2 className="font-display text-xl font-semibold text-text">Programs</h2>
                </div>
                {programs.length === 0 ? (
                  <EmptyState title="No programs" description="No degree programs found." />
                ) : (
                  <div className="divide-y divide-divider">
                    {programs.map((p) => (
                      <div key={p.id} className="px-5 py-3.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[14px] font-medium text-text">{p.name}</span>
                          <span className="rounded-md border border-border bg-ivory px-2 py-0.5 text-[12px] font-semibold text-olive">
                            {p.degree_type}
                          </span>
                        </div>
                        <p className="num mt-1 text-[12px] text-text-2">
                          {deptNameMap.get(p.department_id)?.code ?? 'DEPT'} • {p.duration_years}{' '}
                          Years
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-(--radius-card) border border-border bg-surface lg:col-span-7">
                <div className="border-b border-divider px-5 py-3.5">
                  <h2 className="font-display text-xl font-semibold text-text">
                    Active Batches
                  </h2>
                </div>
                {batches.length === 0 ? (
                  <EmptyState title="No batches" description="No active batches found." />
                ) : (
                  <table className="w-full border-collapse text-left text-[14px]">
                    <thead>
                      <tr className="border-b border-divider bg-ivory/80 text-[12px] font-medium uppercase tracking-wider text-text-2">
                        <th className="px-5 py-3">Batch</th>
                        <th className="px-4 py-3">Cohort</th>
                        <th className="px-4 py-3 text-center">Sem</th>
                        <th className="px-5 py-3 text-center">Section</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-divider">
                      {batches
                        .filter((b) => !q || b.name.toLowerCase().includes(q))
                        .map((b) => (
                          <tr key={b.id} className="hover:bg-ivory/60">
                            <td className="px-5 py-3 font-medium text-text">
                              <div>{b.name}</div>
                              <div className="text-[12px] text-text-2">
                                {progNameMap.get(b.program_id)?.name ?? ''}
                              </div>
                            </td>
                            <td className="num px-4 py-3 text-text-2">{b.academic_year}</td>
                            <td className="num px-4 py-3 text-center text-text">
                              {b.semester}
                            </td>
                            <td className="px-5 py-3 text-center">
                              <span className="rounded-md border border-champagne-200 bg-champagne-100 px-2 py-0.5 text-[12px] font-semibold text-text">
                                {b.section}
                              </span>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {tab === 'courses' && (
            <div className="overflow-hidden rounded-(--radius-card) border border-border bg-surface">
              {courses.length === 0 ? (
                <EmptyState title="No courses" description="No courses registered yet." />
              ) : (
                <table className="w-full border-collapse text-left text-[14px]">
                  <thead>
                    <tr className="border-b border-divider bg-ivory/80 text-[12px] font-medium uppercase tracking-wider text-text-2">
                      <th className="px-6 py-3">Code</th>
                      <th className="px-4 py-3">Course Title</th>
                      <th className="px-4 py-3">Department</th>
                      <th className="px-4 py-3 text-center">Semester</th>
                      <th className="px-6 py-3 text-right">Credits</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-divider">
                    {courses
                      .filter(
                        (c) =>
                          !q ||
                          c.code.toLowerCase().includes(q) ||
                          c.title.toLowerCase().includes(q)
                      )
                      .map((c) => (
                        <tr key={c.id} className="hover:bg-ivory/60">
                          <td className="num px-6 py-3.5 font-semibold text-terracotta-600">
                            {c.code}
                          </td>
                          <td className="px-4 py-3.5 font-medium text-text">{c.title}</td>
                          <td className="px-4 py-3.5 text-text-2">
                            {deptNameMap.get(c.department_id)?.code ?? '—'}
                          </td>
                          <td className="num px-4 py-3.5 text-center text-text">
                            {c.semester}
                          </td>
                          <td className="num px-6 py-3.5 text-right text-text">{c.credits}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === 'enrollments' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-(--radius-card) border border-border bg-ivory px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <label htmlFor="batch-select" className="text-[12px] font-medium text-text-2">
                    Batch Roster:
                  </label>
                  <select
                    id="batch-select"
                    value={selectedBatchId}
                    onChange={(e) => setSelectedBatchId(e.target.value)}
                    className="rounded-(--radius-control) border border-input-border bg-surface px-3 py-1.5 text-[14px] font-medium text-text focus:border-terracotta-600 focus:outline-none"
                  >
                    {batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <span className="num text-[12px] font-medium text-text-2">
                  {enrollments.length} enrolled students
                </span>
              </div>

              <div className="overflow-hidden rounded-(--radius-card) border border-border bg-surface">
                {enrollments.length === 0 ? (
                  <EmptyState
                    title="No enrollments"
                    description="No students are enrolled in this batch yet."
                  />
                ) : (
                  <table className="w-full border-collapse text-left text-[14px]">
                    <thead>
                      <tr className="border-b border-divider bg-ivory/80 text-[12px] font-medium uppercase tracking-wider text-text-2">
                        <th className="px-6 py-3">Roll Number</th>
                        <th className="px-4 py-3">Student Name</th>
                        <th className="px-6 py-3 text-right">CGPA</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-divider">
                      {enrollments.map((e) => (
                        <tr key={e.id} className="hover:bg-ivory/60">
                          <td className="num px-6 py-3.5 font-medium text-text">
                            {e.roll_number}
                          </td>
                          <td className="px-4 py-3.5 text-text">
                            {personName(e.student_user_id)}
                          </td>
                          <td className="num px-6 py-3.5 text-right font-semibold text-olive">
                            {e.cgpa !== null ? e.cgpa.toFixed(2) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </>
      )}

      <CreateDepartmentModal
        open={deptModalOpen}
        onClose={() => setDeptModalOpen(false)}
        accessToken={accessToken}
        onCreated={() => void loadAll()}
      />
      <CreateBatchModal
        open={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        accessToken={accessToken}
        programs={programs}
        onCreated={() => void loadAll()}
      />
      <CreateCourseModal
        open={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        accessToken={accessToken}
        departments={departments}
        scopedDepartmentId={routeDeptId}
        onCreated={() => void loadAll()}
      />
      <AssignStudentsDrawer
        open={assignDrawerOpen}
        onClose={() => setAssignDrawerOpen(false)}
        accessToken={accessToken}
        batches={batches}
        selectedBatchId={selectedBatchId}
        onAssigned={() => void loadAll()}
      />
    </div>
  );
}
