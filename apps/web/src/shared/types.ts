export type UserRole =
  | 'platform_admin'
  | 'institution_admin'
  | 'hod'
  | 'faculty'
  | 'student'
  | 'placement_officer';

export interface RoleMeta {
  id: UserRole;
  label: string;
  userName: string;
  userSubtitle: string;
  initials: string;
  greetingTitle: string;
  greetingSubtitle: string;
}

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon:
    | 'dashboard'
    | 'students'
    | 'faculty'
    | 'departments'
    | 'attendance'
    | 'events'
    | 'placements'
    | 'analytics'
    | 'reports'
    | 'settings'
    | 'courses'
    | 'approvals'
    | 'clubs';
}

export interface MetricItem {
  id: string;
  label: string;
  value: string;
  delta: string;
  deltaTone?: 'positive' | 'neutral' | 'urgent';
  tint: 'terracotta' | 'olive' | 'gold' | 'rose';
  icon: 'students' | 'faculty' | 'attendance' | 'placements' | 'alerts';
  sparkline: number[];
}

export interface EventItem {
  id: string;
  day: string;
  month: string;
  title: string;
  time: string;
  location: string;
  hasThumbnail?: boolean;
  thumbnailTone?: 'terracotta' | 'olive' | 'gold';
}

export interface ActivityItem {
  id: string;
  title: string;
  meta: string;
  icon: 'placement' | 'attendance' | 'faculty' | 'event' | 'lab' | 'exam';
}

export interface FacultyRosterItem {
  id: string;
  name: string;
  designation: string;
  courses: string;
  weeklyLoad: string;
  status: 'Balanced' | 'Full Load';
}

export interface LeaveApprovalItem {
  id: string;
  applicant: string;
  reason: string;
  dates: string;
}

export interface FacultyClassItem {
  id: string;
  time: string;
  room: string;
  code: string;
  title: string;
  meta: string;
}

export interface PlacementDriveItem {
  id: string;
  company: string;
  role: string;
  deadline: string;
  actionLabel: 'Apply Now' | 'View Details';
  isPrimary?: boolean;
}

export interface ClubNoticeItem {
  id: string;
  club: string;
  date: string;
  summary: string;
}

export interface RecruiterOfferItem {
  id: string;
  company: string;
  offers: number;
}
