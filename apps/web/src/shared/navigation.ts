import type { UserRole } from './types';

export type NavIconName =
  | 'home'
  | 'people'
  | 'academic'
  | 'modules'
  | 'analytics'
  | 'settings'
  | 'department'
  | 'faculty'
  | 'students'
  | 'classes'
  | 'attendance'
  | 'leave'
  | 'events'
  | 'clubs'
  | 'placements'
  | 'profile'
  | 'drives'
  | 'companies'
  | 'applications'
  | 'eligibility'
  | 'interviews'
  | 'offers';

export interface RoleNavItem {
  id: string;
  label: string;
  href: string;
  icon: NavIconName;
  roles: UserRole[];
  implemented?: boolean;
}

export const ROLE_HOME_PATH: Record<UserRole, string> = {
  platform_admin: '/platform',
  institution_admin: '/admin',
  hod: '/hod',
  faculty: '/faculty',
  student: '/student',
  placement_officer: '/placements',
};

export const NAV_ITEMS: RoleNavItem[] = [
  {
    id: 'platform-home',
    label: 'Platform Admin',
    href: '/platform',
    icon: 'home',
    roles: ['platform_admin'],
    implemented: true,
  },
  {
    id: 'admin-home',
    label: 'Home',
    href: '/admin',
    icon: 'home',
    roles: ['institution_admin'],
    implemented: true,
  },
  {
    id: 'admin-people',
    label: 'People',
    href: '/admin/people',
    icon: 'people',
    roles: ['institution_admin'],
    implemented: true,
  },
  {
    id: 'admin-academic',
    label: 'Academic Structure',
    href: '/admin/academic',
    icon: 'academic',
    roles: ['institution_admin'],
  },
  {
    id: 'admin-modules',
    label: 'Modules',
    href: '/admin/modules',
    icon: 'modules',
    roles: ['institution_admin'],
  },
  {
    id: 'admin-analytics',
    label: 'Analytics',
    href: '/admin/analytics',
    icon: 'analytics',
    roles: ['institution_admin'],
  },
  {
    id: 'admin-settings',
    label: 'Settings',
    href: '/admin/settings',
    icon: 'settings',
    roles: ['institution_admin'],
  },
  {
    id: 'hod-home',
    label: 'Home',
    href: '/hod',
    icon: 'home',
    roles: ['hod'],
    implemented: true,
  },
  {
    id: 'hod-department',
    label: 'Department',
    href: '/hod/department',
    icon: 'department',
    roles: ['hod'],
  },
  {
    id: 'hod-faculty',
    label: 'Faculty',
    href: '/hod/faculty',
    icon: 'faculty',
    roles: ['hod'],
  },
  {
    id: 'hod-students',
    label: 'Students',
    href: '/hod/students',
    icon: 'students',
    roles: ['hod'],
  },
  {
    id: 'hod-analytics',
    label: 'Analytics',
    href: '/hod/analytics',
    icon: 'analytics',
    roles: ['hod'],
  },
  {
    id: 'faculty-home',
    label: 'Home',
    href: '/faculty',
    icon: 'home',
    roles: ['faculty'],
    implemented: true,
  },
  {
    id: 'faculty-classes',
    label: 'My Classes',
    href: '/faculty/classes',
    icon: 'classes',
    roles: ['faculty'],
  },
  {
    id: 'faculty-attendance',
    label: 'Attendance',
    href: '/faculty/attendance',
    icon: 'attendance',
    roles: ['faculty'],
  },
  {
    id: 'faculty-leave',
    label: 'Leave',
    href: '/faculty/leave',
    icon: 'leave',
    roles: ['faculty'],
  },
  {
    id: 'faculty-events',
    label: 'Events',
    href: '/faculty/events',
    icon: 'events',
    roles: ['faculty'],
  },
  {
    id: 'student-home',
    label: 'Home',
    href: '/student',
    icon: 'home',
    roles: ['student'],
    implemented: true,
  },
  {
    id: 'student-attendance',
    label: 'Attendance',
    href: '/student/attendance',
    icon: 'attendance',
    roles: ['student'],
  },
  {
    id: 'student-events',
    label: 'Events',
    href: '/student/events',
    icon: 'events',
    roles: ['student'],
  },
  {
    id: 'student-clubs',
    label: 'Clubs',
    href: '/student/clubs',
    icon: 'clubs',
    roles: ['student'],
  },
  {
    id: 'student-placements',
    label: 'Placements',
    href: '/student/placements',
    icon: 'placements',
    roles: ['student'],
    implemented: true,
  },
  {
    id: 'student-profile',
    label: 'Profile',
    href: '/profile',
    icon: 'profile',
    roles: ['student'],
  },
  {
    id: 'placement-home',
    label: 'Placement Overview',
    href: '/placements',
    icon: 'home',
    roles: ['placement_officer'],
    implemented: true,
  },
  {
    id: 'placement-companies',
    label: 'Companies',
    href: '/placements/companies',
    icon: 'companies',
    roles: ['placement_officer'],
    implemented: true,
  },
  {
    id: 'placement-drives',
    label: 'Placement Drives',
    href: '/placements/drives',
    icon: 'drives',
    roles: ['placement_officer'],
    implemented: true,
  },
  {
    id: 'placement-eligibility',
    label: 'Eligibility Pool',
    href: '/placements/eligibility',
    icon: 'eligibility',
    roles: ['placement_officer'],
    implemented: true,
  },
  {
    id: 'placement-applications',
    label: 'Applications',
    href: '/placements/applications',
    icon: 'applications',
    roles: ['placement_officer'],
    implemented: true,
  },
  {
    id: 'placement-interviews',
    label: 'Interviews',
    href: '/placements/interviews',
    icon: 'interviews',
    roles: ['placement_officer'],
    implemented: true,
  },
  {
    id: 'placement-offers',
    label: 'Offers',
    href: '/placements/offers',
    icon: 'offers',
    roles: ['placement_officer'],
    implemented: true,
  },
  {
    id: 'placement-analytics',
    label: 'Analytics & Reports',
    href: '/placements/analytics',
    icon: 'analytics',
    roles: ['placement_officer'],
    implemented: true,
  },
];

export const STUDENT_PLACEMENT_NAV_ITEMS: RoleNavItem[] = [
  {
    id: 'stu-placements-opportunities',
    label: 'Opportunities',
    href: '/student/placements',
    icon: 'placements',
    roles: ['student'],
    implemented: true,
  },
  {
    id: 'stu-placements-applications',
    label: 'My Applications',
    href: '/student/placements/applications',
    icon: 'applications',
    roles: ['student'],
    implemented: true,
  },
  {
    id: 'stu-placements-interviews',
    label: 'My Interviews',
    href: '/student/placements/interviews',
    icon: 'interviews',
    roles: ['student'],
    implemented: true,
  },
  {
    id: 'stu-placements-offers',
    label: 'My Offers',
    href: '/student/placements/offers',
    icon: 'offers',
    roles: ['student'],
    implemented: true,
  },
  {
    id: 'stu-placements-profile',
    label: 'Placement Profile',
    href: '/student/placements/profile',
    icon: 'profile',
    roles: ['student'],
    implemented: true,
  },
];

export function getNavForRole(role: UserRole): RoleNavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}

export function getStudentPlacementNav(): RoleNavItem[] {
  return STUDENT_PLACEMENT_NAV_ITEMS;
}
