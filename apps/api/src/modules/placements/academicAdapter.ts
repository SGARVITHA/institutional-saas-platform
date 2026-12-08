import type { RequestContext } from '../../core/auth.js';
import type { AcademicDataSource, StudentAcademicRecord } from './eligibility.js';

/**
 * Academic Student Adapter
 *
 * The Institutional Operations / Academic module tables (departments, programs,
 * batches, student_academic_profiles) are developed by another team and are not
 * yet present in `supabase/migrations`.
 *
 * This adapter:
 * 1. Always reads real student identities (`id`, `full_name`) from `public.people`
 *    (never from `public.profiles`) within the authenticated tenant.
 * 2. Attempts to read from `student_academic_profiles` if available in Postgres.
 * 3. Falls back cleanly to a deterministic synthetic adapter when academic tables
 *    are not deployed yet, surfacing `academicDataSource: 'synthetic_adapter'` so
 *    the UI clearly labels synthetic academic attributes.
 */

export interface AcademicCatalog {
  departments: string[];
  programs: string[];
  batches: string[];
  graduationYears: number[];
  academicDataSource: AcademicDataSource;
  dependencyNote: string;
}

const DEFAULT_DEPARTMENTS = ['CSE', 'IT', 'ECE', 'EEE', 'MECH', 'AIDS'];
const DEFAULT_PROGRAMS = ['B.E.', 'B.Tech', 'M.E.'];
const DEFAULT_BATCHES = ['2022-2026', '2023-2027', '2024-2028'];
const DEFAULT_GRAD_YEARS = [2026, 2027, 2028];

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function buildSyntheticAcademicRecord(
  studentId: string,
  fullName: string,
  indexHint: number
): StudentAcademicRecord {
  const seed = hashString(studentId) + indexHint;
  const department = DEFAULT_DEPARTMENTS[seed % DEFAULT_DEPARTMENTS.length];
  const program = department === 'IT' || department === 'AIDS' ? 'B.Tech' : 'B.E.';
  const batchIdx = seed % 2; // Graduating / pre-final cohorts
  const batch = DEFAULT_BATCHES[batchIdx];
  const graduationYear = DEFAULT_GRAD_YEARS[batchIdx];

  // Deterministic realistic synthetic CGPA between 6.40 and 9.40
  const cgpaRaw = 6.4 + ((seed % 31) / 10);
  const cgpa = Math.round(Math.min(9.6, cgpaRaw) * 100) / 100;

  // Roughly 15% of synthetic records have 1-2 active backlogs to demonstrate eligibility filtering
  const activeBacklogs = seed % 7 === 0 ? 1 : seed % 13 === 0 ? 2 : 0;

  const regSuffix = String(101 + (seed % 890)).padStart(3, '0');
  const yearPrefix = String(graduationYear - 4).slice(-2);
  const regNo = `${yearPrefix}${department}${regSuffix}`;

  return {
    studentId,
    fullName,
    regNo,
    department,
    program,
    batch,
    graduationYear,
    cgpa,
    activeBacklogs,
    academicDataSource: 'synthetic_adapter',
  };
}

function isMissingRelationError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: string }).code;
  const message = (err as { message?: string }).message ?? '';
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    message.includes('does not exist') ||
    message.includes('Could not find the table')
  );
}

export async function getTenantStudentsWithAcademics(ctx: RequestContext): Promise<{
  students: StudentAcademicRecord[];
  academicDataSource: AcademicDataSource;
}> {
  const { data: peopleRows, error: peopleErr } = await ctx.userClient
    .from('people')
    .select('id, full_name, role')
    .eq('tenant_id', ctx.tenantId)
    .eq('role', 'student')
    .order('full_name', { ascending: true });

  if (peopleErr) throw peopleErr;

  const studentsList = (peopleRows ?? []) as Array<{ id: string; full_name: string }>;
  if (studentsList.length === 0) {
    return { students: [], academicDataSource: 'synthetic_adapter' };
  }

  // Try optional academic table if another module has provisioned it
  const academicRes = await ctx.userClient
    .from('student_academic_profiles')
    .select('student_id, reg_no, department, program, batch, graduation_year, cgpa, active_backlogs')
    .eq('tenant_id', ctx.tenantId);

  if (!academicRes.error && Array.isArray(academicRes.data)) {
    const byId = new Map<string, Record<string, unknown>>();
    for (const row of academicRes.data as Array<Record<string, unknown>>) {
      byId.set(String(row.student_id), row);
    }

    const students = studentsList.map((person, idx) => {
      const acad = byId.get(person.id);
      if (!acad) {
        return buildSyntheticAcademicRecord(person.id, person.full_name, idx);
      }
      return {
        studentId: person.id,
        fullName: person.full_name,
        regNo: String(acad.reg_no ?? `STU-${idx + 1}`),
        department: String(acad.department ?? 'CSE'),
        program: String(acad.program ?? 'B.E.'),
        batch: String(acad.batch ?? '2022-2026'),
        graduationYear: Number(acad.graduation_year ?? 2026),
        cgpa: Number(acad.cgpa ?? 0),
        activeBacklogs: Number(acad.active_backlogs ?? 0),
        academicDataSource: 'academic_module' as const,
      };
    });

    const anyReal = students.some((s) => s.academicDataSource === 'academic_module');
    return {
      students,
      academicDataSource: anyReal ? 'academic_module' : 'synthetic_adapter',
    };
  }

  if (academicRes.error && !isMissingRelationError(academicRes.error)) {
    throw academicRes.error;
  }

  const students = studentsList.map((person, idx) =>
    buildSyntheticAcademicRecord(person.id, person.full_name, idx)
  );

  return {
    students,
    academicDataSource: 'synthetic_adapter',
  };
}

export async function getStudentAcademicById(
  ctx: RequestContext,
  studentId: string
): Promise<StudentAcademicRecord | null> {
  const { students } = await getTenantStudentsWithAcademics(ctx);
  return students.find((s) => s.studentId === studentId) ?? null;
}

export function getAcademicCatalog(
  students: StudentAcademicRecord[],
  academicDataSource: AcademicDataSource
): AcademicCatalog {
  const depts = new Set(DEFAULT_DEPARTMENTS);
  const progs = new Set(DEFAULT_PROGRAMS);
  const batches = new Set(DEFAULT_BATCHES);
  const years = new Set(DEFAULT_GRAD_YEARS);

  for (const s of students) {
    if (s.department) depts.add(s.department);
    if (s.program) progs.add(s.program);
    if (s.batch) batches.add(s.batch);
    if (s.graduationYear) years.add(s.graduationYear);
  }

  return {
    departments: Array.from(depts).sort(),
    programs: Array.from(progs).sort(),
    batches: Array.from(batches).sort(),
    graduationYears: Array.from(years).sort(),
    academicDataSource,
    dependencyNote:
      academicDataSource === 'synthetic_adapter'
        ? 'Academic fields (department, program, batch, CGPA, backlogs) are served via the temporary Academic Adapter because institutional academic tables are not yet deployed.'
        : 'Connected to institutional academic records.',
  };
}

export function getHodDepartmentScope(ctx: RequestContext): string | null {
  // Until HOD-to-department assignment exists in core/academic schema,
  // return null (or match CSE for demo HOD oversight when academic module connects).
  void ctx;
  return null;
}
