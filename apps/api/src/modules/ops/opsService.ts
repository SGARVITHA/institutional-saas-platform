import type { RequestContext } from '../../core/auth.js';
import { ApiError } from '../../core/errors.js';
import {
  mapDatabaseError,
  type AcademicTerm,
  type Batch,
  type Course,
  type Department,
  type Holiday,
  type Program,
  type StudentEnrollment,
} from './ops.types.js';

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export interface OpsOverviewResult {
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
    activity_type: string;
    activity_date: string;
    student_user_id: string;
    club_id: string | null;
    club_name: string | null;
    verified_by: string | null;
    created_at: string;
  }>;
}

export async function getOverview(ctx: RequestContext): Promise<OpsOverviewResult> {
  const sb = ctx.userClient;
  const [deptsRes, progsRes, batchesRes, coursesRes, clubsRes, actsRes] =
    await Promise.all([
      sb.from('departments').select('id, name, code, hod_user_id').order('name'),
      sb.from('programs').select('id, department_id'),
      sb.from('batches').select('id, program_id'),
      sb.from('courses').select('id, department_id'),
      sb.from('clubs').select('id, name'),
      sb
        .from('student_activity_logs')
        .select(
          'id, title, activity_type, activity_date, student_user_id, club_id, verified_by, created_at'
        )
        .order('activity_date', { ascending: false })
        .limit(10),
    ]);

  for (const res of [deptsRes, progsRes, batchesRes, coursesRes, clubsRes, actsRes]) {
    if (res.error) throw mapDatabaseError(res.error);
  }

  const departments = deptsRes.data ?? [];
  const programs = progsRes.data ?? [];
  const batches = batchesRes.data ?? [];
  const courses = coursesRes.data ?? [];
  const clubs = clubsRes.data ?? [];
  const activities = actsRes.data ?? [];
  const clubMap = new Map(clubs.map((c) => [c.id as string, c.name as string]));

  const department_summaries = departments.map((dept) => {
    const deptProgramIds = new Set(
      programs.filter((p) => p.department_id === dept.id).map((p) => p.id)
    );
    return {
      id: dept.id as string,
      name: dept.name as string,
      code: dept.code as string,
      hod_user_id: (dept.hod_user_id as string | null) ?? null,
      program_count: deptProgramIds.size,
      batch_count: batches.filter((b) => deptProgramIds.has(b.program_id)).length,
      course_count: courses.filter((c) => c.department_id === dept.id).length,
    };
  });

  return {
    kpis: {
      departments: departments.length,
      active_batches: batches.length,
      courses: courses.length,
      clubs: clubs.length,
    },
    department_summaries,
    recent_club_activities: activities.map((a) => ({
      id: a.id as string,
      title: a.title as string,
      activity_type: a.activity_type as string,
      activity_date: a.activity_date as string,
      student_user_id: a.student_user_id as string,
      club_id: (a.club_id as string | null) ?? null,
      club_name: a.club_id ? (clubMap.get(a.club_id as string) ?? null) : null,
      verified_by: (a.verified_by as string | null) ?? null,
      created_at: a.created_at as string,
    })),
  };
}

// ---------------------------------------------------------------------------
// Departments
// ---------------------------------------------------------------------------

export async function listDepartments(ctx: RequestContext): Promise<Department[]> {
  const { data, error } = await ctx.userClient
    .from('departments')
    .select('*')
    .order('code');
  if (error) throw mapDatabaseError(error);
  return (data ?? []) as Department[];
}

export async function getDepartmentById(
  ctx: RequestContext,
  id: string
): Promise<Department> {
  const { data, error } = await ctx.userClient
    .from('departments')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw mapDatabaseError(error);
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'Department not found.');
  return data as Department;
}

export async function createDepartment(
  ctx: RequestContext,
  input: { name: string; code: string; hod_user_id?: string | null }
): Promise<Department> {
  const { data, error } = await ctx.userClient
    .from('departments')
    .insert({
      tenant_id: ctx.tenantId,
      name: input.name,
      code: input.code,
      hod_user_id: input.hod_user_id ?? null,
    })
    .select('*')
    .single();
  if (error) throw mapDatabaseError(error);
  return data as Department;
}

export async function updateDepartment(
  ctx: RequestContext,
  id: string,
  input: { name?: string; code?: string; hod_user_id?: string | null }
): Promise<Department> {
  const { data, error } = await ctx.userClient
    .from('departments')
    .update(input)
    .eq('id', id)
    .select('*')
    .maybeSingle();
  if (error) throw mapDatabaseError(error);
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'Department not found.');
  return data as Department;
}

// ---------------------------------------------------------------------------
// Programs
// ---------------------------------------------------------------------------

export async function listPrograms(
  ctx: RequestContext,
  departmentId?: string
): Promise<Program[]> {
  let query = ctx.userClient.from('programs').select('*').order('name');
  if (departmentId) query = query.eq('department_id', departmentId);
  const { data, error } = await query;
  if (error) throw mapDatabaseError(error);
  return (data ?? []) as Program[];
}

export async function createProgram(
  ctx: RequestContext,
  input: {
    department_id: string;
    name: string;
    degree_type: string;
    duration_years: number;
  }
): Promise<Program> {
  const { data, error } = await ctx.userClient
    .from('programs')
    .insert({ tenant_id: ctx.tenantId, ...input })
    .select('*')
    .single();
  if (error) throw mapDatabaseError(error);
  return data as Program;
}

// ---------------------------------------------------------------------------
// Batches
// ---------------------------------------------------------------------------

export async function listBatches(
  ctx: RequestContext,
  programId?: string
): Promise<Batch[]> {
  let query = ctx.userClient.from('batches').select('*').order('name');
  if (programId) query = query.eq('program_id', programId);
  const { data, error } = await query;
  if (error) throw mapDatabaseError(error);
  return (data ?? []) as Batch[];
}

export async function createBatch(
  ctx: RequestContext,
  input: {
    program_id: string;
    name: string;
    academic_year: string;
    semester: number;
    section: string;
  }
): Promise<Batch> {
  const { data, error } = await ctx.userClient
    .from('batches')
    .insert({ tenant_id: ctx.tenantId, ...input })
    .select('*')
    .single();
  if (error) throw mapDatabaseError(error);
  return data as Batch;
}

// ---------------------------------------------------------------------------
// Courses
// ---------------------------------------------------------------------------

export async function listCourses(
  ctx: RequestContext,
  departmentId?: string
): Promise<Course[]> {
  let query = ctx.userClient.from('courses').select('*').order('code');
  if (departmentId) query = query.eq('department_id', departmentId);
  const { data, error } = await query;
  if (error) throw mapDatabaseError(error);
  return (data ?? []) as Course[];
}

export async function createCourse(
  ctx: RequestContext,
  input: {
    department_id: string;
    code: string;
    title: string;
    semester: number;
    credits: number;
  }
): Promise<Course> {
  const { data, error } = await ctx.userClient
    .from('courses')
    .insert({ tenant_id: ctx.tenantId, ...input })
    .select('*')
    .single();
  if (error) throw mapDatabaseError(error);
  return data as Course;
}

// ---------------------------------------------------------------------------
// Student Enrollments (Single & Bulk)
// ---------------------------------------------------------------------------

export async function listBatchEnrollments(
  ctx: RequestContext,
  batchId: string
): Promise<StudentEnrollment[]> {
  const { data, error } = await ctx.userClient
    .from('student_enrollments')
    .select('*')
    .eq('batch_id', batchId)
    .order('roll_number');
  if (error) throw mapDatabaseError(error);
  return (data ?? []) as StudentEnrollment[];
}

export async function createBatchEnrollments(
  ctx: RequestContext,
  batchId: string,
  items: Array<{ student_user_id: string; roll_number: string; cgpa?: number | null }>
): Promise<StudentEnrollment[]> {
  const rows = items.map((item) => ({
    tenant_id: ctx.tenantId,
    batch_id: batchId,
    student_user_id: item.student_user_id,
    roll_number: item.roll_number,
    cgpa: item.cgpa ?? null,
  }));

  const { data, error } = await ctx.userClient
    .from('student_enrollments')
    .insert(rows)
    .select('*');
  if (error) throw mapDatabaseError(error);
  return (data ?? []) as StudentEnrollment[];
}

// ---------------------------------------------------------------------------
// Academic Terms
// ---------------------------------------------------------------------------

export interface TermsListResponse {
  active_term: AcademicTerm | null;
  resolution_source: 'manual_override' | 'date_range' | 'none';
  terms: AcademicTerm[];
}

function resolveActiveTerm(terms: AcademicTerm[]): TermsListResponse {
  const manualOverride = terms.find((t) => t.is_active);
  if (manualOverride) {
    return {
      active_term: manualOverride,
      resolution_source: 'manual_override',
      terms,
    };
  }

  const today = todayIsoDate();
  const dateMatched = terms.find(
    (t) => t.start_date <= today && today <= t.end_date
  );
  if (dateMatched) {
    return {
      active_term: { ...dateMatched, is_active: true },
      resolution_source: 'date_range',
      terms: terms.map((t) =>
        t.id === dateMatched.id ? { ...t, is_active: true } : t
      ),
    };
  }

  return {
    active_term: null,
    resolution_source: 'none',
    terms,
  };
}

export async function listTerms(ctx: RequestContext): Promise<TermsListResponse> {
  const { data, error } = await ctx.userClient
    .from('academic_terms')
    .select('*')
    .order('start_date', { ascending: false });
  if (error) throw mapDatabaseError(error);
  return resolveActiveTerm((data ?? []) as AcademicTerm[]);
}

export async function createTerm(
  ctx: RequestContext,
  input: {
    name: string;
    start_date: string;
    end_date: string;
    is_active?: boolean;
  }
): Promise<AcademicTerm> {
  const shouldActivate = Boolean(input.is_active);

  if (shouldActivate) {
    const { error: clearErr } = await ctx.userClient
      .from('academic_terms')
      .update({ is_active: false })
      .eq('is_active', true);
    if (clearErr) throw mapDatabaseError(clearErr);
  }

  const { data, error } = await ctx.userClient
    .from('academic_terms')
    .insert({
      tenant_id: ctx.tenantId,
      name: input.name,
      start_date: input.start_date,
      end_date: input.end_date,
      is_active: shouldActivate,
    })
    .select('*')
    .single();
  if (error) throw mapDatabaseError(error);
  return data as AcademicTerm;
}

export async function activateTerm(
  ctx: RequestContext,
  termId: string
): Promise<AcademicTerm> {
  const { data: existing, error: checkErr } = await ctx.userClient
    .from('academic_terms')
    .select('id')
    .eq('id', termId)
    .maybeSingle();
  if (checkErr) throw mapDatabaseError(checkErr);
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Academic term not found.');

  const { error: clearErr } = await ctx.userClient
    .from('academic_terms')
    .update({ is_active: false })
    .eq('is_active', true)
    .neq('id', termId);
  if (clearErr) throw mapDatabaseError(clearErr);

  const { data, error } = await ctx.userClient
    .from('academic_terms')
    .update({ is_active: true })
    .eq('id', termId)
    .select('*')
    .single();
  if (error) throw mapDatabaseError(error);
  return data as AcademicTerm;
}

// ---------------------------------------------------------------------------
// Holidays
// ---------------------------------------------------------------------------

export async function listHolidays(
  ctx: RequestContext,
  termId?: string
): Promise<Holiday[]> {
  let query = ctx.userClient.from('holidays').select('*').order('holiday_date');
  if (termId) query = query.eq('term_id', termId);
  const { data, error } = await query;
  if (error) throw mapDatabaseError(error);
  return (data ?? []) as Holiday[];
}

export async function createHoliday(
  ctx: RequestContext,
  input: { term_id: string; holiday_date: string; title: string }
): Promise<Holiday> {
  const { data, error } = await ctx.userClient
    .from('holidays')
    .insert({ tenant_id: ctx.tenantId, ...input })
    .select('*')
    .single();
  if (error) throw mapDatabaseError(error);
  return data as Holiday;
}

export async function deleteHoliday(ctx: RequestContext, id: string): Promise<void> {
  const { data, error } = await ctx.userClient
    .from('holidays')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();
  if (error) throw mapDatabaseError(error);
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'Holiday not found.');
}
