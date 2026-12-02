import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { EventCard } from '../../shared/components/EventCard';
import { PageHeader } from '../../shared/components/PageHeader';
import {
  FACULTY_CLASSES,
  FACULTY_EVENTS,
  FACULTY_LEAVE_APPROVALS,
  ROLE_META,
} from '../../shared/fakeData';

export function FacultyDashboard() {
  const meta = ROLE_META.faculty;
  const [approvals, setApprovals] = useState(FACULTY_LEAVE_APPROVALS);
  const [markedClasses, setMarkedClasses] = useState<string[]>([]);

  const handleDecision = (id: string) => {
    setApprovals((prev) => prev.filter((item) => item.id !== id));
  };

  const handleMarkAttendance = (id: string) => {
    setMarkedClasses((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  return (
    <div className="space-y-6">
      <PageHeader title={meta.greetingTitle} subtitle={meta.greetingSubtitle} />

      <section aria-labelledby="todays-classes-heading" className="space-y-3">
        <h2 id="todays-classes-heading" className="text-[16px] font-semibold text-text">
          Today&apos;s Classes
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {FACULTY_CLASSES.map((cls) => {
            const isMarked = markedClasses.includes(cls.id);
            return (
              <Card key={cls.id} padding="md" className="flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[12px] text-text-2 num">{cls.time}</span>
                    <Badge variant="neutral">{cls.room}</Badge>
                  </div>
                  <h3 className="text-[15px] font-semibold text-text">
                    {cls.code} · {cls.title}
                  </h3>
                  <p className="text-[13px] text-text-2 mt-0.5 num">{cls.meta}</p>
                </div>

                <Button
                  variant={isMarked ? 'secondary' : 'primary'}
                  className="w-full"
                  leftIcon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => handleMarkAttendance(cls.id)}
                >
                  {isMarked ? 'Attendance Marked' : 'Mark Attendance'}
                </Button>
              </Card>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="lg" className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <h2 className="text-[16px] font-semibold text-text">Pending Leave Approvals</h2>
              <Badge variant="terracotta">{approvals.length}</Badge>
            </div>
            <a
              href="#queue"
              onClick={(e) => e.preventDefault()}
              className="text-[13px] font-medium text-terracotta-600 hover:underline"
            >
              View Queue
            </a>
          </div>

          {approvals.length === 0 ? (
            <p className="text-[14px] text-text-2 py-6 text-center">
              No pending student leave requests.
            </p>
          ) : (
            <div className="divide-y divide-divider">
              {approvals.map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div>
                    <p className="text-[14px] font-medium text-text">{item.applicant}</p>
                    <p className="text-[12px] text-text-2 num">
                      {item.reason} · {item.dates}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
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

        <Card padding="lg" className="lg:col-span-5">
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
            {FACULTY_EVENTS.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
