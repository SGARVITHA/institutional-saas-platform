import { lazy } from 'react';
import { registerWidget } from '../../../shared/widgets/registry';

let registered = false;

export function registerDashboardWidgets(): void {
  if (registered) return;
  registered = true;

  // Institution Admin
  registerWidget({
    id: 'admin.metrics',
    title: 'Institutional Metrics',
    roles: ['institution_admin'],
    slot: 'home',
    order: 10,
    size: 'wide',
    component: lazy(() =>
      import('./AdminWidgets').then((m) => ({ default: m.AdminMetricsWidget }))
    ),
  });
  registerWidget({
    id: 'admin.performance',
    title: 'Institution Performance',
    roles: ['institution_admin'],
    slot: 'home',
    order: 20,
    size: 'wide',
    component: lazy(() =>
      import('./AdminWidgets').then((m) => ({ default: m.AdminPerformanceWidget }))
    ),
  });
  registerWidget({
    id: 'admin.events',
    title: 'Upcoming Events',
    roles: ['institution_admin'],
    slot: 'home',
    order: 30,
    size: 'compact',
    component: lazy(() =>
      import('./AdminWidgets').then((m) => ({ default: m.AdminEventsWidget }))
    ),
  });
  registerWidget({
    id: 'admin.activity',
    title: 'Recent Activity',
    roles: ['institution_admin'],
    slot: 'home',
    order: 40,
    size: 'compact',
    component: lazy(() =>
      import('./AdminWidgets').then((m) => ({ default: m.AdminActivityWidget }))
    ),
  });

  // HOD
  registerWidget({
    id: 'hod.metrics',
    title: 'Department Metrics',
    roles: ['hod'],
    slot: 'home',
    order: 10,
    size: 'wide',
    component: lazy(() => import('./HodWidgets').then((m) => ({ default: m.HodMetricsWidget }))),
  });
  registerWidget({
    id: 'hod.attendance',
    title: 'Department Attendance Trend',
    roles: ['hod'],
    slot: 'home',
    order: 20,
    size: 'wide',
    component: lazy(() =>
      import('./HodWidgets').then((m) => ({ default: m.HodAttendanceWidget }))
    ),
  });
  registerWidget({
    id: 'hod.roster',
    title: 'Faculty Overview',
    roles: ['hod'],
    slot: 'home',
    order: 30,
    size: 'compact',
    component: lazy(() =>
      import('./HodWidgets').then((m) => ({ default: m.HodFacultyRosterWidget }))
    ),
  });
  registerWidget({
    id: 'hod.approvals',
    title: 'Pending Faculty Leave Approvals',
    roles: ['hod'],
    slot: 'home',
    order: 40,
    size: 'compact',
    component: lazy(() =>
      import('./HodWidgets').then((m) => ({ default: m.HodLeaveApprovalsWidget }))
    ),
  });

  // Faculty
  registerWidget({
    id: 'faculty.classes',
    title: "Today's Classes",
    roles: ['faculty'],
    slot: 'home',
    order: 10,
    size: 'wide',
    component: lazy(() =>
      import('./FacultyWidgets').then((m) => ({ default: m.FacultyClassesWidget }))
    ),
  });
  registerWidget({
    id: 'faculty.approvals',
    title: 'Pending Leave Approvals',
    roles: ['faculty'],
    slot: 'home',
    order: 20,
    size: 'compact',
    component: lazy(() =>
      import('./FacultyWidgets').then((m) => ({ default: m.FacultyLeaveApprovalsWidget }))
    ),
  });
  registerWidget({
    id: 'faculty.events',
    title: 'Upcoming Events',
    roles: ['faculty'],
    slot: 'home',
    order: 30,
    size: 'compact',
    component: lazy(() =>
      import('./FacultyWidgets').then((m) => ({ default: m.FacultyEventsWidget }))
    ),
  });

  // Student
  registerWidget({
    id: 'student.attendance',
    title: 'Semester Attendance',
    roles: ['student'],
    slot: 'home',
    order: 10,
    size: 'compact',
    component: lazy(() =>
      import('./StudentWidgets').then((m) => ({ default: m.StudentAttendanceWidget }))
    ),
  });
  registerWidget({
    id: 'student.placements',
    title: 'Open Placement Drives',
    roles: ['student'],
    slot: 'home',
    order: 20,
    size: 'compact',
    component: lazy(() =>
      import('./StudentWidgets').then((m) => ({ default: m.StudentPlacementsWidget }))
    ),
  });
  registerWidget({
    id: 'student.events',
    title: 'Upcoming Events',
    roles: ['student'],
    slot: 'home',
    order: 30,
    size: 'compact',
    component: lazy(() =>
      import('./StudentWidgets').then((m) => ({ default: m.StudentEventsWidget }))
    ),
  });
  registerWidget({
    id: 'student.clubs',
    title: 'Club Notices',
    roles: ['student'],
    slot: 'home',
    order: 40,
    size: 'compact',
    component: lazy(() =>
      import('./StudentWidgets').then((m) => ({ default: m.StudentClubNoticesWidget }))
    ),
  });

  // Placement Officer
  registerWidget({
    id: 'placements.rate',
    title: 'Placement Rate',
    roles: ['placement_officer'],
    slot: 'home',
    order: 10,
    size: 'compact',
    component: lazy(() =>
      import('./PlacementWidgets').then((m) => ({ default: m.PlacementRateWidget }))
    ),
  });
  registerWidget({
    id: 'placements.recruiters',
    title: 'Top Recruiters',
    roles: ['placement_officer'],
    slot: 'home',
    order: 20,
    size: 'compact',
    component: lazy(() =>
      import('./PlacementWidgets').then((m) => ({ default: m.PlacementRecruitersWidget }))
    ),
  });
  registerWidget({
    id: 'placements.trends',
    title: 'Yearly Placement Trends',
    roles: ['placement_officer'],
    slot: 'home',
    order: 30,
    size: 'wide',
    component: lazy(() =>
      import('./PlacementWidgets').then((m) => ({ default: m.PlacementTrendsWidget }))
    ),
  });
}
