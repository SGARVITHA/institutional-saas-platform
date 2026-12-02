import { useState } from 'react';
import { ActivityRow } from '../../shared/components/ActivityRow';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { DataTable, type DataTableColumn } from '../../shared/components/DataTable';
import { EventCard } from '../../shared/components/EventCard';
import { LineAreaChart } from '../../shared/components/LineAreaChart';
import { MetricCard } from '../../shared/components/MetricCard';
import { PageHeader } from '../../shared/components/PageHeader';
import {
  CURRENT_DATE_LABEL,
  HOD_ACTIVITIES,
  HOD_ATTENDANCE_SERIES,
  HOD_EVENTS,
  HOD_FACULTY_ROSTER,
  HOD_LEAVE_APPROVALS,
  HOD_METRICS,
  ROLE_META,
} from '../../shared/fakeData';
import type { FacultyRosterItem } from '../../shared/types';

const ROSTER_COLUMNS: DataTableColumn<FacultyRosterItem>[] = [
  {
    key: 'name',
    header: 'Faculty Member',
    render: (row) => (
      <div>
        <div className="font-medium text-text">{row.name}</div>
        <div className="text-[12px] text-text-2">{row.designation}</div>
      </div>
    ),
  },
  {
    key: 'courses',
    header: 'Courses',
    render: (row) => <span className="text-text-2 num">{row.courses}</span>,
  },
  {
    key: 'weeklyLoad',
    header: 'Weekly Load',
    render: (row) => <span className="num">{row.weeklyLoad}</span>,
  },
  {
    key: 'status',
    header: 'Status',
    render: (row) => (
      <Badge variant={row.status === 'Balanced' ? 'success' : 'warning'}>{row.status}</Badge>
    ),
  },
];

export function HodDashboard() {
  const meta = ROLE_META.hod;
  const [approvals, setApprovals] = useState(HOD_LEAVE_APPROVALS);

  const handleDecision = (id: string) => {
    setApprovals((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${CURRENT_DATE_LABEL} · CSE Department`}
        title={meta.greetingTitle}
        subtitle={meta.greetingSubtitle}
      />

      <section aria-label="Department metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {HOD_METRICS.map((metric) => (
          <MetricCard key={metric.id} metric={metric} />
        ))}
      </section>

      <Card padding="lg">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="text-[16px] font-semibold text-text">Department Attendance Trend</h2>
            <p className="text-[13px] text-text-2">
              Monthly CSE attendance percentage compared against previous semester
            </p>
          </div>
          <div className="flex items-center gap-4 text-[12px] text-text-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-olive" aria-hidden="true" />
              This Semester
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-terracotta-500" aria-hidden="true" />
              Last Semester
            </span>
          </div>
        </div>

        <LineAreaChart
          labels={HOD_ATTENDANCE_SERIES.labels}
          yLabels={['70%', '80%', '90%', '100%']}
          min={70}
          max={100}
          highlightLabel="94.8%"
          series={[
            {
              name: 'This Semester',
              data: HOD_ATTENDANCE_SERIES.thisSemester,
              color: 'var(--color-olive)',
            },
            {
              name: 'Last Semester',
              data: HOD_ATTENDANCE_SERIES.lastSemester,
              color: 'var(--color-terracotta-500)',
            },
          ]}
        />
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="lg" className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-[16px] font-semibold text-text">Faculty Overview</h2>
              <p className="text-[13px] text-text-2">
                Weekly teaching workload and course assignments
              </p>
            </div>
            <a
              href="#roster"
              onClick={(e) => e.preventDefault()}
              className="text-[13px] font-medium text-terracotta-600 hover:underline shrink-0"
            >
              Full Roster
            </a>
          </div>
          <DataTable
            columns={ROSTER_COLUMNS}
            rows={HOD_FACULTY_ROSTER}
            getRowKey={(row) => row.id}
          />
        </Card>

        <Card padding="lg" className="lg:col-span-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <h2 className="text-[16px] font-semibold text-text">
                Pending Faculty Leave Approvals
              </h2>
              <Badge variant="terracotta">{approvals.length}</Badge>
            </div>
          </div>

          {approvals.length === 0 ? (
            <p className="text-[14px] text-text-2 py-6 text-center">
              All pending faculty leave requests have been reviewed.
            </p>
          ) : (
            <div className="divide-y divide-divider">
              {approvals.map((item) => (
                <div key={item.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2.5">
                  <div>
                    <p className="text-[14px] font-medium text-text">{item.applicant}</p>
                    <p className="text-[12px] text-text-2 num">
                      {item.reason} · {item.dates}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleDecision(item.id)}
                    >
                      Decline
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleDecision(item.id)}
                    >
                      Approve
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="lg">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[16px] font-semibold text-text">Upcoming Department Events</h2>
            <a
              href="#events"
              onClick={(e) => e.preventDefault()}
              className="text-[13px] font-medium text-terracotta-600 hover:underline"
            >
              View All
            </a>
          </div>
          <div className="divide-y divide-divider">
            {HOD_EVENTS.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        </Card>

        <Card padding="lg">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[16px] font-semibold text-text">Recent Department Activity</h2>
            <a
              href="#activity"
              onClick={(e) => e.preventDefault()}
              className="text-[13px] font-medium text-terracotta-600 hover:underline"
            >
              View All
            </a>
          </div>
          <div className="divide-y divide-divider">
            {HOD_ACTIVITIES.map((item) => (
              <ActivityRow key={item.id} item={item} />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
