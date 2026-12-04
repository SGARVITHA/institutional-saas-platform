import type { RequestContext } from '../../core/auth.js';
import { ApiError } from '../../core/errors.js';
import { mapDbError } from './dbErrors.js';
import {
  todayIso,
  type CreateCourseAssignmentInput,
  type ListAssignmentsQuery,
  type UpdateCourseAssignmentInput,
} from './facultyWorkflow.schemas.js';
import { lookupNames } from './people.lookup.js';

/**
 * Weekly teaching hours at or above which a faculty member is shown as
 * "Full load". A display threshold only; nothing is blocked by it.
 */
export const FULL_LOAD_WEEKLY_HOURS = 16;

export interface CourseAssignmentRow {
  id: string;
  tenant_id: string;
  faculty_id: string;
  course_code: string;
  course_title: string;
  section: string;
  academic_term: string;
  semester: number | null;
  weekly_hours: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CourseAssignmentDto {
  id: string;
  facultyId: string;
  facultyName: string;
  courseCode: string;
  courseTitle: string;
  section: string;
  academicTerm: string;
  semester: number | null;
  weeklyHours: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TeachingStaffDto {
  id: string;
  fullName: string;
  role: 'faculty' | 'hod';
  courseCount: number;
  weeklyHours: number;
  loadStatus: 'none' | 'balanced' | 'full';
  onLeaveToday: boolean;
}

const ASSIGNMENT_COLUMNS =
  'id, tenant_id, faculty_id, course_code, course_title, section, academic_term, semester, weekly_hours, notes, created_at, updated_at';

function toDto(row: CourseAssignmentRow, names: Map<string, string>): CourseAssignmentDto {
  return {
    id: row.id,
    facultyId: row.faculty_id,
    facultyName: names.get(row.faculty_id) ?? 'Former member',
    courseCode: row.course_code,
    courseTitle: row.course_title,
    section: row.section,
    academicTerm: row.academic_term,
    semester: row.semester,
    weeklyHours: row.weekly_hours,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function withNames(
  ctx: RequestContext,
  rows: CourseAssignmentRow[]
): Promise<CourseAssignmentDto[]> {
  const names = await lookupNames(
    ctx,
    rows.map((r) => r.faculty_id)
  );
  return rows.map((r) => toDto(r, names));
}

export function loadStatusFor(weeklyHours: number): TeachingStaffDto['loadStatus'] {
  if (weeklyHours <= 0) return 'none';
  return weeklyHours >= FULL_LOAD_WEEKLY_HOURS ? 'full' : 'balanced';
}

export async function listCourseAssignments(
  ctx: RequestContext,
  query: ListAssignmentsQuery
): Promise<{
  data: CourseAssignmentDto[];
  meta: { page: number; pageSize: number; total: number };
}> {
  const { scope, page, pageSize } = query;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let q = ctx.userClient
    .from('course_assignments')
    .select(ASSIGNMENT_COLUMNS, { count: 'exact' })
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null);

  if (scope === 'mine') {
    q = q.eq('faculty_id', ctx.userId);
  } else if (query.facultyId) {
    q = q.eq('faculty_id', query.facultyId);
  }
  if (query.academicTerm) q = q.eq('academic_term', query.academicTerm);

  const { data, error, count } = await q
    .order('academic_term', { ascending: false })
    .order('course_code', { ascending: true })
    .order('section', { ascending: true })
    .range(from, to);

  if (error) throw mapDbError(error);

  return {
    data: await withNames(ctx, (data ?? []) as CourseAssignmentRow[]),
    meta: { page, pageSize, total: count ?? 0 },
  };
}

export async function listTeachingStaff(
  ctx: RequestContext,
  academicTerm?: string
): Promise<TeachingStaffDto[]> {
  const today = todayIso();

  const [peopleRes, assignRes, leaveRes] = await Promise.all([
    ctx.userClient
      .from('people')
      .select('id, full_name, role')
      .in('role', ['faculty', 'hod'])
      .order('full_name', { ascending: true }),
    (() => {
      let q = ctx.userClient
        .from('course_assignments')
        .select('faculty_id, weekly_hours')
        .eq('tenant_id', ctx.tenantId)
        .is('deleted_at', null);
      if (academicTerm) q = q.eq('academic_term', academicTerm);
      return q;
    })(),
    ctx.userClient
      .from('faculty_leave_requests')
      .select('faculty_id')
      .eq('tenant_id', ctx.tenantId)
      .eq('status', 'approved')
      .is('deleted_at', null)
      .lte('start_date', today)
      .gte('end_date', today),
  ]);

  if (peopleRes.error) throw peopleRes.error;
  if (assignRes.error) throw mapDbError(assignRes.error);
  if (leaveRes.error) throw mapDbError(leaveRes.error);

  const load = new Map<string, { courses: number; hours: number }>();
  for (const a of (assignRes.data ?? []) as { faculty_id: string; weekly_hours: number }[]) {
    const cur = load.get(a.faculty_id) ?? { courses: 0, hours: 0 };
    cur.courses += 1;
    cur.hours += a.weekly_hours;
    load.set(a.faculty_id, cur);
  }
  const onLeave = new Set(
    ((leaveRes.data ?? []) as { faculty_id: string }[]).map((l) => l.faculty_id)
  );

  return (
    (peopleRes.data ?? []) as { id: string; full_name: string; role: 'faculty' | 'hod' }[]
  ).map((p) => {
    const l = load.get(p.id) ?? { courses: 0, hours: 0 };
    return {
      id: p.id,
      fullName: p.full_name,
      role: p.role,
      courseCount: l.courses,
      weeklyHours: l.hours,
      loadStatus: loadStatusFor(l.hours),
      onLeaveToday: onLeave.has(p.id),
    };
  });
}

export async function createCourseAssignment(
  ctx: RequestContext,
  input: CreateCourseAssignmentInput
): Promise<CourseAssignmentDto> {
  const { data, error } = await ctx.userClient
    .from('course_assignments')
    .insert({
      tenant_id: ctx.tenantId,
      created_by: ctx.userId,
      faculty_id: input.facultyId,
      course_code: input.courseCode,
      course_title: input.courseTitle,
      section: input.section,
      academic_term: input.academicTerm,
      semester: input.semester ?? null,
      weekly_hours: input.weeklyHours,
      notes: input.notes ?? null,
    })
    .select(ASSIGNMENT_COLUMNS)
    .single();

  if (error) throw mapDbError(error);
  const [dto] = await withNames(ctx, [data as CourseAssignmentRow]);
  return dto;
}

export async function updateCourseAssignment(
  ctx: RequestContext,
  id: string,
  input: UpdateCourseAssignmentInput
): Promise<CourseAssignmentDto> {
  const patch: Record<string, unknown> = {};
  if (input.facultyId !== undefined) patch.faculty_id = input.facultyId;
  if (input.courseTitle !== undefined) patch.course_title = input.courseTitle;
  if (input.section !== undefined) patch.section = input.section;
  if (input.academicTerm !== undefined) patch.academic_term = input.academicTerm;
  if (input.semester !== undefined) patch.semester = input.semester;
  if (input.weeklyHours !== undefined) patch.weekly_hours = input.weeklyHours;
  if (input.notes !== undefined) patch.notes = input.notes;

  const { data, error } = await ctx.userClient
    .from('course_assignments')
    .update(patch)
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .select(ASSIGNMENT_COLUMNS)
    .maybeSingle();

  if (error) throw mapDbError(error);
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'Course assignment not found.');
  const [dto] = await withNames(ctx, [data as CourseAssignmentRow]);
  return dto;
}

export async function removeCourseAssignment(
  ctx: RequestContext,
  id: string
): Promise<{ id: string }> {
  const { data, error } = await ctx.userClient
    .from('course_assignments')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .select('id')
    .maybeSingle();

  if (error) throw mapDbError(error);
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'Course assignment not found.');
  return { id: (data as { id: string }).id };
}
