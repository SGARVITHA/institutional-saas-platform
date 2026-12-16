import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  placementsApi,
  type PlacementOverviewResponse,
} from '../../../modules/placements/placementsApi';
import { Badge } from '../../../shared/components/Badge';
import { BarChart } from '../../../shared/components/BarChart';
import { Card } from '../../../shared/components/Card';
import { Skeleton } from '../../../shared/components/Skeleton';

function usePlacementOverviewWidget() {
  const [data, setData] = useState<PlacementOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    placementsApi
      .getOverview()
      .then((res) => {
        if (!mounted) return;
        setData(res);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'Unable to load placement metrics.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return { data, loading, error };
}

export function PlacementRateWidget() {
  const { data, loading, error } = usePlacementOverviewWidget();

  return (
    <Card variant="tinted" padding="lg" className="flex flex-col justify-between gap-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-text">Placement Rate</h2>
        <Badge variant="success">{data?.metrics.acceptedOffersCount ?? 0} accepted</Badge>
      </div>
      {loading ? (
        <Skeleton className="h-16 w-full" />
      ) : error ? (
        <p className="text-[13px] text-danger">{error}</p>
      ) : (
        <div>
          <div className="text-[32px] leading-9.5 font-semibold text-text num">
            {(data?.metrics.placementPercentage ?? 0).toFixed(1)}%
          </div>
          <p className="text-[13px] text-text-2 mt-1 num">
            {data?.metrics.placedStudents ?? 0} of {data?.metrics.eligibleStudents ?? 0} eligible
            students placed
          </p>
        </div>
      )}
      <Link to="/placements/analytics" className="text-[13px] font-medium text-terracotta-600 hover:underline">
        View Placement Analytics
      </Link>
    </Card>
  );
}

export function PlacementRecruitersWidget() {
  const { data, loading, error } = usePlacementOverviewWidget();
  const topCompanies = (data?.companyReports ?? [])
    .slice()
    .sort((a, b) => b.offersCount - a.offersCount)
    .slice(0, 6);

  return (
    <Card padding="lg">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h2 className="text-[16px] font-semibold text-text">Top Recruiters</h2>
        <span className="text-[12px] text-text-2 num">
          {data?.metrics.registeredCompanies ?? 0} active organizations
        </span>
      </div>
      {loading ? (
        <Skeleton className="h-24 w-full" />
      ) : error ? (
        <p className="text-[13px] text-danger">{error}</p>
      ) : topCompanies.length === 0 ? (
        <p className="text-[13px] text-text-2">No partner companies registered yet.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {topCompanies.map((rec) => (
            <div
              key={rec.companyId}
              className="flex items-center justify-between px-4 py-3 rounded-(--radius-control) bg-surface-2 border border-border"
            >
              <span className="text-[14px] font-medium text-text truncate">{rec.companyName}</span>
              <span className="text-[13px] text-text-2 num shrink-0">{rec.offersCount} offers</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export function PlacementTrendsWidget() {
  const { data, loading, error } = usePlacementOverviewWidget();
  const deptReports = data?.departmentReports ?? [];

  return (
    <Card padding="lg">
      <div className="mb-4">
        <h2 className="text-[16px] font-semibold text-text">Department Placement Outcomes</h2>
        <p className="text-[13px] text-text-2">
          Placement percentage across institutional departments
        </p>
      </div>
      {loading ? (
        <Skeleton className="h-44 w-full" />
      ) : error ? (
        <p className="text-[13px] text-danger">{error}</p>
      ) : deptReports.length === 0 ? (
        <p className="text-[13px] text-text-2">No department placement data recorded yet.</p>
      ) : (
        <BarChart
          items={deptReports.map((d, idx) => ({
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
  );
}
