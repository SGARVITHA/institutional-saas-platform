import { useEffect, useState } from 'react';
import { Badge } from '../../../shared/components/Badge';
import { BarChart } from '../../../shared/components/BarChart';
import { Card } from '../../../shared/components/Card';
import { Skeleton } from '../../../shared/components/Skeleton';
import { getPlacementDashboard, type OfficerDashboardResponse } from '../../placements/placementsApi';

function useLivePlacementSummary() {
  const [data, setData] = useState<OfficerDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    getPlacementDashboard()
      .then((res) => {
        if (mounted) setData(res);
      })
      .catch(() => {
        // Widget boundary / fallback renders empty state cleanly
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return { data, loading };
}

export function PlacementRateWidget() {
  const { data, loading } = useLivePlacementSummary();

  if (loading) {
    return (
      <Card variant="tinted" padding="lg">
        <Skeleton className="h-32 w-full" />
      </Card>
    );
  }

  const rate =
    data?.metrics.placementPercentage !== null && data?.metrics.placementPercentage !== undefined
      ? `${data.metrics.placementPercentage.toFixed(1)}%`
      : '0.0%';

  return (
    <Card variant="tinted" padding="lg" className="flex flex-col justify-between gap-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-text">Placement Rate</h2>
        <Badge variant="success">Live</Badge>
      </div>
      <div>
        <div className="text-[32px] leading-9.5 font-semibold text-text num">{rate}</div>
        <p className="text-[13px] text-text-2 mt-1 num">
          {data?.metrics.studentsPlaced ?? 0} of {data?.metrics.totalStudents ?? 0} students placed
        </p>
      </div>
      <svg viewBox="0 0 220 36" className="w-full h-9" aria-hidden="true">
        <line
          x1="6"
          y1="30"
          x2="210"
          y2="8"
          stroke="var(--color-olive)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="210" cy="8" r="4" fill="var(--color-ink-900)" />
      </svg>
    </Card>
  );
}

export function PlacementRecruitersWidget() {
  const { data, loading } = useLivePlacementSummary();

  if (loading) {
    return (
      <Card padding="lg">
        <Skeleton className="h-36 w-full" />
      </Card>
    );
  }

  const companies = data?.topCompanies ?? [];

  return (
    <Card padding="lg">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h2 className="text-[16px] font-semibold text-text">Participating Recruiters</h2>
        <span className="text-[12px] text-text-2 num">
          {data?.metrics.totalCompanies ?? 0} registered organizations
        </span>
      </div>
      {companies.length === 0 ? (
        <p className="text-[13px] text-text-2">No companies registered yet.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {companies.map((rec) => (
            <div
              key={rec.id}
              className="flex items-center justify-between px-4 py-3 rounded-(--radius-control) bg-surface-2 border border-border"
            >
              <span className="text-[14px] font-medium text-text">{rec.name}</span>
              <span className="text-[13px] text-text-2 num">{rec.offers} offers</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export function PlacementTrendsWidget() {
  const { data, loading } = useLivePlacementSummary();

  if (loading) {
    return (
      <Card padding="lg">
        <Skeleton className="h-44 w-full" />
      </Card>
    );
  }

  const items = (data?.departmentStats ?? []).map((d, idx) => ({
    label: d.department,
    value: d.placementRate,
    tone: (idx % 2 === 0 ? 'olive' : 'terracotta-500') as 'olive' | 'terracotta-500',
  }));

  return (
    <Card padding="lg">
      <div className="mb-4">
        <h2 className="text-[16px] font-semibold text-text">Department Placement Rates</h2>
        <p className="text-[13px] text-text-2">
          Live placement percentage across academic departments
        </p>
      </div>
      {items.length === 0 ? (
        <p className="text-[13px] text-text-2">No department placement records yet.</p>
      ) : (
        <BarChart
          items={items}
          max={100}
          yLabels={['0%', '25%', '50%', '75%', '100%']}
          unitSuffix="%"
        />
      )}
    </Card>
  );
}
