import { AlertTriangle } from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { EventCard } from '../../shared/components/EventCard';
import { PageHeader } from '../../shared/components/PageHeader';
import {
  ROLE_META,
  STUDENT_CLUB_NOTICES,
  STUDENT_COURSES,
  STUDENT_EVENTS,
  STUDENT_PLACEMENT_DRIVES,
} from '../../shared/fakeData';

export function StudentDashboard() {
  const meta = ROLE_META.student;

  return (
    <div className="space-y-6">
      <PageHeader title={meta.greetingTitle} subtitle={meta.greetingSubtitle} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="lg" className="lg:col-span-5 space-y-4">
          <div className="space-y-2">
            <Badge
              variant="warning"
              icon={<AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Shortage Warning
            </Badge>
            <div>
              <h2 className="text-[16px] font-semibold text-text">Semester Attendance</h2>
              <p className="text-[12px] text-text-2 num">Minimum 75.0% required for exams</p>
            </div>
          </div>

          <div>
            <div className="flex items-baseline gap-2.5">
              <span className="text-[28px] leading-8.5 font-semibold text-danger num">
                72.4%
              </span>
              <span className="text-[13px] text-text-2 num">118 / 163 classes attended</span>
            </div>

            <div
              className="mt-2.5 h-2 w-full rounded-full bg-surface-2 overflow-hidden"
              role="progressbar"
              aria-valuenow={72.4}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Semester attendance percentage"
            >
              <div className="h-full bg-terracotta-600 rounded-full" style={{ width: '72.4%' }} />
            </div>

            <p className="text-[12px] text-text-2 mt-2 num">
              Attend the next 15 consecutive lectures to reach 75.0%.
            </p>
          </div>

          <div className="pt-3 border-t border-divider space-y-2">
            {STUDENT_COURSES.map((course) => (
              <div
                key={course.code}
                className="flex items-center justify-between text-[13px] py-0.5"
              >
                <span className="text-text">
                  {course.code} · {course.name}
                </span>
                <span
                  className={
                    course.isShortage ? 'font-semibold text-danger num' : 'text-text-2 num'
                  }
                >
                  {course.attendance}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card padding="lg" className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-[16px] font-semibold text-text">Open Placement Drives</h2>
              <p className="text-[13px] text-text-2">
                Active campus recruitment drives eligible for Semester V
              </p>
            </div>
            <a
              href="#placements"
              onClick={(e) => e.preventDefault()}
              className="text-[13px] font-medium text-terracotta-600 hover:underline shrink-0"
            >
              View All
            </a>
          </div>

          <div className="divide-y divide-divider">
            {STUDENT_PLACEMENT_DRIVES.map((drive) => (
              <div
                key={drive.id}
                className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div>
                  <p className="text-[14px] font-semibold text-text">{drive.company}</p>
                  <p className="text-[12px] text-text-2 num">
                    {drive.role} · Deadline: {drive.deadline}
                  </p>
                </div>
                <Button
                  variant={drive.isPrimary ? 'primary' : 'secondary'}
                  size="sm"
                  className="shrink-0 self-start sm:self-center"
                >
                  {drive.actionLabel}
                </Button>
              </div>
            ))}
          </div>
        </Card>
      </div>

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
            {STUDENT_EVENTS.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        </Card>

        <Card padding="lg">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[16px] font-semibold text-text">Club Notices</h2>
            <a
              href="#clubs"
              onClick={(e) => e.preventDefault()}
              className="text-[13px] font-medium text-terracotta-600 hover:underline"
            >
              All Clubs
            </a>
          </div>
          <div className="divide-y divide-divider">
            {STUDENT_CLUB_NOTICES.map((notice) => (
              <div key={notice.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[14px] font-medium text-text">{notice.club}</p>
                  <span className="text-[12px] text-text-2 num shrink-0">{notice.date}</span>
                </div>
                <p className="text-[13px] text-text-2 mt-1">{notice.summary}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
