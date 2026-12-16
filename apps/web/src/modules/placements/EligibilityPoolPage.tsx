import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Download, UserCheck, XCircle } from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { Breadcrumb } from '../../shared/components/Breadcrumb';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { EmptyState } from '../../shared/components/EmptyState';
import { PageHeader } from '../../shared/components/PageHeader';
import { SearchInput } from '../../shared/components/SearchInput';
import { Select } from '../../shared/components/Select';
import { Skeleton } from '../../shared/components/Skeleton';
import { Toast } from '../../shared/components/Toast';
import { downloadCsv, formatLpa, labelize, statusBadgeVariant } from './placementHelpers';
import {
  placementsApi,
  type DriveRecord,
  type EligibilityEvaluation,
  type StudentPlacementProfile,
} from './placementsApi';

export function EligibilityPoolPage() {
  const [searchParams] = useSearchParams();
  const initialDriveId = searchParams.get('driveId') ?? '';

  const [drives, setDrives] = useState<DriveRecord[]>([]);
  const [selectedDriveId, setSelectedDriveId] = useState(initialDriveId);
  const [pool, setPool] = useState<
    Array<{ student: StudentPlacementProfile; evaluation: EligibilityEvaluation }>
  >([]);
  const [loadingDrives, setLoadingDrives] = useState(true);
  const [loadingPool, setLoadingPool] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [eligibilityFilter, setEligibilityFilter] = useState<'all' | 'eligible' | 'ineligible'>('all');
  const [deptFilter, setDeptFilter] = useState('all');

  const loadDrives = useCallback(async () => {
    setLoadingDrives(true);
    setError(null);
    try {
      const list = await placementsApi.listDrives();
      setDrives(list);
      setSelectedDriveId((prev) => {
        if (prev && list.some((d) => d.id === prev)) return prev;
        return list[0]?.id ?? '';
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load placement drives.');
    } finally {
      setLoadingDrives(false);
    }
  }, []);

  const loadPool = useCallback(async (driveId: string) => {
    if (!driveId) {
      setPool([]);
      return;
    }
    setLoadingPool(true);
    setError(null);
    try {
      const rows = await placementsApi.getEligibilityPool(driveId);
      setPool(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to compute eligibility pool.');
    } finally {
      setLoadingPool(false);
    }
  }, []);

  useEffect(() => {
    void loadDrives();
  }, [loadDrives]);

  useEffect(() => {
    if (selectedDriveId) {
      void loadPool(selectedDriveId);
    }
  }, [selectedDriveId, loadPool]);

  const selectedDrive = useMemo(
    () => drives.find((d) => d.id === selectedDriveId) ?? null,
    [drives, selectedDriveId]
  );

  const departments = useMemo(
    () => Array.from(new Set(pool.map((p) => p.student.department))).sort(),
    [pool]
  );

  const filteredPool = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pool.filter(({ student, evaluation }) => {
      if (eligibilityFilter === 'eligible' && !evaluation.eligible) return false;
      if (eligibilityFilter === 'ineligible' && evaluation.eligible) return false;
      if (deptFilter !== 'all' && student.department !== deptFilter) return false;
      if (!q) return true;
      return (
        student.fullName.toLowerCase().includes(q) ||
        student.rollNumber.toLowerCase().includes(q) ||
        student.department.toLowerCase().includes(q)
      );
    });
  }, [pool, search, eligibilityFilter, deptFilter]);

  const eligibleCount = useMemo(
    () => pool.filter((item) => item.evaluation.eligible).length,
    [pool]
  );

  const handleExport = () => {
    if (!selectedDrive) return;
    downloadCsv(
      `eligibility-pool-${selectedDrive.title.toLowerCase().replace(/\s+/g, '-')}.csv`,
      ['Name', 'Roll Number', 'Department', 'Program', 'Batch', 'CGPA', 'Backlogs', 'Eligible', 'Reasons'],
      filteredPool.map(({ student, evaluation }) => [
        student.fullName,
        student.rollNumber,
        student.department,
        student.program,
        student.batch,
        student.cgpa.toFixed(2),
        student.activeBacklogs,
        evaluation.eligible ? 'Eligible' : 'Ineligible',
        evaluation.reasons.join('; '),
      ])
    );
  };

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Placements', href: '/placements' }, { label: 'Eligibility Pool' }]} />

      <PageHeader
        title="Eligibility Pool"
        subtitle="Evaluate student eligibility against drive criteria using live academic enrollment and readiness records."
        actions={
          <Button
            variant="secondary"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={handleExport}
            disabled={filteredPool.length === 0}
          >
            Export CSV
          </Button>
        }
      />

      {error && <Toast tone="danger" title="Error" description={error} onDismiss={() => setError(null)} />}

      <Card padding="md">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <Select
              aria-label="Select drive"
              value={selectedDriveId}
              onChange={(e) => setSelectedDriveId(e.target.value)}
              disabled={loadingDrives || drives.length === 0}
              options={
                drives.length === 0
                  ? [{ value: '', label: 'No drives available' }]
                  : drives.map((d) => ({
                      value: d.id,
                      label: `${d.companyName ?? 'Company'} — ${d.title}`,
                    }))
              }
            />
          </div>
          <div className="md:col-span-4">
            <SearchInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch('')}
              placeholder="Search student, roll no, or department..."
            />
          </div>
          <div className="md:col-span-2">
            <Select
              aria-label="Filter by eligibility"
              value={eligibilityFilter}
              onChange={(e) =>
                setEligibilityFilter(e.target.value as 'all' | 'eligible' | 'ineligible')
              }
              options={[
                { value: 'all', label: 'All Students' },
                { value: 'eligible', label: 'Eligible Only' },
                { value: 'ineligible', label: 'Ineligible Only' },
              ]}
            />
          </div>
          <div className="md:col-span-2">
            <Select
              aria-label="Filter by department"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Depts' },
                ...departments.map((d) => ({ value: d, label: d })),
              ]}
            />
          </div>
        </div>

        {selectedDrive && (
          <div className="mt-4 pt-3 border-t border-divider flex flex-wrap items-center gap-3 text-[13px] text-text-2 num">
            <Badge variant={statusBadgeVariant(selectedDrive.status)}>
              {labelize(selectedDrive.status)}
            </Badge>
            <span>CTC: {formatLpa(selectedDrive.ctcLpa)}</span>
            <span>Min CGPA: {selectedDrive.eligibility.minCgpa.toFixed(2)}</span>
            <span>Max Backlogs: {selectedDrive.eligibility.maxActiveBacklogs}</span>
            <span className="font-semibold text-text">
              {eligibleCount} eligible / {pool.length} total students
            </span>
          </div>
        )}
      </Card>

      {loadingDrives || loadingPool ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : filteredPool.length === 0 ? (
        <EmptyState
          title="No students in eligibility pool"
          description="Verify students have academic enrollments or placement profiles configured."
          icon={<UserCheck className="h-5 w-5" />}
        />
      ) : (
        <Card padding="none">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-surface-2">
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Student</th>
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Academic</th>
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">CGPA / Backlogs</th>
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Status</th>
                  <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Evaluation Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider">
                {filteredPool.map(({ student, evaluation }) => (
                  <tr key={student.userId} className="hover:bg-ivory transition-colors">
                    <td className="py-3 px-4">
                      <p className="text-[13px] font-semibold text-text">{student.fullName}</p>
                      <p className="text-[12px] text-text-2 num">{student.rollNumber || '—'}</p>
                    </td>
                    <td className="py-3 px-4 text-[13px] text-text-2">
                      {student.department} · {student.program} · <span className="num">{student.batch}</span>
                    </td>
                    <td className="py-3 px-4 text-[13px] text-text num">
                      {student.cgpa.toFixed(2)} CGPA · {student.activeBacklogs} backlogs
                    </td>
                    <td className="py-3 px-4">
                      {evaluation.eligible ? (
                        <Badge variant="success" icon={<CheckCircle2 className="h-3.5 w-3.5" />}>
                          Eligible
                        </Badge>
                      ) : (
                        <Badge variant="danger" icon={<XCircle className="h-3.5 w-3.5" />}>
                          Ineligible
                        </Badge>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[12px] text-text-2">
                      {evaluation.eligible
                        ? 'Meets all drive eligibility rules'
                        : evaluation.reasons.join(' · ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
