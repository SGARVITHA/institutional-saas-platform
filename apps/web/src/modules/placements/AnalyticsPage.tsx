import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { BarChart } from '../../shared/components/BarChart';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { DataTable, type DataTableColumn } from '../../shared/components/DataTable';
import { EmptyState } from '../../shared/components/EmptyState';
import { LineAreaChart } from '../../shared/components/LineAreaChart';
import { PageHeader } from '../../shared/components/PageHeader';
import { Select } from '../../shared/components/Select';
import { Skeleton } from '../../shared/components/Skeleton';
import { Toast } from '../../shared/components/Toast';
import { PlacementAdapterNotice } from './PlacementAdapterNotice';
import {
  downloadPlacementCsv,
  getPlacementAnalytics,
  getPlacementCatalog,
  type AcademicCatalog,
  type PlacementAnalyticsResponse,
} from './placementsApi';
import { DRIVE_STATUS_META } from './placementStatus';

export function AnalyticsPage() {
  const [analytics, setAnalytics] = useState<PlacementAnalyticsResponse | null>(null);
  const [catalog, setCatalog] = useState<AcademicCatalog | null>(null);
  const [deptFilter, setDeptFilter] = useState('');
  const [batchFilter, setBatchFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; tone: 'success' | 'danger' } | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, cat] = await Promise.all([
        getPlacementAnalytics({
          department: deptFilter || undefined,
          batch: batchFilter || undefined,
        }),
        getPlacementCatalog(),
      ]);
      setAnalytics(res);
      setCatalog(cat);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load placement analytics.');
    } finally {
      setLoading(false);
    }
  }, [deptFilter, batchFilter]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  async function handleExport(type: 'applications' | 'companies' | 'drives' | 'departments') {
    setDownloading(type);
    try {
      await downloadPlacementCsv(type, { department: deptFilter || undefined });
      setToast({ title: `Exported placement-${type}.csv.`, tone: 'success' });
    } catch (err) {
      setToast({
        title: err instanceof Error ? err.message : 'CSV export failed.',
        tone: 'danger',
      });
    } finally {
      setDownloading(null);
    }
  }

  const companyCols: DataTableColumn<PlacementAnalyticsResponse['companyStats'][number]>[] = [
    {
      key: 'name',
      header: 'Company',
      render: (c) => (
        <div>
          <p className="font-medium text-text">{c.companyName}</p>
          <p className="text-[12px] text-text-2">{c.industry}</p>
        </div>
      ),
    },
    { key: 'drives', header: 'Drives', align: 'right', render: (c) => <span className="num">{c.drivesCount}</span> },
    { key: 'apps', header: 'Applications', align: 'right', render: (c) => <span className="num">{c.applications}</span> },
    { key: 'selected', header: 'Selected', align: 'right', render: (c) => <span className="num font-semibold text-olive">{c.selected}</span> },
    { key: 'rejected', header: 'Rejected', align: 'right', render: (c) => <span className="num text-text-2">{c.rejected}</span> },
  ];

  const driveCols: DataTableColumn<PlacementAnalyticsResponse['driveStats'][number]>[] = [
    {
      key: 'title',
      header: 'Drive',
      render: (d) => (
        <div>
          <p className="font-medium text-text">{d.title}</p>
          <p className="text-[12px] text-text-2">{d.companyName}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (d) => (
        <Badge variant={DRIVE_STATUS_META[d.status].badge}>{DRIVE_STATUS_META[d.status].label}</Badge>
      ),
    },
    { key: 'apps', header: 'Applications', align: 'right', render: (d) => <span className="num">{d.applications}</span> },
    { key: 'shortlisted', header: 'Shortlisted', align: 'right', render: (d) => <span className="num">{d.shortlisted}</span> },
    { key: 'selected', header: 'Selected', align: 'right', render: (d) => <span className="num font-semibold text-olive">{d.selected}</span> },
    { key: 'rate', header: 'Selection Rate', align: 'right', render: (d) => <span className="num">{d.selectionRate.toFixed(1)}%</span> },
  ];

  const batchCols: DataTableColumn<PlacementAnalyticsResponse['batchStats'][number]>[] = [
    { key: 'batch', header: 'Batch', render: (b) => <span className="font-medium num">{b.batch}</span> },
    { key: 'year', header: 'Graduation Year', align: 'right', render: (b) => <span className="num">{b.graduationYear}</span> },
    { key: 'students', header: 'Students', align: 'right', render: (b) => <span className="num">{b.totalStudents}</span> },
    { key: 'placed', header: 'Placed', align: 'right', render: (b) => <span className="num font-semibold text-olive">{b.placed}</span> },
    { key: 'rate', header: 'Placement %', align: 'right', render: (b) => <span className="num">{b.placementRate.toFixed(1)}%</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="INSTITUTIONAL REPORTS"
        title="Placement Analytics & Exports"
        subtitle="Company, department, batch, and drive-level conversion outcomes with CSV downloads."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              loading={downloading === 'applications'}
              onClick={() => void handleExport('applications')}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Applications CSV
            </Button>
            <Button
              size="sm"
              variant="secondary"
              loading={downloading === 'companies'}
              onClick={() => void handleExport('companies')}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Companies CSV
            </Button>
            <Button
              size="sm"
              variant="secondary"
              loading={downloading === 'drives'}
              onClick={() => void handleExport('drives')}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Drives CSV
            </Button>
            <Button
              size="sm"
              loading={downloading === 'departments'}
              onClick={() => void handleExport('departments')}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Departments CSV
            </Button>
          </div>
        }
      />

      {toast && <Toast title={toast.title} tone={toast.tone} onDismiss={() => setToast(null)} />}
      {error && <Toast title="Error loading analytics" description={error} tone="danger" />}
      {analytics && <PlacementAdapterNotice source={analytics.academicDataSource} />}

      {catalog && (
        <div className="flex flex-wrap items-center gap-3">
          <Select
            aria-label="Filter analytics by department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            options={[
              { value: '', label: 'All departments' },
              ...catalog.departments.map((d) => ({ value: d, label: d })),
            ]}
            className="w-44"
          />
          <Select
            aria-label="Filter analytics by batch"
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            options={[
              { value: '', label: 'All batches' },
              ...catalog.batches.map((b) => ({ value: b, label: b })),
            ]}
            className="w-44"
          />
        </div>
      )}

      {loading || !analytics ? (
        <div className="space-y-4">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <>
          <Card padding="lg">
            <h2 className="text-[16px] font-semibold text-text mb-4">
              Selection & Rejection Funnel
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {[
                { label: 'Total Applied', value: analytics.funnel.applied },
                { label: 'Shortlisted', value: analytics.funnel.shortlisted },
                { label: 'Assessment', value: analytics.funnel.assessment },
                { label: 'Interview', value: analytics.funnel.interview },
                { label: 'Selected', value: analytics.funnel.selected },
                { label: 'Rejected', value: analytics.funnel.rejected },
                { label: 'Withdrawn', value: analytics.funnel.withdrawn },
              ].map((step) => (
                <div
                  key={step.label}
                  className="p-3 rounded-(--radius-control) bg-surface-2 border border-border"
                >
                  <p className="text-[12px] text-text-2">{step.label}</p>
                  <p className="text-[22px] font-semibold text-text num mt-1">{step.value}</p>
                </div>
              ))}
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card padding="lg" className="lg:col-span-6">
              <h2 className="text-[16px] font-semibold text-text mb-1">
                Department-wise Placement %
              </h2>
              <p className="text-[13px] text-text-2 mb-4">
                Comparison across academic departments
              </p>
              {analytics.departmentStats.length === 0 ? (
                <EmptyState
                  title="No department records"
                  description="No student department records matched the current filter."
                />
              ) : (
                <BarChart
                  items={analytics.departmentStats.map((d, idx) => ({
                    label: d.department,
                    value: d.placementRate,
                    tone: idx % 2 === 0 ? 'olive' : 'terracotta-500',
                  }))}
                  max={100}
                  yLabels={['0%', '25%', '50%', '75%', '100%']}
                  unitSuffix="%"
                />
              )}
            </Card>

            <Card padding="lg" className="lg:col-span-6">
              <h2 className="text-[16px] font-semibold text-text mb-1">Placement Trends</h2>
              <p className="text-[13px] text-text-2 mb-4">
                Applications submitted vs. selections over time
              </p>
              <LineAreaChart
                labels={
                  analytics.trends.length > 0
                    ? analytics.trends.map((t) => t.label)
                    : ['Current']
                }
                series={[
                  {
                    name: 'Applications',
                    data:
                      analytics.trends.length > 0
                        ? analytics.trends.map((t) => t.applications)
                        : [0],
                    color: 'var(--color-terracotta-500)',
                  },
                  {
                    name: 'Selected',
                    data:
                      analytics.trends.length > 0
                        ? analytics.trends.map((t) => t.selected)
                        : [0],
                    color: 'var(--color-olive)',
                  },
                ]}
                yLabels={['0', '5', '10', '20']}
                min={0}
              />
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card padding="lg" className="lg:col-span-7 space-y-3">
              <h2 className="text-[16px] font-semibold text-text">Company-wise Statistics</h2>
              <DataTable
                columns={companyCols}
                rows={analytics.companyStats}
                getRowKey={(c) => c.companyId}
                emptyMessage="No company statistics available yet."
              />
            </Card>

            <Card padding="lg" className="lg:col-span-5 space-y-3">
              <h2 className="text-[16px] font-semibold text-text">Batch-wise Statistics</h2>
              <DataTable
                columns={batchCols}
                rows={analytics.batchStats}
                getRowKey={(b) => b.batch}
                emptyMessage="No batch records matched your filter."
              />
            </Card>
          </div>

          <Card padding="lg" className="space-y-3">
            <h2 className="text-[16px] font-semibold text-text">Drive-wise Application Statistics</h2>
            <DataTable
              columns={driveCols}
              rows={analytics.driveStats}
              getRowKey={(d) => d.driveId}
              emptyMessage="No placement drives created yet."
            />
          </Card>
        </>
      )}
    </div>
  );
}
