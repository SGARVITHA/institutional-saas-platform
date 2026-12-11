import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { BarChart } from '../../shared/components/BarChart';
import { Breadcrumb } from '../../shared/components/Breadcrumb';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { EmptyState } from '../../shared/components/EmptyState';
import { PageHeader } from '../../shared/components/PageHeader';
import { Skeleton } from '../../shared/components/Skeleton';
import { Tabs } from '../../shared/components/Tabs';
import { Toast } from '../../shared/components/Toast';
import { downloadCsv, formatLpa, labelize, statusBadgeVariant } from './placementHelpers';
import { placementsApi, type PlacementOverviewResponse } from './placementsApi';

export function ReportsPage() {
  const [data, setData] = useState<PlacementOverviewResponse | null>(null);
  const [tab, setTab] = useState<'company' | 'department' | 'drive'>('company');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await placementsApi.getReports();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load placement reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleExportCsv = () => {
    if (!data) return;
    if (tab === 'company') {
      downloadCsv(
        'campusops-placements-company-report.csv',
        [
          'Company',
          'Industry',
          'Tier',
          'Drives',
          'Applicants',
          'Shortlisted',
          'Offers',
          'Accepted',
          'Avg CTC (LPA)',
          'Max CTC (LPA)',
        ],
        data.companyReports.map((r) => [
          r.companyName,
          r.industry,
          r.tier,
          r.drivesCount,
          r.applicationsCount,
          r.shortlistedCount,
          r.offersCount,
          r.acceptedOffersCount,
          r.avgPackageLpa,
          r.maxPackageLpa,
        ])
      );
    } else if (tab === 'department') {
      downloadCsv(
        'campusops-placements-department-report.csv',
        [
          'Department',
          'Total Students',
          'Eligible',
          'Applicants',
          'Placed',
          'Placement %',
          'Avg CTC (LPA)',
          'Highest CTC (LPA)',
        ],
        data.departmentReports.map((r) => [
          r.department,
          r.totalStudents,
          r.eligibleStudents,
          r.applicantsCount,
          r.placedStudents,
          r.placementPercentage,
          r.avgPackageLpa,
          r.highestPackageLpa,
        ])
      );
    } else {
      downloadCsv(
        'campusops-placements-drive-report.csv',
        [
          'Drive',
          'Company',
          'Status',
          'CTC (LPA)',
          'Openings',
          'Applications',
          'Shortlisted',
          'Interview',
          'Selected',
          'Accepted Offers',
        ],
        data.driveReports.map((r) => [
          r.driveTitle,
          r.companyName,
          r.status,
          r.ctcLpa,
          r.openingsCount,
          r.applicationsCount,
          r.shortlistedCount,
          r.interviewCount,
          r.selectedCount,
          r.acceptedOffersCount,
        ])
      );
    }
  };

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[{ label: 'Placements', href: '/placements' }, { label: 'Analytics & Reports' }]}
      />
      <PageHeader
        eyebrow="CampusOps · Placements"
        title="Analytics & Reports"
        subtitle="Company-wise, department-wise, and drive-wise statistics derived directly from placement records."
        actions={
          <Button variant="secondary" onClick={handleExportCsv} disabled={!data}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </Button>
        }
      />

      {error && <Toast tone="danger" title="Error" description={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : !data ? (
        <EmptyState title="No analytics available" description="Unable to load placement data." />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <Card variant="tinted">
              <p className="text-[12px] text-text-2">Placement Rate</p>
              <p className="text-[28px] font-semibold text-text mt-1 num">
                {data.metrics.placementPercentage}%
              </p>
              <p className="text-[12px] text-text-2 mt-1 num">
                {data.metrics.placedStudents} / {data.metrics.totalStudents} placed
              </p>
            </Card>
            <Card>
              <p className="text-[12px] text-text-2">Average CTC</p>
              <p className="text-[28px] font-semibold text-text mt-1 num">
                {data.metrics.averagePackageLpa > 0
                  ? formatLpa(data.metrics.averagePackageLpa)
                  : '—'}
              </p>
            </Card>
            <Card>
              <p className="text-[12px] text-text-2">Median CTC</p>
              <p className="text-[28px] font-semibold text-text mt-1 num">
                {data.metrics.medianPackageLpa > 0
                  ? formatLpa(data.metrics.medianPackageLpa)
                  : '—'}
              </p>
            </Card>
            <Card>
              <p className="text-[12px] text-text-2">Minimum CTC</p>
              <p className="text-[28px] font-semibold text-text mt-1 num">
                {data.metrics.minPackageLpa > 0 ? formatLpa(data.metrics.minPackageLpa) : '—'}
              </p>
            </Card>
            <Card variant="tinted">
              <p className="text-[12px] text-text-2">Highest CTC</p>
              <p className="text-[28px] font-semibold text-text mt-1 num">
                {data.metrics.highestPackageLpa > 0
                  ? formatLpa(data.metrics.highestPackageLpa)
                  : '—'}
              </p>
            </Card>
          </div>

          {data.departmentReports.length > 0 && (
            <Card padding="lg">
              <div className="mb-4">
                <h2 className="text-[16px] font-semibold text-text">
                  Department Placement Percentage
                </h2>
                <p className="text-[13px] text-text-2">
                  Percentage of students with accepted offers per department
                </p>
              </div>
              <BarChart
                items={data.departmentReports.map((d, idx) => ({
                  label: d.department,
                  value: d.placementPercentage,
                  tone: idx % 2 === 0 ? 'terracotta-600' : 'olive',
                }))}
                max={100}
                yLabels={['25%', '50%', '75%', '100%']}
                unitSuffix="%"
              />
            </Card>
          )}

          <Tabs
            activeId={tab}
            onChange={(id) => setTab(id as 'company' | 'department' | 'drive')}
            items={[
              { id: 'company', label: 'Company-wise' },
              { id: 'department', label: 'Department-wise' },
              { id: 'drive', label: 'Drive-wise' },
            ]}
          />

          <Card padding="none">
            <div className="overflow-x-auto">
              {tab === 'company' && (
                <table className="w-full text-left border-collapse text-[14px]">
                  <thead className="bg-surface-2 border-b border-border text-[12px] font-medium text-text-2">
                    <tr>
                      <th className="px-4 py-3">Company</th>
                      <th className="px-4 py-3">Tier</th>
                      <th className="px-4 py-3">Drives</th>
                      <th className="px-4 py-3">Applicants</th>
                      <th className="px-4 py-3">Shortlisted</th>
                      <th className="px-4 py-3">Offers / Accepted</th>
                      <th className="px-4 py-3">Avg / Max CTC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.companyReports.map((row) => (
                      <tr key={row.companyId} className="bg-surface">
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-text">{row.companyName}</p>
                          <p className="text-[12px] text-text-2">{row.industry}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={statusBadgeVariant(row.tier)}>{labelize(row.tier)}</Badge>
                        </td>
                        <td className="px-4 py-3.5 num">{row.drivesCount}</td>
                        <td className="px-4 py-3.5 num">{row.applicationsCount}</td>
                        <td className="px-4 py-3.5 num">{row.shortlistedCount}</td>
                        <td className="px-4 py-3.5 num">
                          {row.offersCount} / {row.acceptedOffersCount}
                        </td>
                        <td className="px-4 py-3.5 num text-[13px]">
                          {row.offersCount > 0
                            ? `${formatLpa(row.avgPackageLpa)} / ${formatLpa(row.maxPackageLpa)}`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {tab === 'department' && (
                <table className="w-full text-left border-collapse text-[14px]">
                  <thead className="bg-surface-2 border-b border-border text-[12px] font-medium text-text-2">
                    <tr>
                      <th className="px-4 py-3">Department</th>
                      <th className="px-4 py-3">Students</th>
                      <th className="px-4 py-3">Eligible</th>
                      <th className="px-4 py-3">Applicants</th>
                      <th className="px-4 py-3">Placed</th>
                      <th className="px-4 py-3">Placement %</th>
                      <th className="px-4 py-3">Avg / Highest CTC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.departmentReports.map((row) => (
                      <tr key={row.department} className="bg-surface">
                        <td className="px-4 py-3.5 font-semibold text-text">{row.department}</td>
                        <td className="px-4 py-3.5 num">{row.totalStudents}</td>
                        <td className="px-4 py-3.5 num">{row.eligibleStudents}</td>
                        <td className="px-4 py-3.5 num">{row.applicantsCount}</td>
                        <td className="px-4 py-3.5 num font-semibold text-success">
                          {row.placedStudents}
                        </td>
                        <td className="px-4 py-3.5 num font-medium">{row.placementPercentage}%</td>
                        <td className="px-4 py-3.5 num text-[13px]">
                          {row.placedStudents > 0
                            ? `${formatLpa(row.avgPackageLpa)} / ${formatLpa(row.highestPackageLpa)}`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {tab === 'drive' && (
                <table className="w-full text-left border-collapse text-[14px]">
                  <thead className="bg-surface-2 border-b border-border text-[12px] font-medium text-text-2">
                    <tr>
                      <th className="px-4 py-3">Drive</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">CTC</th>
                      <th className="px-4 py-3">Openings</th>
                      <th className="px-4 py-3">Applied</th>
                      <th className="px-4 py-3">Shortlisted</th>
                      <th className="px-4 py-3">Interview</th>
                      <th className="px-4 py-3">Selected / Accepted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.driveReports.map((row) => (
                      <tr key={row.driveId} className="bg-surface">
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-text">{row.driveTitle}</p>
                          <p className="text-[12px] text-text-2">{row.companyName}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={statusBadgeVariant(row.status)}>
                            {labelize(row.status)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5 num">{formatLpa(row.ctcLpa)}</td>
                        <td className="px-4 py-3.5 num">{row.openingsCount}</td>
                        <td className="px-4 py-3.5 num">{row.applicationsCount}</td>
                        <td className="px-4 py-3.5 num">{row.shortlistedCount}</td>
                        <td className="px-4 py-3.5 num">{row.interviewCount}</td>
                        <td className="px-4 py-3.5 num">
                          {row.selectedCount} / {row.acceptedOffersCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
