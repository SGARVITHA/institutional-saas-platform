import type {
  AcademicTerm,
  ActivityType,
  Batch,
  Club,
  ClubAnnouncement,
  ClubCategory,
  ClubDetail,
  ClubMemberRole,
  ClubMembership,
  ClubMemberStatus,
  Course,
  Department,
  Holiday,
  OpsOverview,
  Program,
  StudentActivityLog,
  StudentEnrollment,
  TermsListResult,
} from './opsTypes';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

async function apiRequest<T>(
  path: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => null);
    const msg =
      (errBody as { error?: { message?: string } } | null)?.error?.message ??
      `Request failed (${res.status})`;
    throw new Error(msg);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const json = (await res.json()) as { data: T };
  return json.data;
}

export const opsApi = {
  getOverview(token: string) {
    return apiRequest<OpsOverview>('/api/ops/overview', token);
  },

  listDepartments(token: string) {
    return apiRequest<Department[]>('/api/ops/departments', token);
  },

  getDepartment(token: string, id: string) {
    return apiRequest<Department>(`/api/ops/departments/${id}`, token);
  },

  createDepartment(
    token: string,
    body: { name: string; code: string; hod_user_id?: string | null }
  ) {
    return apiRequest<Department>('/api/ops/departments', token, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  listPrograms(token: string, departmentId?: string) {
    const qs = departmentId ? `?department_id=${departmentId}` : '';
    return apiRequest<Program[]>(`/api/ops/programs${qs}`, token);
  },

  listBatches(token: string, programId?: string) {
    const qs = programId ? `?program_id=${programId}` : '';
    return apiRequest<Batch[]>(`/api/ops/batches${qs}`, token);
  },

  createBatch(
    token: string,
    body: {
      program_id: string;
      name: string;
      academic_year: string;
      semester: number;
      section: string;
    }
  ) {
    return apiRequest<Batch>('/api/ops/batches', token, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  listCourses(token: string, departmentId?: string) {
    const qs = departmentId ? `?department_id=${departmentId}` : '';
    return apiRequest<Course[]>(`/api/ops/courses${qs}`, token);
  },

  createCourse(
    token: string,
    body: {
      department_id: string;
      code: string;
      title: string;
      semester: number;
      credits: number;
    }
  ) {
    return apiRequest<Course>('/api/ops/courses', token, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  listBatchEnrollments(token: string, batchId: string) {
    return apiRequest<StudentEnrollment[]>(
      `/api/ops/batches/${batchId}/enrollments`,
      token
    );
  },

  assignBatchEnrollments(
    token: string,
    batchId: string,
    enrollments: Array<{ student_user_id: string; roll_number: string; cgpa?: number | null }>
  ) {
    return apiRequest<StudentEnrollment[]>(
      `/api/ops/batches/${batchId}/enrollments`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({ enrollments }),
      }
    );
  },

  listTerms(token: string) {
    return apiRequest<TermsListResult>('/api/ops/terms', token);
  },

  createTerm(
    token: string,
    body: { name: string; start_date: string; end_date: string; is_active?: boolean }
  ) {
    return apiRequest<AcademicTerm>('/api/ops/terms', token, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  activateTerm(token: string, termId: string) {
    return apiRequest<AcademicTerm>(`/api/ops/terms/${termId}/activate`, token, {
      method: 'PATCH',
    });
  },

  listHolidays(token: string, termId?: string) {
    const qs = termId ? `?term_id=${termId}` : '';
    return apiRequest<Holiday[]>(`/api/ops/holidays${qs}`, token);
  },

  createHoliday(
    token: string,
    body: { term_id: string; holiday_date: string; title: string }
  ) {
    return apiRequest<Holiday>('/api/ops/holidays', token, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  deleteHoliday(token: string, holidayId: string) {
    return apiRequest<void>(`/api/ops/holidays/${holidayId}`, token, {
      method: 'DELETE',
    });
  },

  listClubs(token: string, category?: ClubCategory) {
    const qs = category ? `?category=${encodeURIComponent(category)}` : '';
    return apiRequest<Club[]>(`/api/clubs${qs}`, token);
  },

  createClub(
    token: string,
    body: {
      name: string;
      category: ClubCategory;
      description?: string | null;
      banner_url?: string | null;
      faculty_coordinator_id?: string | null;
    }
  ) {
    return apiRequest<Club>('/api/clubs', token, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  getClubDetail(token: string, clubId: string) {
    return apiRequest<ClubDetail>(`/api/clubs/${clubId}`, token);
  },

  updateClub(
    token: string,
    clubId: string,
    body: {
      name?: string;
      category?: ClubCategory;
      description?: string | null;
      banner_url?: string | null;
      faculty_coordinator_id?: string | null;
    }
  ) {
    return apiRequest<Club>(`/api/clubs/${clubId}`, token, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  listClubAnnouncements(token: string, clubId: string) {
    return apiRequest<ClubAnnouncement[]>(`/api/clubs/${clubId}/announcements`, token);
  },

  createClubAnnouncement(
    token: string,
    clubId: string,
    body: { title: string; message: string }
  ) {
    return apiRequest<ClubAnnouncement>(`/api/clubs/${clubId}/announcements`, token, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  joinClub(token: string, clubId: string) {
    return apiRequest<ClubMembership>(`/api/clubs/${clubId}/join`, token, {
      method: 'POST',
      body: '{}',
    });
  },

  updateClubMembership(
    token: string,
    clubId: string,
    membershipId: string,
    body: { role?: ClubMemberRole; status?: ClubMemberStatus }
  ) {
    return apiRequest<ClubMembership>(
      `/api/clubs/${clubId}/members/${membershipId}`,
      token,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      }
    );
  },

  listClubActivities(token: string, clubId: string) {
    return apiRequest<StudentActivityLog[]>(`/api/clubs/${clubId}/activities`, token);
  },

  createClubActivity(
    token: string,
    clubId: string,
    body: {
      student_user_id: string;
      title: string;
      activity_type: ActivityType;
      activity_date: string;
    }
  ) {
    return apiRequest<StudentActivityLog>(`/api/clubs/${clubId}/activities`, token, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
};
