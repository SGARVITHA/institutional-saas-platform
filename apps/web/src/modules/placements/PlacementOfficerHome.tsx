import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Calendar,
  Megaphone,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { ActivityRow } from '../../shared/components/ActivityRow';
import { Badge } from '../../shared/components/Badge';
import { BarChart } from '../../shared/components/BarChart';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { DonutChart } from '../../shared/components/DonutChart';
import { EmptyState } from '../../shared/components/EmptyState';
import { EventCard } from '../../shared/components/EventCard';
import { FormField } from '../../shared/components/FormField';
import { LineAreaChart } from '../../shared/components/LineAreaChart';
import { MetricCard } from '../../shared/components/MetricCard';
import { Modal } from '../../shared/components/Modal';
import { PageHeader } from '../../shared/components/PageHeader';
import { Skeleton } from '../../shared/components/Skeleton';
import { TextInput } from '../../shared/components/TextInput';
import { Toast } from '../../shared/components/Toast';
import type { MetricItem } from '../../shared/types';
import { PlacementAdapterNotice } from './PlacementAdapterNotice';
import { usePlacementBasePath } from './PlacementPathContext';
import {
  createAnnouncement,
  deleteAnnouncement,
  getPlacementDashboard,
  type OfficerDashboardResponse,
} from './placementsApi';
import { formatShortDate } from './placementStatus';

export function PlacementOfficerHome() {
  const basePath = usePlacementBasePath();
  const [data, setData] = useState<OfficerDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; tone: 'success' | 'danger' } | null>(null);

  const [announceOpen, setAnnounceOpen] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [savingAnn, setSavingAnn] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getPlacementDashboard();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load placements dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleCreateAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    setSavingAnn(true);
    try {
      await createAnnouncement({ title: annTitle.trim(), body: annBody.trim() });
      setAnnTitle('');
      setAnnBody('');
      setAnnounceOpen(false);
      setToast({ title: 'Placement announcement published.', tone: 'success' });
      await loadDashboard();
    } catch (err) {
      setToast({
        title: err instanceof Error ? err.message : 'Failed to publish announcement.',
        tone: 'danger',
      });
    } finally {
      setSavingAnn(false);
    }
  }

  async function handleDeleteAnnouncement(id: string) {
    try {
      await deleteAnnouncement(id);
      setToast({ title: 'Announcement removed.', tone: 'success' });
      await loadDashboard();
    } catch (err) {
      setToast({
        title: err instanceof Error ? err.message : 'Failed to delete announcement.',
        tone: 'danger',
      });
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-16 w-80" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Skeleton className="h-72 lg:col-span-6" />
          <Skeleton className="h-72 lg:col-span-6" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Placements Dashboard"
          subtitle="Campus recruitment drives, student placement progress, and institutional outcomes."
        />
        <Toast
          tone="danger"
          title="Unable to load placement metrics"
          description={error ?? 'Unexpected error occurred.'}
        />
        <Button onClick={() => void loadDashboard()} leftIcon={<RefreshCw className="h-4 w-4" />}>
          Retry
        </Button>
      </div>
    );
  }

  const m = data.metrics;
  const placementRateDisplay =
    m.placementPercentage !== null ? `${m.placementPercentage.toFixed(1)}%` : 'N/A';

  const metricCards: MetricItem[] = [
    {
      id: 'companies',
      label: 'Registered Companies',
      value: String(m.totalCompanies),
      delta: `${m.activeCompanies} active`,
      tint: 'terracotta',
      icon: 'placements',
      sparkline: [Math.max(1, m.activeCompanies - 2), m.activeCompanies, m.totalCompanies],
    },
    {
      id: 'drives',
      label: 'Placement Drives',
      value: String(m.totalDrives),
      delta: `${m.upcomingDrives} upcoming`,
      tint: 'olive',
      icon: 'attendance',
      sparkline: [m.publishedDrives, m.upcomingDrives, m.totalDrives],
    },
    {
      id: 'applications',
      label: 'Active Applications',
      value: String(m.activeApplications),
      delta: `${m.totalApplications} total`,
      tint: 'gold',
      icon: 'students',
      sparkline: [m.activeApplications, m.totalApplications],
    },
    {
      id: 'placed',
      label: 'Students Placed',
      value: String(m.studentsPlaced),
      delta: `${m.studentsNotPlaced} unplaced`,
      tint: 'rose',
      icon: 'faculty',
      sparkline: [m.studentsNotPlaced, m.studentsPlaced],
    },
    {
      id: 'rate',
      label: 'Placement Rate',
      value: placementRateDisplay,
      delta: m.totalStudents > 0 ? `${m.totalStudents} students` : 'No roster',
      tint: 'olive',
      icon: 'placements',
      sparkline: [0, m.placementPercentage ?? 0],
    },
  ];

  const statusSegments = [
    { label: 'Applied', value: data.statusDistribution.applied, color: 'var(--color-sage)' },
    { label: 'Shortlisted', value: data.statusDistribution.shortlisted, color: 'var(--color-gold)' },
    { label: 'Assessment', value: data.statusDistribution.assessment, color: 'var(--color-rose)' },
    { label: 'Interview', value: data.statusDistribution.interview, color: 'var(--color-terracotta-500)' },
    { label: 'Selected', value: data.statusDistribution.selected, color: 'var(--color-olive)' },
    { label: 'Rejected', value: data.statusDistribution.rejected, color: 'var(--color-danger)' },
  ].filter((s) => s.value > 0);

  const deptBars = data.departmentStats.map((d, idx) => ({
    label: d.department,
    value: d.placementRate,
    tone: (idx % 2 === 0 ? 'olive' : 'terracotta-500') as 'olive' | 'terracotta-500',
  }));

  const trendLabels =
    data.monthlyTrends.length > 0 ? data.monthlyTrends.map((t) => t.label) : ['Current'];
  const trendApps =
    data.monthlyTrends.length > 0 ? data.monthlyTrends.map((t) => t.applications) : [0];
  const trendSelected =
    data.monthlyTrends.length > 0 ? data.monthlyTrends.map((t) => t.selected) : [0];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="CAMPUS PLACEMENT CELL"
        title="Placements Dashboard"
        subtitle="Graduating batch placement progress, recruiting organizations, and drive outcomes."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`${basePath}/companies`}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-(--radius-control) border border-border bg-surface text-[13px] font-medium text-text hover:bg-surface-2"
            >
              <Building2 className="h-4 w-4 text-text-2" aria-hidden="true" />
              Companies
            </Link>
            <Link
              to={`${basePath}/drives`}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-(--radius-control) bg-terracotta-600 text-nav-text text-[13px] font-medium hover:opacity-90"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Manage Drives
            </Link>
          </div>
        }
      />

      {toast && (
        <Toast title={toast.title} tone={toast.tone} onDismiss={() => setToast(null)} />
      )}

      <PlacementAdapterNotice source={data.academicDataSource} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {metricCards.map((metric) => (
          <MetricCard key={metric.id} metric={metric} />
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="lg" className="lg:col-span-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-[16px] font-semibold text-text">Application Status Distribution</h2>
              <p className="text-[13px] text-text-2">Current funnel across all campus drives</p>
            </div>
            <Link
              to={`${basePath}/applications`}
              className="text-[12px] font-medium text-terracotta-600 hover:underline inline-flex items-center gap-1"
            >
              Review
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {statusSegments.length === 0 ? (
            <EmptyState
              title="No applications yet"
              description="Student applications will appear here as drives open."
            />
          ) : (
            <DonutChart
              segments={statusSegments}
              centerValue={String(m.totalApplications)}
              centerLabel="Applications"
            />
          )}
        </Card>

        <Card padding="lg" className="lg:col-span-7">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-[16px] font-semibold text-text">
                Department-wise Placement Rate
              </h2>
              <p className="text-[13px] text-text-2">
                Percentage of students placed across academic departments
              </p>
            </div>
            <Link
              to={`${basePath}/analytics`}
              className="text-[12px] font-medium text-terracotta-600 hover:underline inline-flex items-center gap-1"
            >
              Full Reports
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {deptBars.length === 0 ? (
            <EmptyState
              title="No student roster available"
              description="Add students via People & Memberships to calculate department statistics."
            />
          ) : (
            <BarChart
              items={deptBars}
              max={100}
              yLabels={['0%', '25%', '50%', '75%', '100%']}
              unitSuffix="%"
            />
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="lg" className="lg:col-span-7">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-[16px] font-semibold text-text">Application & Selection Trends</h2>
              <p className="text-[13px] text-text-2">
                Monthly applications received vs. offers extended
              </p>
            </div>
          </div>

          <LineAreaChart
            labels={trendLabels}
            series={[
              { name: 'Applications', data: trendApps, color: 'var(--color-terracotta-500)' },
              { name: 'Selected', data: trendSelected, color: 'var(--color-olive)' },
            ]}
            yLabels={['0', '5', '10', '20']}
            min={0}
          />
        </Card>

        <Card padding="lg" className="lg:col-span-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-[16px] font-semibold text-text">Participating Recruiters</h2>
            <span className="text-[12px] text-text-2 num">{m.totalCompanies} registered</span>
          </div>

          {data.topCompanies.length === 0 ? (
            <EmptyState
              title="No companies registered"
              description="Register your first recruiting company to launch placement drives."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {data.topCompanies.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-(--radius-control) bg-surface-2 border border-border"
                >
                  <span className="text-[13px] font-medium text-text truncate pr-2">{c.name}</span>
                  <span className="text-[12px] text-text-2 num shrink-0">
                    {c.offers} offers
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="lg" className="lg:col-span-4">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-[16px] font-semibold text-text">Upcoming Placement Events</h2>
            <Calendar className="h-4 w-4 text-text-2" aria-hidden="true" />
          </div>

          {data.upcomingEvents.length === 0 ? (
            <EmptyState
              title="No upcoming events"
              description="Publish a placement drive to schedule campus recruitment dates."
            />
          ) : (
            <div className="divide-y divide-divider">
              {data.upcomingEvents.map((ev) => (
                <EventCard
                  key={ev.id}
                  event={{
                    id: ev.id,
                    day: ev.day,
                    month: ev.month,
                    title: ev.title,
                    time: ev.time,
                    location: ev.location,
                  }}
                />
              ))}
            </div>
          )}
        </Card>

        <Card padding="lg" className="lg:col-span-4">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-[16px] font-semibold text-text">Recent Placement Activities</h2>
          </div>

          {data.recentActivities.length === 0 ? (
            <EmptyState
              title="No recent activity"
              description="Recent student applications and status updates will appear here."
            />
          ) : (
            <div className="divide-y divide-divider">
              {data.recentActivities.map((act) => (
                <ActivityRow
                  key={act.id}
                  item={{
                    id: act.id,
                    title: act.title,
                    meta: act.meta,
                    icon: 'placement',
                  }}
                />
              ))}
            </div>
          )}
        </Card>

        <Card padding="lg" className="lg:col-span-4">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-terracotta-600" aria-hidden="true" />
              <h2 className="text-[16px] font-semibold text-text">Announcements</h2>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setAnnounceOpen(true)}>
              New Notice
            </Button>
          </div>

          {data.announcements.length === 0 ? (
            <EmptyState
              title="No announcements"
              description="Share pre-placement briefing schedules or instructions with students."
            />
          ) : (
            <div className="divide-y divide-divider">
              {data.announcements.map((ann) => (
                <div key={ann.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[14px] font-medium text-text">{ann.title}</p>
                    <button
                      type="button"
                      onClick={() => void handleDeleteAnnouncement(ann.id)}
                      aria-label={`Delete announcement ${ann.title}`}
                      className="p-1 text-text-2 hover:text-danger cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="text-[12px] text-text-2 line-clamp-2">{ann.body}</p>
                  <div className="flex items-center gap-2 pt-0.5">
                    <Badge variant="neutral">{formatShortDate(ann.publishedAt)}</Badge>
                    {ann.driveTitle && <span className="text-[11px] text-text-2">{ann.driveTitle}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={announceOpen}
        onClose={() => setAnnounceOpen(false)}
        title="Publish Placement Announcement"
        description="Visible to students, faculty, and department heads across your institution."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAnnounceOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="announcement-form" loading={savingAnn}>
              Publish Notice
            </Button>
          </>
        }
      >
        <form id="announcement-form" onSubmit={handleCreateAnnouncement} className="space-y-4">
          <FormField id="ann-title" label="Announcement Title" required>
            <TextInput
              id="ann-title"
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="e.g., Meridian Pre-Placement Talk Schedule"
              required
            />
          </FormField>
          <FormField id="ann-body" label="Message" required>
            <textarea
              id="ann-body"
              rows={4}
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              placeholder="Enter venue, timing, and student instructions..."
              required
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text placeholder:text-text-2 focus:border-terracotta-600"
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
