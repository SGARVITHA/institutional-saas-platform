import { useCallback, useEffect, useMemo, useState } from 'react';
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
  const [drives, setDrives] = useState<DriveRecord[]>([]);
  const [selectedDriveId, setSelectedDriveId] = useState('');
  const [pool, setPool] = useState<
    Array<{ student: StudentPlacementProfile; evaluation: EligibilityEvaluation }>
  >([]);
  const [loadingDrives, setLoadingDrives] = useState(true);
  const [loadingPool, setLoadingPool] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [eligibilityFilter, setEligibilityFilter] = useState<'all' | 'eligible' | 'ineligible'>('all');

  const loadDrives = useCallback(async () => {
    setLoadingDrives(true);
    setError(null);
    try {
      const list = await placementsApi.listDrives();
      setDrives(list);
      if (list.length > 0 && !selectedDriveId) {
        const firstOpen = list.find((d) => d.status === 'open') ?? list[0];
        setSelectedDriveId(firstOpen.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load placement drives.');
    } finally {
      setLoadingDrives(false);
    }
  }, [selectedDriveId]);

  useEffect(() => {
    void loadDrives();
  }, [loadDrives]);

  const loadPool = useCallback(async (driveId: string) => {
    if (!driveId) {
      setPool([]);
      return;
    }
    setLoadingPool(true);
    setError(null);
    try {
      const res = await placementsApi.getEligibilityPool(driveId);
      setPool(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate eligibility pool.');
    } finally {
      setLoadingPool(false);
    }
  }, []);

  useEffect(() => {
    if (selectedDriveId) {
      void loadPool(selectedDriveId);
    }
  }, [loadPool, selectedDriveId]);

  const selectedDrive = useMemo(
    () => drives.find((d) => d.id === selectedDriveId) ?? null,
    [drives, selectedDriveId]
  );

  const filteredPool = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pool.filter(({ student, evaluation }) => {
      if (eligibilityFilter === 'eligible' && !evaluation.eligible) return false;
      if (eligibilityFilter === 'ineligible' && evaluation.eligible) return false;
      if (!q) return true;
      return (
        student.fullName.toLowerCase().includes(q) ||
        student.rollNumber.toLowerCase().includes(q) ||
        student.department.toLowerCase().includes(q) ||
        student.program.toLowerCase().includes(q)
      );
    });
  }, [eligibilityFilter, pool, search]);

  const eligibleCount = useMemo(() => pool.filter((p) => p.evaluation.eligible).length, [pool]);

  const handleExportEligible = () => {
    if (!selectedDrive) return;
    downloadCsv(
      `eligibility-pool-${selectedDrive.roleTitle.toLowerCase().replace(/\s+/g, '-')}.csv`,
      ['Name', 'Roll Number', 'Department', 'Program', 'Batch', 'CGPA', 'Backlogs', 'Status', 'Reasons'],
      filteredPool.map(({ student, evaluation }) => [
        student.fullName,
        student.rollNumber,
        student.department,
        student.program,
        student.batch,
        student.cgpa.toFixed(2),
        student.activeBacklogs,
        evaluation.eligible ? 'Eligible' : 'Ineligible',
        evaluation.reasons.join(' | '),
      ])
    );
  };

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Placements', href: '/placements' }, { label: 'Eligibility Pool' }]} />
      <PageHeader
        eyebrow="CampusOps · Placements"
        title="Eligibility Pool"
        subtitle="Inspect eligible and ineligible students for any drive with rule-by-rule transparency."
        actions={
          <Button
            variant="secondary"
            onClick={handleExportEligible}
            disabled={filteredPool.length === 0}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export Pool CSV
          </Button>
        }
      />

      {error && <Toast tone="danger" title="Error" description={error} onDismiss={() => setError(null)} />}

      <Card padding="sm" className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
        <div className="lg:col-span-5">
          <Select
            aria-label="Select drive"
            value={selectedDriveId}
            onChange={(e) => setSelectedDriveId(e.target.value)}
            options={
              drives.length > 0
                ? drives.map((d) => ({
                    value: d.id,
                    label: `${d.title} (${labelize(d.status)})`,
                  }))
                : [{ value: '', label: 'No drives available' }]
            }
          />
        </div>
        <div className="lg:col-span-4">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student, roll no, or department..."
            aria-label="Search eligibility pool"
          />
        </div>
        <div className="lg:col-span-3">
          <Select
            aria-label="Filter by eligibility"
            value={eligibilityFilter}
            onChange={(e) =>
              setEligibilityFilter(e.target.value as 'all' | 'eligible' | 'ineligible')
            }
            options={[
              { value: 'all', label: `All students (${pool.length})` },
              { value: 'eligible', label: `Eligible only (${eligibleCount})` },
              { value: 'ineligible', label: `Ineligible (${pool.length - eligibleCount})` },
            ]}
          />
        </div>
      </Card>

      {selectedDrive && (
        <Card variant="tinted" className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[12px] font-semibold text-terracotta-600">
              {selectedDrive.companyName ?? 'Company'}
            </p>
            <h2 className="text-[16px] font-semibold text-text">{selectedDrive.title}</h2>
            <p className="text-[12px] text-text-2 mt-0.5 num">
              Min CGPA {selectedDrive.eligibility.minCgpa.toFixed(2)} · Max Backlogs{' '}
              {selectedDrive.eligibility.maxActiveBacklogs} · CTC {formatLpa(selectedDrive.ctcLpa)}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant={statusBadgeVariant(selectedDrive.status)}>
              {labelize(selectedDrive.status)}
            </Badge>
            <Badge variant="success">{eligibleCount} Eligible</Badge>
            <Badge variant="neutral">{pool.length} Evaluated</Badge>
          </div>
        </Card>
      )}

      {loadingDrives || loadingPool ? (
        <Skeleton className="h-64 w-full" />
      ) : drives.length === 0 ? (
        <EmptyState
          icon={<UserCheck className="h-5 w-5" aria-hidden="true" />}
          title="No placement drives created"
          description="Create a placement drive first to evaluate student eligibility."
        />
      ) : filteredPool.length === 0 ? (
        <EmptyState
          icon={<UserCheck className="h-5 w-5" aria-hidden="true" />}
          title="No matching students in pool"
          description="Adjust your search or eligibility filter, or configure student academic profiles on Placement Overview."
        />
      ) : (
        <div className="space-y-3">
          {filteredPool.map(({ student, evaluation }) => (
            <Card key={student.userId} className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <p className="text-[15px] font-semibold text-text">
                    {student.fullName}{' '}
                    <span className="text-[13px] font-normal text-text-2 num">
                      ({student.rollNumber})
                    </span>
                  </p>
                  <p className="text-[12px] text-text-2 num">
                    {student.department} · {student.program} · Batch {student.batch} (
                    {student.graduationYear}) · CGPA {student.cgpa.toFixed(2)} · Backlogs{' '}
                    {student.activeBacklogs}
                  </p>
                </div>
                <Badge
                  variant={evaluation.eligible ? 'success' : 'danger'}
                  icon={
                    evaluation.eligible ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    )
                  }
                >
                  {evaluation.eligible ? 'Eligible' : 'Ineligible'}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-[12px]">
                {evaluation.details.map((d) => (
                  <div
                    key={d.criterion}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-(--radius-control) bg-surface-2 border border-border"
                  >
                    <span className="text-text-2">{d.criterion}</span>
                    <span
                      className={
                        d.passed ? 'text-success font-medium num' : 'text-danger font-medium num'
                      }
                    >
                      {d.actual} ({d.expected})
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
