import { useCallback, useEffect, useState } from 'react';
import { BarChart3, Download, RefreshCw } from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { BarChart } from '../../shared/components/BarChart';
import { Breadcrumb } from '../../shared/components/Breadcrumb';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { EmptyState } from '../../shared/components/EmptyState';
import { FormField } from '../../shared/components/FormField';
import { PageHeader } from '../../shared/components/PageHeader';
import { Select } from '../../shared/components/Select';
import { Skeleton } from '../../shared/components/Skeleton';
import { Tabs } from '../../shared/components/Tabs';
import { TextInput } from '../../shared/components/TextInput';
import { Toast } from '../../shared/components/Toast';
import { downloadCsv, formatLpa, labelize, statusBadgeVariant } from './placementHelpers';
import {
  placementsApi,
  type AcademicCatalog,
  type PlacementOverviewResponse,
} from './placementsApi';

export function ReportsPage() {
  const [data, setData] = useState<PlacementOverviewResponse | null>(null);
  const [catalog, setCatalog] = useState<AcademicCatalog | null>(null);
  const [tab, setTab] = useState<'company' | 'department' | 'batch' | 'drive'>('company');
  const [department, setDepartment] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, cat] = await Promise.all([
        placementsApi.getReports({
          department: department !== 'all' ? department : undefined,
          from: fromDate || undefined,
          to: toDate || undefined,
        }),
        placementsApi.getCatalog(),
      ]);
      setData(res);
      setCatalog(cat);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load placement reports.');
    } finally {
      setLoading(false);
    }
  }, [department, fromDate, toDate]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleExportCsv = () => {
    if (!data) return;
    if (tab === 'company') {
      downloadCsv(
        'placement-company-report.csv',
        [
          'Company',
          'Industry',
          'Tier',
          'Drives',
          'Applications',
          'Shortlisted',
          'Offers',
          'Accepted Offers',
          'Avg CTC (LPA)',
          'Max CTC (LPA)',
        ],
        data.companyReports.map((c) => [
          c.companyName,
          c.industry,
          labelize(c.tier),
          c.drivesCount,
          c.applicationsCount,
          c.shortlistedCount,
          c.offersCount,
          c.acceptedOffersCount,
          c.avgPackageLpa.toFixed(2),
          c.maxPackageLpa.toFixed(2),
        ])
      );
      return;
    }

    if (tab === 'department') {
      downloadCsv(
        'placement-department-report.csv',
        [
          'Department',
          'Total Students',
          'Eligible Students',
          'Applicants',
          'Placed Students',
          'Placement %',
          'Avg CTC (LPA)',
          'Highest CTC (LPA)',
        ],
        data.departmentReports.map((d) => [
          d.department,
          d.totalStudents,
          d.eligibleStudents,
          d.applicantsCount,
          d.placedStudents,
          d.placementPercentage.toFixed(1),
          d.avgPackageLpa.toFixed(2),
          d.highestPackageLpa.toFixed(2),
        ])
      );
      return;
    }

    if (tab === 'batch') {
      downloadCsv(
        'placement-batch-report.csv',
        [
          'Batch',
          'Total Students',
          'Eligible Students',
          'Applicants',
          'Placed Students',
          'Placement %',
          'Avg CTC (LPA)',
          'Highest CTC (LPA)',
        ],
        data.batchReports.map((b) => [
          b.batch,
          b.totalStudents,
          b.eligibleStudents,
          b.applicantsCount,
          b.placedStudents,
          b.placementPercentage.toFixed(1),
          b.avgPackageLpa.toFixed(2),
          b.highestPackageLpa.toFixed(2),
        ])
      );
      return;
    }

    downloadCsv(
      'placement-drive-report.csv',
      [
        'Drive Title',
        'Company',
        'Status',
        'CTC (LPA)',
        'Openings',
        'Applications',
        'Shortlisted',
        'Interviews',
        'Selected',
        'Accepted Offers',
      ],
      data.driveReports.map((d) => [
        d.driveTitle,
        d.companyName,
        labelize(d.status),
        d.ctcLpa.toFixed(2),
        d.openingsCount,
        d.applicationsCount,
        d.shortlistedCount,
        d.interviewCount,
        d.selectedCount,
        d.acceptedOffersCount,
      ])
    );
  };

  const deptOptions = catalog?.departments.map((d) => d.code) ?? [];

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[{ label: 'Placements', href: '/placements' }, { label: 'Analytics & Reports' }]}
      />

      <PageHeader
        title="Analytics & Reports"
        subtitle="Filtered placement conversion metrics, salary summaries, and CSV exports from Supabase."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className="h-4 w-4" />}
              onClick={() => void loadReports()}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              leftIcon={<Download className="h-4 w-4" />}
              onClick={handleExportCsv}
              disabled={!data}
            >
              Export CSV
            </Button>
          </div>
        }
      />

      {error && <Toast tone="danger" title="Error" description={error} onDismiss={() => setError(null)} />}

      <Card padding="md">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <FormField id="rep-dept" label="Department">
            <Select
              id="rep-dept"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              options={[
                { value: 'all', label: 'All Departments' },
                ...deptOptions.map((d) => ({ value: d, label: d })),
              ]}
            />
          </FormField>
          <FormField id="rep-from" label="From Date">
            <TextInput
              id="rep-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </FormField>
          <FormField id="rep-to" label="To Date">
            <TextInput
              id="rep-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </FormField>
          <div>
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => {
                setDepartment('all');
                setFromDate('');
                setToDate('');
              }}
            >
              Clear Filters
            </Button>
          </div>
        </div>
      </Card>

      {loading || !data ? (
        <div className="space-y-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card variant="tinted" padding="md">
              <p className="text-[12px] text-text-2">Placement Rate</p>
              <p className="text-[28px] font-semibold text-terracotta-600 num mt-1">
                {data.metrics.placementPercentage.toFixed(1)}%
              </p>
              <p className="text-[12px] text-text-2 num mt-1">
                {data.metrics.placedStudents} placed / {data.metrics.eligibleStudents} eligible
              </p>
            </Card>
            <Card padding="md">
              <p className="text-[12px] text-text-2">Shortlist Conversion</p>
              <p className="text-[28px] font-semibold text-text num mt-1">
                {data.metrics.shortlistRatePct.toFixed(1)}%
              </p>
              <p className="text-[12px] text-text-2 num mt-1">
                {data.metrics.shortlistedCandidates} / {data.metrics.totalApplications} applications
              </p>
            </Card>
            <Card padding="md">
              <p className="text-[12px] text-text-2">Interview &amp; Selection</p>
              <p className="text-[28px] font-semibold text-text num mt-1">
                {data.metrics.selectionRatePct.toFixed(1)}%
              </p>
              <p className="text-[12px] text-text-2 num mt-1">
                {data.metrics.interviewRatePct.toFixed(1)}% reached interview ·{' '}
                {data.metrics.selectedStudents} selected
              </p>
            </Card>
            <Card padding="md">
              <p className="text-[12px] text-text-2">Offer Acceptance &amp; CTC</p>
              <p className="text-[28px] font-semibold text-text num mt-1">
                {data.metrics.offerAcceptancePct.toFixed(1)}%
              </p>
              <p className="text-[12px] text-text-2 num mt-1">
                Avg {formatLpa(data.metrics.averagePackageLpa)} ({formatLpa(data.metrics.minPackageLpa)} –{' '}
                {formatLpa(data.metrics.highestPackageLpa)})
              </p>
            </Card>
          </div>

          <Card padding="lg" className="space-y-4">
            <div>
              <h2 className="text-[16px] font-semibold text-text">
                Accepted Offer Package Distribution
              </h2>
              <p className="text-[13px] text-text-2">
                Distribution of accepted compensation packages across salary bands
              </p>
            </div>
            {data.metrics.acceptedOffersCount === 0 ? (
              <EmptyState
                title="No accepted offers yet"
                description="Package distribution charts populate automatically when students accept offers."
                icon={<BarChart3 className="h-5 w-5" />}
              />
            ) : (
              <BarChart
                items={data.packageDistribution.map((b, idx) => ({
                  label: b.label,
                  value: b.count,
                  tone: idx % 2 === 0 ? 'terracotta-500' : 'olive',
                }))}
                max={Math.max(1, ...data.packageDistribution.map((b) => b.count))}
                yLabels={['0', String(Math.max(1, ...data.packageDistribution.map((b) => b.count)))]}
                unitSuffix=" offers"
              />
            )}
          </Card>

          <Tabs
            ariaLabel="Report categories"
            activeId={tab}
            onChange={(id) => setTab(id as 'company' | 'department' | 'batch' | 'drive')}
            items={[
              { id: 'company', label: 'Company-wise' },
              { id: 'department', label: 'Department-wise' },
              { id: 'batch', label: 'Batch-wise' },
              { id: 'drive', label: 'Drive-wise' },
            ]}
          />

          {tab === 'department' && (
            <Card padding="lg" className="space-y-4">
              <div>
                <h2 className="text-[16px] font-semibold text-text">
                  Department Placement Percentage
                </h2>
                <p className="text-[13px] text-text-2">
                  Calculated directly from accepted placement offers and enrolled students
                </p>
              </div>
              {data.departmentReports.length === 0 ? (
                <EmptyState
                  title="No department records yet"
                  description="Department placement charts appear once student records are available."
                  icon={<BarChart3 className="h-5 w-5" />}
                />
              ) : (
                <BarChart
                  items={data.departmentReports.map((d, idx) => ({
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
          )}

          {tab === 'company' && (
            <Card padding="none">
              {data.companyReports.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    title="No company recruitment data"
                    description="Register companies and drives to populate company analytics."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-border bg-surface-2">
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Company</th>
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Drives</th>
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Applications</th>
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Shortlisted</th>
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Accepted Offers</th>
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Max CTC</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-divider">
                      {data.companyReports.map((c) => (
                        <tr key={c.companyId} className="hover:bg-ivory">
                          <td className="py-3 px-4">
                            <p className="text-[13px] font-semibold text-text">{c.companyName}</p>
                            <p className="text-[12px] text-text-2">
                              {c.industry} · {labelize(c.tier)}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-[13px] num">{c.drivesCount}</td>
                          <td className="py-3 px-4 text-[13px] num">{c.applicationsCount}</td>
                          <td className="py-3 px-4 text-[13px] num">{c.shortlistedCount}</td>
                          <td className="py-3 px-4 text-[13px] num">
                            {c.acceptedOffersCount} / {c.offersCount}
                          </td>
                          <td className="py-3 px-4 text-[13px] font-medium num">
                            {formatLpa(c.maxPackageLpa)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}

          {tab === 'department' && (
            <Card padding="none">
              {data.departmentReports.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-border bg-surface-2">
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Department</th>
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Students</th>
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Eligible</th>
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Placed</th>
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Rate</th>
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Avg CTC</th>
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Highest CTC</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-divider">
                      {data.departmentReports.map((d) => (
                        <tr key={d.department} className="hover:bg-ivory">
                          <td className="py-3 px-4 text-[13px] font-semibold text-text">{d.department}</td>
                          <td className="py-3 px-4 text-[13px] num">{d.totalStudents}</td>
                          <td className="py-3 px-4 text-[13px] num">{d.eligibleStudents}</td>
                          <td className="py-3 px-4 text-[13px] num">{d.placedStudents}</td>
                          <td className="py-3 px-4 text-[13px] font-medium num">
                            {d.placementPercentage.toFixed(1)}%
                          </td>
                          <td className="py-3 px-4 text-[13px] num">{formatLpa(d.avgPackageLpa)}</td>
                          <td className="py-3 px-4 text-[13px] num">{formatLpa(d.highestPackageLpa)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}

          {tab === 'batch' && (
            <>
              <Card padding="lg" className="space-y-4">
                <div>
                  <h2 className="text-[16px] font-semibold text-text">
                    Batch Placement Percentage
                  </h2>
                  <p className="text-[13px] text-text-2">
                    Cohort placement outcomes grouped by institutional batch
                  </p>
                </div>
                {data.batchReports.length === 0 ? (
                  <EmptyState
                    title="No batch records yet"
                    description="Batch placement statistics appear once student cohorts are configured."
                    icon={<BarChart3 className="h-5 w-5" />}
                  />
                ) : (
                  <BarChart
                    items={data.batchReports.map((b, idx) => ({
                      label: b.batch,
                      value: b.placementPercentage,
                      tone: idx % 2 === 0 ? 'olive' : 'terracotta-500',
                    }))}
                    max={100}
                    yLabels={['25%', '50%', '75%', '100%']}
                    unitSuffix="%"
                  />
                )}
              </Card>

              {data.batchReports.length > 0 && (
                <Card padding="none">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="border-b border-border bg-surface-2">
                          <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Batch</th>
                          <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Students</th>
                          <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Eligible</th>
                          <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Applicants</th>
                          <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Placed</th>
                          <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Rate</th>
                          <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Avg CTC</th>
                          <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Highest CTC</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-divider">
                        {data.batchReports.map((b) => (
                          <tr key={b.batch} className="hover:bg-ivory">
                            <td className="py-3 px-4 text-[13px] font-semibold text-text num">{b.batch}</td>
                            <td className="py-3 px-4 text-[13px] num">{b.totalStudents}</td>
                            <td className="py-3 px-4 text-[13px] num">{b.eligibleStudents}</td>
                            <td className="py-3 px-4 text-[13px] num">{b.applicantsCount}</td>
                            <td className="py-3 px-4 text-[13px] num">{b.placedStudents}</td>
                            <td className="py-3 px-4 text-[13px] font-medium num">
                              {b.placementPercentage.toFixed(1)}%
                            </td>
                            <td className="py-3 px-4 text-[13px] num">{formatLpa(b.avgPackageLpa)}</td>
                            <td className="py-3 px-4 text-[13px] num">{formatLpa(b.highestPackageLpa)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}
            </>
          )}

          {tab === 'drive' && (
            <Card padding="none">
              {data.driveReports.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    title="No drives found"
                    description="Create placement drives to track drive-level funnel conversion."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-border bg-surface-2">
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Drive</th>
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Status</th>
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">CTC</th>
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Apps</th>
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Shortlisted</th>
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Selected</th>
                        <th className="py-2.5 px-4 text-[12px] font-medium text-text-2">Accepted</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-divider">
                      {data.driveReports.map((d) => (
                        <tr key={d.driveId} className="hover:bg-ivory">
                          <td className="py-3 px-4">
                            <p className="text-[13px] font-semibold text-text">{d.driveTitle}</p>
                            <p className="text-[12px] text-text-2">{d.companyName}</p>
                          </td>
                          <td className="py-3 px-4">
                            <Badge variant={statusBadgeVariant(d.status)}>{labelize(d.status)}</Badge>
                          </td>
                          <td className="py-3 px-4 text-[13px] num">{formatLpa(d.ctcLpa)}</td>
                          <td className="py-3 px-4 text-[13px] num">{d.applicationsCount}</td>
                          <td className="py-3 px-4 text-[13px] num">{d.shortlistedCount}</td>
                          <td className="py-3 px-4 text-[13px] num">{d.selectedCount}</td>
                          <td className="py-3 px-4 text-[13px] num">{d.acceptedOffersCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}
        </>
      )}
    </div>
  );
}
