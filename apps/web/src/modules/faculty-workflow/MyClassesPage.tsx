import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Clock, Layers } from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { Card } from '../../shared/components/Card';
import { EmptyState } from '../../shared/components/EmptyState';
import { PageHeader } from '../../shared/components/PageHeader';
import { Skeleton } from '../../shared/components/Skeleton';
import { ErrorBanner, StatTile } from './components/ui';
import { listCourseAssignments, type CourseAssignment } from './facultyWorkflowApi';

export function MyClassesPage() {
  const [assignments, setAssignments] = useState<CourseAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listCourseAssignments({ scope: 'mine', pageSize: 100 });
      setAssignments(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your course assignments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const terms = useMemo(() => {
    const byTerm = new Map<string, CourseAssignment[]>();
    for (const a of assignments) {
      const list = byTerm.get(a.academicTerm) ?? [];
      list.push(a);
      byTerm.set(a.academicTerm, list);
    }
    return Array.from(byTerm.entries());
  }, [assignments]);

  const currentTerm = terms[0];
  const currentHours = currentTerm?.[1].reduce((s, a) => s + a.weeklyHours, 0) ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Classes"
        subtitle="Courses your HOD has assigned to you, grouped by academic term."
      />

      <section aria-label="Teaching summary" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatTile
          label="Current term"
          value={currentTerm?.[0] ?? '—'}
          icon={<Layers className="h-4 w-4" aria-hidden="true" />}
          loading={loading}
        />
        <StatTile
          label="Courses this term"
          value={error ? '—' : (currentTerm?.[1].length ?? 0)}
          icon={<BookOpen className="h-4 w-4" aria-hidden="true" />}
          loading={loading}
        />
        <StatTile
          label="Weekly teaching hours"
          value={error ? '—' : currentHours}
          hint="As assigned by your HOD"
          icon={<Clock className="h-4 w-4" aria-hidden="true" />}
          loading={loading}
        />
      </section>

      {error ? (
        <ErrorBanner message={error} onRetry={() => void load()} />
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <Card key={i} padding="md" className="space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </Card>
          ))}
        </div>
      ) : assignments.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" aria-hidden="true" />}
          title="No courses assigned yet"
          description="Your HOD assigns courses each term. They will appear here as soon as they are added."
        />
      ) : (
        terms.map(([term, list]) => (
          <section key={term} aria-labelledby={`term-${term}`} className="space-y-3">
            <h2 id={`term-${term}`} className="text-[16px] font-semibold text-text">
              {term}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {list.map((a) => (
                <Card key={a.id} padding="md" className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] text-text-2 num">
                      {a.semester ? `Semester ${a.semester}` : 'Semester not set'}
                    </span>
                    <Badge variant="neutral">Section {a.section}</Badge>
                  </div>
                  <div>
                    <h3 className="text-[15px] font-semibold text-text">
                      <span className="num">{a.courseCode}</span> · {a.courseTitle}
                    </h3>
                    <p className="text-[13px] text-text-2 mt-0.5 num">
                      {a.weeklyHours} {a.weeklyHours === 1 ? 'hour' : 'hours'} per week
                    </p>
                  </div>
                  {a.notes && (
                    <p className="text-[13px] text-text-2 border-t border-divider pt-3">
                      {a.notes}
                    </p>
                  )}
                </Card>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
