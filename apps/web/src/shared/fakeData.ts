import type {
  ActivityItem,
  ClubNoticeItem,
  EventItem,
  FacultyClassItem,
  FacultyRosterItem,
  LeaveApprovalItem,
  MetricItem,
  NavItem,
  PlacementDriveItem,
  RecruiterOfferItem,
  RoleMeta,
  UserRole,
} from './types';

export const CURRENT_DATE_LABEL = 'Mon, 1 Dec 2026';

export const ROLE_META: Record<UserRole, RoleMeta> = {
  platform_admin: {
    id: 'platform_admin',
    label: 'Platform Admin',
    userName: 'Platform Admin',
    userSubtitle: 'CampusOps Core',
    initials: 'PA',
    greetingTitle: 'Platform Admin',
    greetingSubtitle: 'Manage institutions and access requests',
  },
  institution_admin: {
    id: 'institution_admin',
    label: 'Institution Admin',
    userName: 'Demo Admin',
    userSubtitle: 'Registrar Office',
    initials: 'DA',
    greetingTitle: 'Good Morning, Demo Admin',
    greetingSubtitle: 'Here is an overview of campus operations for Monday, 1 December 2026.',
  },
  hod: {
    id: 'hod',
    label: 'HOD (CSE)',
    userName: 'Demo HOD',
    userSubtitle: 'CSE Department',
    initials: 'DH',
    greetingTitle: 'Good Morning, Demo HOD',
    greetingSubtitle: 'Department of Computer Science · Semester V & VI operational summary.',
  },
  faculty: {
    id: 'faculty',
    label: 'Faculty',
    userName: 'Demo Faculty',
    userSubtitle: 'Associate Professor',
    initials: 'DF',
    greetingTitle: 'Good Morning, Demo Faculty',
    greetingSubtitle: 'Department of Computer Science · 3 classes scheduled today.',
  },
  student: {
    id: 'student',
    label: 'Student',
    userName: 'Demo Student',
    userSubtitle: 'Reg. 24CS082',
    initials: 'DS',
    greetingTitle: 'Welcome Back, Demo Student',
    greetingSubtitle: 'B.Tech Computer Science · Semester V · Reg. No: 24CS082',
  },
  placement_officer: {
    id: 'placement_officer',
    label: 'Placement Officer',
    userName: 'Demo Officer',
    userSubtitle: 'Placement Cell',
    initials: 'DO',
    greetingTitle: 'Placements Dashboard',
    greetingSubtitle: 'Graduating batch placement progress and recruiter participation.',
  },
};

const ADMIN_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', href: '/', icon: 'dashboard' },
  { id: 'students', label: 'Students', href: '#students', icon: 'students' },
  { id: 'faculty', label: 'Faculty', href: '#faculty', icon: 'faculty' },
  { id: 'departments', label: 'Departments', href: '#departments', icon: 'departments' },
  { id: 'attendance', label: 'Attendance', href: '#attendance', icon: 'attendance' },
  { id: 'events', label: 'Events', href: '#events', icon: 'events' },
  { id: 'placements', label: 'Placements', href: '#placements', icon: 'placements' },
  { id: 'analytics', label: 'Analytics', href: '#analytics', icon: 'analytics' },
  { id: 'reports', label: 'Reports', href: '#reports', icon: 'reports' },
  { id: 'settings', label: 'Settings', href: '#settings', icon: 'settings' },
];

export const ROLE_NAV_ITEMS: Record<UserRole, NavItem[]> = {
  platform_admin: [{ id: 'platform', label: 'Platform Admin', href: '/platform', icon: 'dashboard' }],
  institution_admin: ADMIN_NAV,
  hod: ADMIN_NAV,
  placement_officer: ADMIN_NAV.map((item) =>
    item.id === 'placements' ? { ...item, href: '/' } : item
  ),
  faculty: [
    { id: 'dashboard', label: 'Dashboard', href: '/', icon: 'dashboard' },
    { id: 'attendance', label: 'Attendance', href: '#attendance', icon: 'attendance' },
    { id: 'courses', label: 'My Classes', href: '#classes', icon: 'courses' },
    { id: 'approvals', label: 'Approvals', href: '#approvals', icon: 'approvals' },
    { id: 'events', label: 'Events', href: '#events', icon: 'events' },
    { id: 'settings', label: 'Settings', href: '#settings', icon: 'settings' },
  ],
  student: [
    { id: 'dashboard', label: 'Dashboard', href: '/', icon: 'dashboard' },
    { id: 'attendance', label: 'Attendance', href: '#attendance', icon: 'attendance' },
    { id: 'courses', label: 'Courses', href: '#courses', icon: 'courses' },
    { id: 'events', label: 'Events', href: '#events', icon: 'events' },
    { id: 'placements', label: 'Placements', href: '#placements', icon: 'placements' },
    { id: 'clubs', label: 'Clubs', href: '#clubs', icon: 'clubs' },
    { id: 'settings', label: 'Settings', href: '#settings', icon: 'settings' },
  ],
};

export const ADMIN_METRICS: MetricItem[] = [
  {
    id: 'students',
    label: 'Total Students',
    value: '4,862',
    delta: '+2.5%',
    deltaTone: 'positive',
    tint: 'terracotta',
    icon: 'students',
    sparkline: [18, 22, 24, 29, 34],
  },
  {
    id: 'faculty',
    label: 'Faculty Members',
    value: '342',
    delta: '+1.2%',
    deltaTone: 'positive',
    tint: 'olive',
    icon: 'faculty',
    sparkline: [20, 21, 24, 26, 29],
  },
  {
    id: 'attendance',
    label: 'Attendance',
    value: '92.4%',
    delta: '+0.8%',
    deltaTone: 'positive',
    tint: 'gold',
    icon: 'attendance',
    sparkline: [24, 25, 25, 27, 29],
  },
  {
    id: 'placements',
    label: 'Placement Rate',
    value: '93.1%',
    delta: '+3.1%',
    deltaTone: 'positive',
    tint: 'rose',
    icon: 'placements',
    sparkline: [18, 21, 25, 28, 32],
  },
];

export const ADMIN_PERFORMANCE_SERIES = {
  labels: ['Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  students: [5800, 9400, 9600, 10800, 12800],
  faculty: [4100, 6400, 7600, 9200, 10600],
};

export const ADMIN_EVENTS: EventItem[] = [
  {
    id: 'ev-1',
    day: '03',
    month: 'Dec',
    title: 'TechNova 2026 — Inter-College Hackathon',
    time: '09:00 AM',
    location: 'Main Auditorium',
    hasThumbnail: true,
    thumbnailTone: 'terracotta',
  },
  {
    id: 'ev-2',
    day: '10',
    month: 'Dec',
    title: "Artistry '26 — Annual Cultural Showcase",
    time: '04:30 PM',
    location: 'Central Courtyard',
    hasThumbnail: true,
    thumbnailTone: 'olive',
  },
  {
    id: 'ev-3',
    day: '15',
    month: 'Dec',
    title: 'Sports Fiesta — Collegiate Athletics Meet',
    time: '08:00 AM',
    location: 'Athletic Pavilion',
    hasThumbnail: true,
    thumbnailTone: 'gold',
  },
];

export const ADMIN_ACTIVITIES: ActivityItem[] = [
  {
    id: 'act-1',
    title: 'Placement drive scheduled by Meridian Systems',
    meta: '2 mins ago · Placement Cell',
    icon: 'placement',
  },
  {
    id: 'act-2',
    title: 'Semester attendance register verified for CSE',
    meta: '24 mins ago · Academic Office',
    icon: 'attendance',
  },
  {
    id: 'act-3',
    title: 'Faculty leave request approved for Demo Faculty',
    meta: "1 hour ago · Dean's Desk",
    icon: 'faculty',
  },
  {
    id: 'act-4',
    title: 'Sports Fiesta team registration opened',
    meta: '3 hours ago · Student Affairs',
    icon: 'event',
  },
];

export const HOD_METRICS: MetricItem[] = [
  {
    id: 'hod-students',
    label: 'Total Students',
    value: '1,420',
    delta: '+3.2%',
    deltaTone: 'positive',
    tint: 'terracotta',
    icon: 'students',
    sparkline: [19, 22, 25, 29, 33],
  },
  {
    id: 'hod-faculty',
    label: 'Faculty Members',
    value: '48',
    delta: '+2.1%',
    deltaTone: 'positive',
    tint: 'olive',
    icon: 'faculty',
    sparkline: [20, 22, 23, 25, 28],
  },
  {
    id: 'hod-attendance',
    label: 'Department Attendance',
    value: '94.8%',
    delta: '+1.4%',
    deltaTone: 'positive',
    tint: 'gold',
    icon: 'attendance',
    sparkline: [22, 24, 26, 28, 30],
  },
  {
    id: 'hod-leaves',
    label: 'Pending Leave Requests',
    value: '4',
    delta: '2 urgent',
    deltaTone: 'urgent',
    tint: 'rose',
    icon: 'alerts',
    sparkline: [24, 22, 23, 21, 24],
  },
];

export const HOD_ATTENDANCE_SERIES = {
  labels: ['Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  thisSemester: [88, 91, 93, 94, 94.8],
  lastSemester: [85, 86.5, 88, 89.2, 90.4],
};

export const HOD_FACULTY_ROSTER: FacultyRosterItem[] = [
  {
    id: 'fac-a',
    name: 'Demo Faculty A',
    designation: 'Associate Professor',
    courses: 'CS301, CS309, CS402',
    weeklyLoad: '16 hrs/wk',
    status: 'Balanced',
  },
  {
    id: 'fac-b',
    name: 'Demo Faculty B',
    designation: 'Assistant Professor',
    courses: 'CS204, CS308, CS312',
    weeklyLoad: '18 hrs/wk',
    status: 'Full Load',
  },
  {
    id: 'fac-c',
    name: 'Demo Faculty C',
    designation: 'Professor',
    courses: 'CS401, CS415',
    weeklyLoad: '12 hrs/wk',
    status: 'Balanced',
  },
  {
    id: 'fac-d',
    name: 'Demo Faculty D',
    designation: 'Assistant Professor',
    courses: 'CS102, CS205, CS211',
    weeklyLoad: '16 hrs/wk',
    status: 'Balanced',
  },
];

export const HOD_LEAVE_APPROVALS: LeaveApprovalItem[] = [
  {
    id: 'hl-1',
    applicant: 'Demo Faculty B',
    reason: 'Academic Conference',
    dates: '04–05 Dec 2026 (2 days)',
  },
  {
    id: 'hl-2',
    applicant: 'Demo Faculty D',
    reason: 'Medical Leave',
    dates: '02 Dec 2026 (1 day)',
  },
  {
    id: 'hl-3',
    applicant: 'Demo Faculty A',
    reason: 'External Examiner Duty',
    dates: '11 Dec 2026 (1 day)',
  },
];

export const HOD_EVENTS: EventItem[] = [
  {
    id: 'hev-1',
    day: '03',
    month: 'Dec',
    title: 'TechNova 2026 — CSE Project Expo',
    time: '09:00 AM',
    location: 'Main Auditorium',
    hasThumbnail: true,
    thumbnailTone: 'terracotta',
  },
  {
    id: 'hev-2',
    day: '08',
    month: 'Dec',
    title: 'Department Board of Studies Meeting',
    time: '02:30 PM',
    location: 'Seminar Hall B',
    hasThumbnail: true,
    thumbnailTone: 'olive',
  },
  {
    id: 'hev-3',
    day: '14',
    month: 'Dec',
    title: 'Final Year Capstone Mid-Term Review',
    time: '10:00 AM',
    location: 'CSE Block C',
  },
];

export const HOD_ACTIVITIES: ActivityItem[] = [
  {
    id: 'hact-1',
    title: 'Algorithms Lab workstation calibration completed in C-108',
    meta: '18 mins ago · Lab Systems',
    icon: 'lab',
  },
  {
    id: 'hact-2',
    title: 'Semester V practical exam timetable published',
    meta: '1 hour ago · Academic Coordinator',
    icon: 'event',
  },
  {
    id: 'hact-3',
    title: 'Demo Faculty A submitted CS301 mid-term assessment marks',
    meta: '3 hours ago · Examination Cell',
    icon: 'exam',
  },
  {
    id: 'hact-4',
    title: 'Monthly shortage notices dispatched to 28 CSE students',
    meta: 'Yesterday · Attendance Desk',
    icon: 'attendance',
  },
];

export const FACULTY_CLASSES: FacultyClassItem[] = [
  {
    id: 'fc-1',
    time: '09:30 AM – 10:20 AM',
    room: 'Hall B-204',
    code: 'CS301',
    title: 'Data Structures',
    meta: 'Semester V · 64 enrolled students',
  },
  {
    id: 'fc-2',
    time: '11:15 AM – 12:05 PM',
    room: 'Lab C-108',
    code: 'CS309',
    title: 'Algorithms Lab',
    meta: 'Semester V · 32 enrolled students',
  },
  {
    id: 'fc-3',
    time: '02:00 PM – 02:50 PM',
    room: 'Hall A-102',
    code: 'CS402',
    title: 'Distributed Systems',
    meta: 'Semester VII · 58 enrolled students',
  },
];

export const FACULTY_LEAVE_APPROVALS: LeaveApprovalItem[] = [
  {
    id: 'fl-1',
    applicant: 'Demo Student (24CS082)',
    reason: 'Medical Leave',
    dates: '02–03 Dec 2026 (2 days)',
  },
  {
    id: 'fl-2',
    applicant: 'Student B (24CS104)',
    reason: 'Technical Symposium',
    dates: '04 Dec 2026 (1 day)',
  },
  {
    id: 'fl-3',
    applicant: 'Student C (23CS041)',
    reason: 'Family Obligation',
    dates: '08–09 Dec 2026 (2 days)',
  },
];

export const FACULTY_EVENTS: EventItem[] = [
  {
    id: 'fev-1',
    day: '03',
    month: 'Dec',
    title: 'TechNova 2026 — Faculty Jury Briefing',
    time: '08:30 AM',
    location: 'Main Auditorium',
  },
  {
    id: 'fev-2',
    day: '06',
    month: 'Dec',
    title: 'Departmental Curriculum Review',
    time: '02:00 PM',
    location: 'Senate Room 2',
  },
  {
    id: 'fev-3',
    day: '12',
    month: 'Dec',
    title: 'End-Semester Lab Assessment Schedule',
    time: '10:00 AM',
    location: 'Academic Block C',
  },
];

export const STUDENT_COURSES = [
  { code: 'CS301', name: 'Data Structures', attendance: '68.0%', isShortage: true },
  { code: 'CS303', name: 'Operating Systems', attendance: '73.5%', isShortage: false },
  { code: 'CS305', name: 'Computer Networks', attendance: '76.2%', isShortage: false },
];

export const STUDENT_PLACEMENT_DRIVES: PlacementDriveItem[] = [
  {
    id: 'pd-1',
    company: 'Meridian Systems',
    role: 'Software Engineer Intern',
    deadline: '06 Dec 2026',
    actionLabel: 'Apply Now',
    isPrimary: true,
  },
  {
    id: 'pd-2',
    company: 'Northstar Analytics',
    role: 'Associate Data Analyst',
    deadline: '09 Dec 2026',
    actionLabel: 'View Details',
  },
  {
    id: 'pd-3',
    company: 'Veridian Cloud',
    role: 'Systems Infrastructure Trainee',
    deadline: '14 Dec 2026',
    actionLabel: 'View Details',
  },
];

export const STUDENT_EVENTS: EventItem[] = [
  {
    id: 'sev-1',
    day: '03',
    month: 'Dec',
    title: 'TechNova 2026 — Inter-College Hackathon',
    time: '09:00 AM',
    location: 'Main Auditorium',
  },
  {
    id: 'sev-2',
    day: '10',
    month: 'Dec',
    title: "Artistry '26 — Cultural Evening",
    time: '04:30 PM',
    location: 'Central Courtyard',
  },
  {
    id: 'sev-3',
    day: '15',
    month: 'Dec',
    title: 'Sports Fiesta — Track & Field Trials',
    time: '08:00 AM',
    location: 'Athletic Pavilion',
  },
];

export const STUDENT_CLUB_NOTICES: ClubNoticeItem[] = [
  {
    id: 'cn-1',
    club: 'Robotics & Systems Club',
    date: '05 Dec',
    summary: 'Embedded hardware lab orientation for new members at 04:00 PM in Block C-102.',
  },
  {
    id: 'cn-2',
    club: 'Literary Society',
    date: '08 Dec',
    summary: 'Submissions for the Winter Campus Journal are open until Monday evening.',
  },
  {
    id: 'cn-3',
    club: 'Photography Guild',
    date: '11 Dec',
    summary: 'Architectural campus photo walk starts at the East Gate at 07:00 AM.',
  },
];

export const PLACEMENT_RECRUITERS: RecruiterOfferItem[] = [
  { id: 'rec-1', company: 'Meridian Systems', offers: 64 },
  { id: 'rec-2', company: 'Northstar Analytics', offers: 48 },
  { id: 'rec-3', company: 'Veridian Cloud', offers: 41 },
  { id: 'rec-4', company: 'Crestline Engineering', offers: 35 },
  { id: 'rec-5', company: 'Halcyon Labs', offers: 29 },
  { id: 'rec-6', company: 'Bramwell Financial', offers: 24 },
];

export const PLACEMENT_YEARLY_TRENDS = [
  { year: '2022', value: 81, tone: 'sage' as const },
  { year: '2023', value: 84, tone: 'olive' as const },
  { year: '2024', value: 87, tone: 'olive' as const },
  { year: '2025', value: 90, tone: 'terracotta-500' as const },
  { year: '2026', value: 93.1, tone: 'terracotta-600' as const },
];
