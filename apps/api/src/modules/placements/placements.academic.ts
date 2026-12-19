import type { RequestContext } from '../../core/auth.js';
import type { StudentAcademicRecord } from './placements.eligibility.js';

export interface StudentProfileRow {
  id: string;
  user_id: string;
  enrollment_id?: string | null;
  roll_number: string | null;
  department: string | null;
  program: string | null;
  batch: string | null;
  graduation_year: number | null;
  cgpa: number | null;
  active_backlogs: number;
  academic_standing: 'good' | 'probation';
  skills: string[] | null;
  resume_url: string | null;
  linkedin_url: string | null;
  portfolio_url: string | null;
  phone: string | null;
}

interface EnrollmentRow {
  id: string;
  student_user_id: string;
  batch_id: string;
  roll_number: string;
  cgpa: number | null;
  created_at?: string;
}

interface BatchRow {
  id: string;
  program_id: string;
  name: string;
  academic_year: string;
  semester: number;
  section: string;
}

interface ProgramRow {
  id: string;
  department_id: string;
  name: string;
  degree_type: string;
  duration_years: number;
}

interface DepartmentRow {
  id: string;
  name: string;
  code: string;
}

interface PersonRow {
  id: string;
  full_name: string;
  role: string;
}

export interface ResolvedStudentAcademic extends StudentAcademicRecord {
  enrollmentId: string | null;
  academicSource: 'institutional_ops' | 'placement_profile';
  hasPlacementProfile: boolean;
  skills: string[];
  linkedinUrl: string | null;
  portfolioUrl: string | null;
  phone: string | null;
  email: string | null;
}

export interface AcademicCatalog {
  academicSource: 'institutional_ops' | 'placement_profile';
  departments: Array<{ code: string; name: string }>;
  programs: string[];
  batches: string[];
  graduationYears: number[];
}

export function isMissingAcademicRelation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: string }).code;
  return code === '42P01' || code === 'PGRST205';
}

export function parseGraduationYear(academicYear?: string | null, fallback?: number | null): number {
  if (fallback !== null && fallback !== undefined) return fallback;
  if (academicYear) {
    const match = academicYear.match(/(\d{4})\s*$/);
    if (match) return Number(match[1]);
  }
  return new Date().getFullYear();
}

export async function fetchPeopleNameMap(ctx: RequestContext): Promise<Map<string, string>> {
  const { data, error } = await ctx.userClient.from('people').select('id, full_name, role');
  if (error) throw error;
  return new Map(((data ?? []) as PersonRow[]).map((p) => [p.id, p.full_name]));
}

export async function fetchHodDepartmentScope(
  ctx: RequestContext
): Promise<{ deptIds: Set<string>; codes: Set<string>; names: Set<string> } | null> {
  if (ctx.role !== 'hod') return null;

  const { data, error } = await ctx.userClient
    .from('departments')
    .select('id, code, name')
    .eq('hod_user_id', ctx.userId);

  if (error) {
    if (isMissingAcademicRelation(error)) {
      return { deptIds: new Set(), codes: new Set(), names: new Set() };
    }
    throw error;
  }

  const rows = (data ?? []) as DepartmentRow[];
  return {
    deptIds: new Set(rows.map((d) => d.id)),
    codes: new Set(rows.map((d) => (d.code ?? '').trim().toLowerCase()).filter(Boolean)),
    names: new Set(rows.map((d) => (d.name ?? '').trim().toLowerCase()).filter(Boolean)),
  };
}

export async function fetchInstitutionalEnrollmentsMap(
  ctx: RequestContext,
  studentUserId?: string
): Promise<{
  opsDeployed: boolean;
  enrollments: Map<
    string,
    {
      enrollmentId: string;
      rollNumber: string;
      cgpa: number | null;
      batch: string;
      academicYear: string;
      program: string;
      department: string;
      semester: number;
    }
  >;
}> {
  const enrollmentQuery = ctx.userClient
    .from('student_enrollments')
    .select('id, student_user_id, batch_id, roll_number, cgpa, created_at');
  const { data: enrollmentsData, error: enrollmentsError } = studentUserId
    ? await enrollmentQuery.eq('student_user_id', studentUserId)
    : await enrollmentQuery;

  if (enrollmentsError) {
    if (isMissingAcademicRelation(enrollmentsError)) {
      return { opsDeployed: false, enrollments: new Map() };
    }
    throw enrollmentsError;
  }

  const enrollments = (enrollmentsData ?? []) as EnrollmentRow[];
  if (enrollments.length === 0) {
    return { opsDeployed: true, enrollments: new Map() };
  }

  const [batchesRes, programsRes, departmentsRes] = await Promise.all([
    ctx.userClient.from('batches').select('id, program_id, name, academic_year, semester, section'),
    ctx.userClient.from('programs').select('id, department_id, name, degree_type, duration_years'),
    ctx.userClient.from('departments').select('id, name, code'),
  ]);

  if (batchesRes.error) {
    if (isMissingAcademicRelation(batchesRes.error)) return { opsDeployed: false, enrollments: new Map() };
    throw batchesRes.error;
  }
  if (programsRes.error) {
    if (isMissingAcademicRelation(programsRes.error)) return { opsDeployed: false, enrollments: new Map() };
    throw programsRes.error;
  }
  if (departmentsRes.error) {
    if (isMissingAcademicRelation(departmentsRes.error)) return { opsDeployed: false, enrollments: new Map() };
    throw departmentsRes.error;
  }

  const batchMap = new Map(((batchesRes.data ?? []) as BatchRow[]).map((b) => [b.id, b]));
  const programMap = new Map(((programsRes.data ?? []) as ProgramRow[]).map((p) => [p.id, p]));
  const deptMap = new Map(((departmentsRes.data ?? []) as DepartmentRow[]).map((d) => [d.id, d]));

  const sorted = [...enrollments].sort((a, b) => {
    const semA = batchMap.get(a.batch_id)?.semester ?? 0;
    const semB = batchMap.get(b.batch_id)?.semester ?? 0;
    if (semB !== semA) return semB - semA;
    return String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''));
  });

  const resolved = new Map<
    string,
    {
      enrollmentId: string;
      rollNumber: string;
      cgpa: number | null;
      batch: string;
      academicYear: string;
      program: string;
      department: string;
      semester: number;
    }
  >();

  for (const enr of sorted) {
    if (resolved.has(enr.student_user_id)) continue;
    const batch = batchMap.get(enr.batch_id);
    const program = batch ? programMap.get(batch.program_id) : undefined;
    const dept = program ? deptMap.get(program.department_id) : undefined;
    resolved.set(enr.student_user_id, {
      enrollmentId: enr.id,
      rollNumber: enr.roll_number,
      cgpa: enr.cgpa !== null && enr.cgpa !== undefined ? Number(enr.cgpa) : null,
      batch: batch?.name || batch?.academic_year || 'General',
      academicYear: batch?.academic_year ?? '',
      program: program?.name || program?.degree_type || 'General',
      department: dept?.code?.trim() || dept?.name || 'General',
      semester: batch?.semester ?? 0,
    });
  }

  return { opsDeployed: true, enrollments: resolved };
}

export async function resolveStudentAcademicRecords(
  ctx: RequestContext,
  studentUserId?: string
): Promise<ResolvedStudentAcademic[]> {
  const profileQuery = ctx.userClient.from('placement_student_profiles').select('*');
  const [profilesRes, enrollmentResult, names, hodScope] = await Promise.all([
    studentUserId ? profileQuery.eq('user_id', studentUserId) : profileQuery.order('roll_number'),
    fetchInstitutionalEnrollmentsMap(ctx, studentUserId),
    fetchPeopleNameMap(ctx),
    fetchHodDepartmentScope(ctx),
  ]);

  if (profilesRes.error) throw profilesRes.error;

  let ownEmail: string | null = null;
  if (ctx.role === 'student' && studentUserId === ctx.userId) {
    const { data: ownProfile } = await ctx.userClient
      .from('profiles')
      .select('email')
      .eq('id', ctx.userId)
      .maybeSingle();
    ownEmail = (ownProfile as { email?: string } | null)?.email ?? null;
  }

  const profileByUser = new Map(
    ((profilesRes.data ?? []) as StudentProfileRow[]).map((p) => [p.user_id, p])
  );
  const allUserIds = Array.from(
    new Set([...profileByUser.keys(), ...enrollmentResult.enrollments.keys()])
  );

  const records: ResolvedStudentAcademic[] = [];
  for (const uid of allUserIds) {
    const profile = profileByUser.get(uid);
    const enrollment = enrollmentResult.enrollments.get(uid);
    const email = uid === ctx.userId ? ownEmail : null;

    if (enrollment) {
      records.push({
        userId: uid,
        enrollmentId: profile?.enrollment_id ?? enrollment.enrollmentId,
        academicSource: 'institutional_ops',
        hasPlacementProfile: Boolean(profile),
        fullName: names.get(uid) ?? 'Student',
        rollNumber: enrollment.rollNumber || profile?.roll_number || '',
        department: enrollment.department || profile?.department || 'General',
        program: enrollment.program || profile?.program || 'General',
        batch: enrollment.batch || profile?.batch || 'General',
        graduationYear: parseGraduationYear(enrollment.academicYear, profile?.graduation_year),
        cgpa:
          enrollment.cgpa ??
          (profile?.cgpa !== null && profile?.cgpa !== undefined ? Number(profile.cgpa) : 0),
        activeBacklogs: profile?.active_backlogs ?? 0,
        academicStanding: profile?.academic_standing ?? 'good',
        skills: profile?.skills ?? [],
        resumeUrl: profile?.resume_url ?? null,
        linkedinUrl: profile?.linkedin_url ?? null,
        portfolioUrl: profile?.portfolio_url ?? null,
        phone: profile?.phone ?? null,
        email,
      });
    } else if (profile) {
      records.push({
        userId: profile.user_id,
        enrollmentId: profile.enrollment_id ?? null,
        academicSource: 'placement_profile',
        hasPlacementProfile: true,
        fullName: names.get(uid) ?? 'Student',
        rollNumber: profile.roll_number ?? '',
        department: profile.department ?? 'General',
        program: profile.program ?? 'General',
        batch: profile.batch ?? 'General',
        graduationYear: profile.graduation_year ?? new Date().getFullYear(),
        cgpa: profile.cgpa !== null && profile.cgpa !== undefined ? Number(profile.cgpa) : 0,
        activeBacklogs: profile.active_backlogs,
        academicStanding: profile.academic_standing,
        skills: profile.skills ?? [],
        resumeUrl: profile.resume_url,
        linkedinUrl: profile.linkedin_url ?? null,
        portfolioUrl: profile.portfolio_url ?? null,
        phone: profile.phone ?? null,
        email,
      });
    }
  }

  const scoped = hodScope
    ? records.filter((r) => {
        const dep = r.department.trim().toLowerCase();
        return hodScope.codes.has(dep) || hodScope.names.has(dep);
      })
    : records;

  return scoped.sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
}

export async function getAcademicCatalog(ctx: RequestContext): Promise<AcademicCatalog> {
  const [deptsRes, progsRes, batchesRes, profilesRes] = await Promise.all([
    ctx.userClient.from('departments').select('id, name, code').order('name'),
    ctx.userClient.from('programs').select('id, department_id, name, degree_type, duration_years').order('name'),
    ctx.userClient.from('batches').select('id, program_id, name, academic_year, semester, section').order('name'),
    ctx.userClient
      .from('placement_student_profiles')
      .select('department, program, batch, graduation_year'),
  ]);

  const opsDeployed =
    !isMissingAcademicRelation(deptsRes.error) &&
    !isMissingAcademicRelation(progsRes.error) &&
    !isMissingAcademicRelation(batchesRes.error);

  if (deptsRes.error && !isMissingAcademicRelation(deptsRes.error)) throw deptsRes.error;
  if (progsRes.error && !isMissingAcademicRelation(progsRes.error)) throw progsRes.error;
  if (batchesRes.error && !isMissingAcademicRelation(batchesRes.error)) throw batchesRes.error;
  if (profilesRes.error) throw profilesRes.error;

  const deptMap = new Map<string, { code: string; name: string }>();
  const programSet = new Set<string>();
  const batchSet = new Set<string>();
  const gradYearSet = new Set<number>();

  if (opsDeployed) {
    for (const d of (deptsRes.data ?? []) as DepartmentRow[]) {
      const code = d.code?.trim() || d.name;
      deptMap.set(code, { code, name: d.name });
    }
    for (const p of (progsRes.data ?? []) as ProgramRow[]) {
      if (p.name?.trim()) programSet.add(p.name.trim());
    }
    for (const b of (batchesRes.data ?? []) as BatchRow[]) {
      const label = b.name?.trim() || b.academic_year?.trim();
      if (label) batchSet.add(label);
      const yr = parseGraduationYear(b.academic_year, null);
      if (yr >= 2000 && yr <= 2100) gradYearSet.add(yr);
    }
  }

  for (const row of (profilesRes.data ?? []) as Array<{
    department: string | null;
    program: string | null;
    batch: string | null;
    graduation_year: number | null;
  }>) {
    if (row.department?.trim() && !deptMap.has(row.department.trim())) {
      deptMap.set(row.department.trim(), { code: row.department.trim(), name: row.department.trim() });
    }
    if (row.program?.trim()) programSet.add(row.program.trim());
    if (row.batch?.trim()) batchSet.add(row.batch.trim());
    if (row.graduation_year) gradYearSet.add(row.graduation_year);
  }

  return {
    academicSource: opsDeployed && deptMap.size > 0 ? 'institutional_ops' : 'placement_profile',
    departments: Array.from(deptMap.values()).sort((a, b) => a.code.localeCompare(b.code)),
    programs: Array.from(programSet).sort(),
    batches: Array.from(batchSet).sort(),
    graduationYears: Array.from(gradYearSet).sort((a, b) => a - b),
  };
}
