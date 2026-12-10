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

export interface OpsOverview {
  kpis: {
    departments: number;
    programs: number;
    active_batches: number;
    courses: number;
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
  upcoming_holidays: Holiday[];
}

export const PEOPLE_DIRECTORY: Record<string, { name: string; title: string }> = {
  '11111111-a001-4000-8000-000000000001': { name: 'Dr. Kavitha Ramanathan', title: 'HOD • CSE' },
  '11111111-a001-4000-8000-000000000002': { name: 'Dr. Senthil Kumar V.', title: 'HOD • ECE' },
  '11111111-a001-4000-8000-000000000003': { name: 'Dr. Meenakshi Sundaram', title: 'HOD • IT' },
  '11111111-a001-4000-8000-000000000004': { name: 'Dr. Arvind Narayanan', title: 'HOD • AI&DS' },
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

export const STUDENT_OPTIONS = Object.entries(PEOPLE_DIRECTORY).filter(([id]) =>
  id.includes('-b001-')
);
