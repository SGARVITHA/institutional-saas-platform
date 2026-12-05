import {
  ArrowRight,
  Award,
  BookOpen,
  Building,
  Layers,
  Plus,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../shared/components/Button';
import { EmptyState } from '../../shared/components/EmptyState';
import { SearchInput } from '../../shared/components/SearchInput';
import { Skeleton } from '../../shared/components/Skeleton';
import { useAuth } from '../auth/AuthProvider';
import { opsApi } from './opsApi';
import {
  CreateClubModal,
  CreateCourseModal,
  CreateDepartmentModal,
} from './OpsModals';
import { personName, type Department, type OpsOverview } from './opsTypes';

export function OperationsOverviewPage() {
  const { session, role } = useAuth();
  const accessToken = session?.access_token ?? '';
  const navigate = useNavigate();

  const [overview, setOverview] = useState<OpsOverview | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [enrolledByDept, setEnrolledByDept] = useState<Record<string, number>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [clubModalOpen, setClubModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const [ov, depts, progs, batches] = await Promise.all([
        opsApi.getOverview(accessToken),
        opsApi.listDepartments(accessToken),
        opsApi.listPrograms(accessToken),
        opsApi.listBatches(accessToken),
      ]);
      setOverview(ov);
      setDepartments(depts);

      const progDept = new Map(progs.map((p) => [p.id, p.department_id]));
      const batchDept = new Map<string, string>();
      for (const b of batches) {
        const dId = progDept.get(b.program_id);
        if (dId) batchDept.set(b.id, dId);
      }

      const enrollCounts: Record<string, number> = {};
      const allEnrolls = await Promise.all(
        batches.map((b) => opsApi.listBatchEnrollments(accessToken, b.id))
      );
      allEnrolls.forEach((rows, idx) => {
        const dId = batchDept.get(batches[idx].id);
        if (dId) enrollCounts[dId] = (enrollCounts[dId] ?? 0) + rows.length;
      });
      setEnrolledByDept(enrollCounts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load institutional operations.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const canAdmin = role === 'institution_admin';
  const canCreateCourse = role === 'institution_admin' || role === 'hod';

  const q = searchQuery.trim().toLowerCase();
  const filteredDepartments = (overview?.department_summaries ?? []).filter(
    (d) =>
      !q ||
      d.name.toLowerCase().includes(q) ||
      d.code.toLowerCase().includes(q) ||
      personName(d.hod_user_id).toLowerCase().includes(q)
  );

  const kpiCards = [
    {
      label: 'Total Departments',
      value: overview?.kpis.departments ?? 0,
      icon: Building,
      iconBg: 'bg-champagne-100',
      iconColor: 'text-terracotta-600',
    },
    {
      label: 'Active Batches',
      value: overview?.kpis.active_batches ?? 0,
      icon: Layers,
      iconBg: 'bg-champagne-200/70',
      iconColor: 'text-olive',
    },
    {
      label: 'Total Courses',
      value: overview?.kpis.courses ?? 0,
      icon: BookOpen,
      iconBg: 'bg-champagne-100',
      iconColor: 'text-warning',
    },
    {
      label: 'Student Clubs',
      value: overview?.kpis.clubs ?? 0,
      icon: Users,
      iconBg: 'bg-champagne-200/70',
      iconColor: 'text-success',
    },
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-divider pb-5">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-widest text-text-2">
            Campus Administration &amp; Operations
          </p>
          <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight text-text">
            Institutional <span className="italic font-medium">Operations</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canAdmin && (
            <Button onClick={() => setDeptModalOpen(true)}>
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              Add Department
            </Button>
          )}
          {canCreateCourse && (
            <Button variant="secondary" onClick={() => setCourseModalOpen(true)}>
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              Add Course
            </Button>
          )}
          {canAdmin && (
            <Button variant="secondary" onClick={() => setClubModalOpen(true)}>
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              Create Club
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-(--radius-card) border border-danger/30 bg-champagne-100 px-4 py-3 text-[14px] text-danger">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-(--radius-card) border border-border bg-ivory p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium uppercase tracking-wider text-text-2">
                  {card.label}
                </span>
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-(--radius-control) ${card.iconBg} ${card.iconColor}`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.5} />
                </span>
              </div>
              <div className="num mt-3 text-3xl font-semibold tracking-tight text-text">
                {loading ? <Skeleton className="h-8 w-14" /> : card.value}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-(--radius-card) border border-border bg-surface lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-divider px-6 py-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-text">
                Department Directory
              </h2>
              <p className="text-[12px] text-text-2">
                Click any department row to inspect its programs, batches, and courses.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <SearchInput
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter departments..."
                className="w-48"
              />
              <button
                type="button"
                onClick={() => navigate('/operations/structure')}
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-terracotta-600 hover:underline cursor-pointer"
              >
                Full Structure
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            {loading ? (
              <div className="space-y-3 p-6">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : filteredDepartments.length === 0 ? (
              <EmptyState
                title="No departments found"
                description="No departments match your current search."
              />
            ) : (
              <table className="w-full border-collapse text-left text-[14px]">
                <thead>
                  <tr className="border-b border-divider bg-ivory/70 text-[12px] font-medium uppercase tracking-wider text-text-2">
                    <th className="px-6 py-3">Department</th>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Assigned HOD</th>
                    <th className="px-4 py-3 text-right">Batches</th>
                    <th className="px-6 py-3 text-right">Enrolled Students</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-divider">
                  {filteredDepartments.map((dept) => (
                    <tr
                      key={dept.id}
                      onClick={() => navigate(`/operations/departments/${dept.id}`)}
                      className="cursor-pointer transition-colors hover:bg-ivory"
                    >
                      <td className="px-6 py-3.5 font-medium text-text">{dept.name}</td>
                      <td className="px-4 py-3.5">
                        <span className="inline-block rounded-md border border-champagne-200 bg-champagne-100 px-2 py-0.5 text-[12px] font-semibold text-text">
                          {dept.code}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-text-2">
                        {personName(dept.hod_user_id)}
                      </td>
                      <td className="num px-4 py-3.5 text-right text-text">
                        {dept.batch_count}
                      </td>
                      <td className="num px-6 py-3.5 text-right font-medium text-text">
                        {enrolledByDept[dept.id] ?? 0}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <section className="rounded-(--radius-card) border border-border bg-surface lg:col-span-4">
          <div className="flex items-center justify-between border-b border-divider px-5 py-4">
            <h2 className="font-display text-2xl font-semibold text-text">
              Recent Club Activity
            </h2>
            <button
              type="button"
              onClick={() => navigate('/clubs')}
              className="text-[12px] font-semibold text-terracotta-600 hover:underline cursor-pointer"
            >
              View Clubs
            </button>
          </div>

          {loading ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : (overview?.recent_club_activities ?? []).length === 0 ? (
            <EmptyState
              title="No recent club activities"
              description="Verified club participation logs will appear here."
            />
          ) : (
            <div className="divide-y divide-divider px-5">
              {(overview?.recent_club_activities ?? []).map((act) => (
                <div key={act.id} className="py-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md border border-border bg-ivory px-2 py-0.5 text-[12px] font-medium text-olive">
                      <Award className="h-3 w-3" strokeWidth={1.75} />
                      {act.activity_type}
                    </span>
                    <span className="num text-[12px] text-text-2">{act.activity_date}</span>
                  </div>
                  <p className="mt-1.5 text-[14px] font-medium text-text">{act.title}</p>
                  <p className="mt-0.5 text-[12px] text-text-2">
                    {personName(act.student_user_id)} • {act.club_name ?? 'Campus Club'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <CreateDepartmentModal
        open={deptModalOpen}
        onClose={() => setDeptModalOpen(false)}
        accessToken={accessToken}
        onCreated={() => void loadData()}
      />
      <CreateCourseModal
        open={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        accessToken={accessToken}
        departments={departments}
        onCreated={() => void loadData()}
      />
      <CreateClubModal
        open={clubModalOpen}
        onClose={() => setClubModalOpen(false)}
        accessToken={accessToken}
        onCreated={() => void loadData()}
      />
    </div>
  );
}
