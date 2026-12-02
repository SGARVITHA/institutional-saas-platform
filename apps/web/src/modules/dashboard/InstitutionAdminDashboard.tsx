import { ActivityRow } from '../../shared/components/ActivityRow';
import { Card } from '../../shared/components/Card';
import { EventCard } from '../../shared/components/EventCard';
import { LineAreaChart } from '../../shared/components/LineAreaChart';
import { MetricCard } from '../../shared/components/MetricCard';
import { PageHeader } from '../../shared/components/PageHeader';
import {
  ADMIN_ACTIVITIES,
  ADMIN_EVENTS,
  ADMIN_METRICS,
  ADMIN_PERFORMANCE_SERIES,
  CURRENT_DATE_LABEL,
  ROLE_META,
} from '../../shared/fakeData';

export function InstitutionAdminDashboard() {
  const meta = ROLE_META.institution_admin;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={CURRENT_DATE_LABEL}
        title={meta.greetingTitle}
        subtitle={meta.greetingSubtitle}
      />

      <section aria-label="Key institutional metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {ADMIN_METRICS.map((metric) => (
          <MetricCard key={metric.id} metric={metric} />
        ))}
      </section>

      <Card padding="lg">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="text-[16px] font-semibold text-text">Institution Performance</h2>
            <p className="text-[13px] text-text-2">
              Monthly academic engagement and attendance index across semesters
            </p>
          </div>
          <div className="flex items-center gap-4 text-[12px] text-text-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-olive" aria-hidden="true" />
              Students
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-terracotta-500" aria-hidden="true" />
              Faculty
            </span>
          </div>
        </div>

        <LineAreaChart
          labels={ADMIN_PERFORMANCE_SERIES.labels}
          yLabels={['0k', '5k', '10k', '15k']}
          min={0}
          max={15000}
          highlightLabel="12.8k"
          series={[
            {
              name: 'Students',
              data: ADMIN_PERFORMANCE_SERIES.students,
              color: 'var(--color-olive)',
            },
            {
              name: 'Faculty',
              data: ADMIN_PERFORMANCE_SERIES.faculty,
              color: 'var(--color-terracotta-500)',
            },
          ]}
        />
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="lg">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[16px] font-semibold text-text">Upcoming Events</h2>
            <a
              href="#events"
              onClick={(e) => e.preventDefault()}
              className="text-[13px] font-medium text-terracotta-600 hover:underline"
            >
              View All
            </a>
          </div>
          <div className="divide-y divide-divider">
            {ADMIN_EVENTS.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        </Card>

        <Card padding="lg">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[16px] font-semibold text-text">Recent Activity</h2>
            <a
              href="#activity"
              onClick={(e) => e.preventDefault()}
              className="text-[13px] font-medium text-terracotta-600 hover:underline"
            >
              View All
            </a>
          </div>
          <div className="divide-y divide-divider">
            {ADMIN_ACTIVITIES.map((item) => (
              <ActivityRow key={item.id} item={item} />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
