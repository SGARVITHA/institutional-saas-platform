export type ClubCategory =
  | 'Technical'
  | 'Cultural'
  | 'Sports'
  | 'Professional Societies';

export type ClubMemberRole = 'member' | 'vice_president' | 'president';
export type ClubMemberStatus = 'pending' | 'active';
export type ActivityType = 'Workshop' | 'Hackathon' | 'Seminar' | 'Volunteering';

export interface Department {
  id: string;
  tenant_id: string;
  name: string;
  code: string;
  hod_user_id: string | null;
  created_at: string;
}

export interface Program {
  id: string;
  tenant_id: string;
  department_id: string;
  name: string;
  degree_type: string;
  duration_years: number;
}

export interface Batch {
  id: string;
  tenant_id: string;
  program_id: string;
  name: string;
  academic_year: string;
  semester: number;
  section: string;
}

export interface Course {
  id: string;
  tenant_id: string;
  department_id: string;
  code: string;
  title: string;
  semester: number;
  credits: number;
}

export interface StudentEnrollment {
  id: string;
  tenant_id: string;
  student_user_id: string;
  batch_id: string;
  roll_number: string;
  cgpa: number | null;
  created_at: string;
}

export interface AcademicTerm {
  id: string;
  tenant_id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  created_at: string;
}

export interface TermsListResult {
  active_term: AcademicTerm | null;
  resolution_source: 'manual_override' | 'date_range' | 'none';
  terms: AcademicTerm[];
}

export interface Holiday {
  id: string;
  tenant_id: string;
  term_id: string;
  holiday_date: string;
  title: string;
}

export interface Club {
  id: string;
  tenant_id: string;
  name: string;
  category: ClubCategory;
  description: string | null;
  banner_url: string | null;
  faculty_coordinator_id: string | null;
  is_active?: boolean;
  created_at: string;
}

export interface ClubMembership {
  id: string;
  tenant_id: string;
  club_id: string;
  student_user_id: string;
  role: ClubMemberRole;
  status: ClubMemberStatus;
  joined_at: string;
}

export interface ClubDetail extends Club {
  memberships: ClubMembership[];
}

export interface StudentActivityLog {
  id: string;
  tenant_id: string;
  student_user_id: string;
  club_id: string | null;
  title: string;
  activity_type: ActivityType;
  activity_date: string;
  verified_by: string | null;
  created_at: string;
}

export interface ClubAnnouncement {
  id: string;
  tenant_id: string;
  club_id: string;
  author_user_id: string;
  title: string;
  message: string;
  created_at: string;
}

export interface OpsOverview {
  kpis: {
    departments: number;
    active_batches: number;
    courses: number;
    clubs: number;
  };
  department_summaries: Array<{
    id: string;
    name: string;
    code: string;
    hod_user_id: string | null;
    program_count: number;
    batch_count: number;
    course_count: number;
  }>;
  recent_club_activities: Array<{
    id: string;
    title: string;
    activity_type: ActivityType;
    activity_date: string;
    student_user_id: string;
    club_id: string | null;
    club_name: string | null;
    verified_by: string | null;
    created_at: string;
  }>;
}

export const PEOPLE_DIRECTORY: Record<string, { name: string; title: string }> = {
  '11111111-a001-4000-8000-000000000001': { name: 'Dr. Kavitha Ramanathan', title: 'HOD • CSE' },
  '11111111-a001-4000-8000-000000000002': { name: 'Dr. Senthil Kumar V.', title: 'HOD • ECE' },
  '11111111-a001-4000-8000-000000000003': { name: 'Dr. Meenakshi Sundaram', title: 'HOD • IT' },
  '11111111-a001-4000-8000-000000000004': { name: 'Dr. Arvind Narayanan', title: 'HOD • AI&DS' },
  '11111111-a002-4000-8000-000000000001': { name: 'Prof. Rajeshwari M.', title: 'Faculty Coordinator' },
  '11111111-a002-4000-8000-000000000002': { name: 'Prof. Nandhini Devi', title: 'Faculty Coordinator' },
  '11111111-a002-4000-8000-000000000003': { name: 'Mr. Karthikeyan R.', title: 'Physical Director' },
  '11111111-a002-4000-8000-000000000004': { name: 'Dr. Prakash Babu', title: 'IEEE Branch Counselor' },
  '11111111-b001-4000-8000-000000000001': { name: 'Aarav Subramanian', title: 'CSE • 111724104001' },
  '11111111-b001-4000-8000-000000000002': { name: 'Divya Krishnan', title: 'CSE • 111724104002' },
  '11111111-b001-4000-8000-000000000003': { name: 'Harishankar P.', title: 'CSE • 111724104003' },
  '11111111-b001-4000-8000-000000000004': { name: 'Sneha Venkataraman', title: 'CSE-B • 111724104061' },
  '11111111-b001-4000-8000-000000000005': { name: 'Pranav Natarajan', title: 'CSE-B • 111724104062' },
  '11111111-b001-4000-8000-000000000006': { name: 'Keerthana Balaji', title: 'CSE-B • 111724104063' },
  '11111111-b001-4000-8000-000000000007': { name: 'Vikramaditya S.', title: 'AI&DS • 111724243001' },
  '11111111-b001-4000-8000-000000000008': { name: 'Ananya Srinivasan', title: 'AI&DS • 111724243002' },
  '11111111-b001-4000-8000-000000000009': { name: 'Rohan Parthasarathy', title: 'AI&DS-B • 111724243061' },
  '11111111-b001-4000-8000-000000000010': { name: 'Nivedita Mohan', title: 'AI&DS-B • 111724243062' },
};

export function personName(userId: string | null | undefined): string {
  if (!userId) return 'Unassigned';
  return PEOPLE_DIRECTORY[userId]?.name ?? `Member (${userId.slice(0, 8)})`;
}

export const HOD_OPTIONS = Object.entries(PEOPLE_DIRECTORY).filter(([id]) =>
  id.includes('-a001-')
);

export const COORDINATOR_OPTIONS = Object.entries(PEOPLE_DIRECTORY).filter(([id]) =>
  id.includes('-a002-')
);

export const STUDENT_OPTIONS = Object.entries(PEOPLE_DIRECTORY).filter(([id]) =>
  id.includes('-b001-')
);

export const CLUB_FALLBACK_IMAGES: Record<ClubCategory, string> = {
  Technical:
    'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1000&q=80',
  Cultural:
    'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1000&q=80',
  Sports:
    'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1000&q=80',
  'Professional Societies':
    'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1000&q=80',
};

export const WARM_BANNER_PRESETS: Array<{ label: string; url: string }> = [
  {
    label: 'Editorial Library',
    url: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1000&q=80',
  },
  {
    label: 'Coding Studio',
    url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1000&q=80',
  },
  {
    label: 'Cultural Stage',
    url: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1000&q=80',
  },
  {
    label: 'Athletics Track',
    url: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1000&q=80',
  },
];
