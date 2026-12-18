import { AlertTriangle, ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  placementsApi,
  type ApplicationRecord,
  type DriveRecord,
} from '../../../modules/placements/placementsApi';
import { formatDate, formatLpa, labelize } from '../../../modules/placements/placementHelpers';
import { Badge } from '../../../shared/components/Badge';
import { Card } from '../../../shared/components/Card';
import { EventCard } from '../../../shared/components/EventCard';
import { Skeleton } from '../../../shared/components/Skeleton';
import {
  STUDENT_CLUB_NOTICES,
  STUDENT_COURSES,
  STUDENT_EVENTS,
} from '../../../shared/fakeData';

export function StudentAttendanceWidget() {
  return (
    <Card padding="lg" className="space-y-4">
      <div className="space-y-2">
        <Badge variant="warning" icon={<AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}>
          Shortage Warning
        </Badge>
        <div>
          <h2 className="text-[16px] font-semibold text-text">Semester Attendance</h2>
          <p className="text-[12px] text-text-2 num">Minimum 75.0% required for exams</p>
        </div>
      </div>

      <div>
        <div className="flex items-baseline gap-2.5">
          <span className="text-[28px] leading-8.5 font-semibold text-danger num">72.4%</span>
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
          <div key={course.code} className="flex items-center justify-between text-[13px] py-0.5">
            <span className="text-text">
              {course.code} · {course.name}
            </span>
            <span className={course.isShortage ? 'font-semibold text-danger num' : 'text-text-2 num'}>
              {course.attendance}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function StudentPlacementsWidget() {
  const [drives, setDrives] = useState<DriveRecord[]>([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([placementsApi.listDrives(), placementsApi.listApplications()])
      .then(([drivesList, appsList]) => {
        if (!mounted) return;
        setDrives(drivesList.filter((d) => d.status === 'open').slice(0, 4));
        setApplications(appsList);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'Unable to load placement drives.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const appByDrive = new Map(
    applications
      .filter((a) => a.stage !== 'withdrawn')
      .map((a) => [a.driveId, a])
  );

  return (
    <Card padding="lg">
      <div className="flex items-start justify-between gap-2 mb-4">
        <div>
          <h2 className="text-[16px] font-semibold text-text">Open Placement Drives</h2>
          <p className="text-[13px] text-text-2">
            Active campus recruitment opportunities and eligibility status
          </p>
        </div>
        <Link
          to="/student/placements"
          className="text-[12px] font-medium text-terracotta-600 hover:underline inline-flex items-center gap-1 shrink-0"
        >
          View All
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : error ? (
        <p className="text-[13px] text-danger">{error}</p>
      ) : drives.length === 0 ? (
        <p className="text-[13px] text-text-2">
          No open placement drives published for your institution right now.
        </p>
      ) : (
        <div className="divide-y divide-divider">
          {drives.map((drive) => {
            const myApp = appByDrive.get(drive.id);
            const eligible = drive.eligibilityEvaluation?.eligible ?? false;
            return (
              <div
                key={drive.id}
                className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-text truncate">
                    {drive.companyName ?? drive.title}
                  </p>
                  <p className="text-[12px] text-text-2 num truncate">
                    {drive.roleTitle} · {formatLpa(drive.ctcLpa)} · Deadline:{' '}
                    {formatDate(drive.applicationDeadline)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {myApp ? (
                    <Badge variant="terracotta">{labelize(myApp.stage)}</Badge>
                  ) : (
                    <Badge variant={eligible ? 'success' : 'neutral'}>
                      {eligible ? 'Eligible' : 'Ineligible'}
                    </Badge>
                  )}
                  <Link
                    to="/student/placements"
                    className="inline-flex items-center h-8 px-3 rounded-(--radius-control) bg-terracotta-600 text-nav-text text-[12px] font-medium hover:opacity-90"
                  >
                    Open
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export function StudentEventsWidget() {
  return (
    <Card padding="lg">
      <div className="mb-4">
        <h2 className="text-[16px] font-semibold text-text">Upcoming Events</h2>
      </div>
      <div className="divide-y divide-divider">
        {STUDENT_EVENTS.map((event) => (
          <EventCard key={event.id} event={event} />
        ))}
      </div>
    </Card>
  );
}

export function StudentClubNoticesWidget() {
  return (
    <Card padding="lg">
      <div className="mb-4">
        <h2 className="text-[16px] font-semibold text-text">Club Notices</h2>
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
  );
}
