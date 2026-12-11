import type { z } from 'zod';
import { audit } from '../../core/audit.js';
import type { RequestContext } from '../../core/auth.js';
import { ApiError } from '../../core/errors.js';
import {
  evaluateEligibility,
  type EligibilityRuleRecord,
  type StudentAcademicRecord,
} from './placements.eligibility.js';
import type {
  applyDriveSchema,
  createCompanySchema,
  createDriveSchema,
  issueOfferSchema,
  scheduleInterviewSchema,
  updateApplicationStageSchema,
  updateCompanySchema,
  updateDriveSchema,
  updateInterviewSchema,
  updateOfferSchema,
  updateOfferStatusSchema,
  upsertStudentProfileSchema,
} from './placements.schemas.js';

interface CompanyRow {
  id: string;
  tenant_id: string;
  name: string;
  industry: string;
  location: string;
  website: string | null;
  tier: 'dream' | 'super_dream' | 'core' | 'standard';
  package_range_lpa: string | null;
  contact_name: string;
  contact_email: string;
  contact_phone: string | null;
  status: 'active' | 'inactive' | 'blacklisted';
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface DriveRow {
  id: string;
  tenant_id: string;
  company_id: string;
  title: string;
  role_title: string;
  employment_type: 'full_time' | 'internship' | 'internship_ppo';
  job_description: string;
  work_location: string;
  ctc_lpa: number;
  stipend_monthly: number | null;
  openings_count: number;
  application_deadline: string;
  drive_date: string | null;
  status: 'draft' | 'open' | 'closed' | 'completed' | 'cancelled';
  created_at: string;
  updated_at: string;
}

interface RuleRow {
  id: string;
  drive_id: string;
  min_cgpa: number;
  max_active_backlogs: number;
  allowed_departments: string[];
  allowed_programs: string[];
  allowed_batches: string[];
  allowed_graduation_years: number[];
  allow_already_placed: boolean;
  additional_requirements: string | null;
}

interface StudentProfileRow {
  id: string;
  user_id: string;
  roll_number: string;
  department: string;
  program: string;
  batch: string;
  graduation_year: number;
  cgpa: number;
  active_backlogs: number;
  academic_standing: 'good' | 'probation';
  resume_url: string | null;
}

interface ApplicationRow {
  id: string;
  drive_id: string;
  student_user_id: string;
  stage: 'applied' | 'shortlisted' | 'assessment' | 'interview' | 'selected' | 'rejected' | 'withdrawn';
  resume_url: string | null;
  cover_note: string | null;
  officer_notes: string | null;
  applied_at: string;
  withdrawn_at: string | null;
  updated_at: string;
}

interface InterviewRow {
  id: string;
  application_id: string;
  round_number: number;
  round_name: string;
  mode: 'online' | 'in_person' | 'phone';
  scheduled_at: string;
  duration_minutes: number;
  location_or_link: string | null;
  interviewer_name: string | null;
  result: 'scheduled' | 'passed' | 'failed' | 'no_show' | 'rescheduled';
  score: number | null;
  feedback: string | null;
  created_at: string;
  updated_at: string;
}

interface OfferRow {
  id: string;
  application_id: string;
  drive_id: string;
  company_id: string;
  student_user_id: string;
  offered_role: string;
  package_ctc_lpa: number;
  joining_date: string | null;
  offer_deadline: string | null;
  offer_reference: string | null;
  status: 'pending' | 'accepted' | 'declined' | 'expired' | 'revoked';
  notes: string | null;
  issued_at: string;
  responded_at: string | null;
  updated_at: string;
}

interface PersonRow {
  id: string;
  full_name: string;
  role: string;
}

function mapCompany(row: CompanyRow) {
  return {
    id: row.id,
    name: row.name,
    industry: row.industry,
    location: row.location,
    website: row.website,
    tier: row.tier,
    packageRangeLpa: row.package_range_lpa,
    contactName: row.contact_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    status: row.status,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRule(row?: RuleRow): EligibilityRuleRecord {
  if (!row) {
    return {
      minCgpa: 0,
      maxActiveBacklogs: 0,
      allowedDepartments: [],
      allowedPrograms: [],
      allowedBatches: [],
      allowedGraduationYears: [],
      allowAlreadyPlaced: false,
      additionalRequirements: null,
    };
  }
  return {
    minCgpa: Number(row.min_cgpa),
    maxActiveBacklogs: row.max_active_backlogs,
    allowedDepartments: row.allowed_departments ?? [],
    allowedPrograms: row.allowed_programs ?? [],
    allowedBatches: row.allowed_batches ?? [],
    allowedGraduationYears: row.allowed_graduation_years ?? [],
    allowAlreadyPlaced: row.allow_already_placed,
    additionalRequirements: row.additional_requirements,
  };
}

function mapDrive(row: DriveRow, rule?: RuleRow, companyName?: string) {
  return {
    id: row.id,
    companyId: row.company_id,
    companyName: companyName ?? null,
    title: row.title,
    roleTitle: row.role_title,
    employmentType: row.employment_type,
    jobDescription: row.job_description,
    workLocation: row.work_location,
    ctcLpa: Number(row.ctc_lpa),
    stipendMonthly: row.stipend_monthly !== null ? Number(row.stipend_monthly) : null,
    openingsCount: row.openings_count,
    applicationDeadline: row.application_deadline,
    driveDate: row.drive_date,
    status: row.status,
    eligibility: mapRule(rule),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapStudentProfile(row: StudentProfileRow, fullName?: string): StudentAcademicRecord {
  return {
    userId: row.user_id,
    fullName: fullName ?? 'Student',
    rollNumber: row.roll_number,
    department: row.department,
    program: row.program,
    batch: row.batch,
    graduationYear: row.graduation_year,
    cgpa: Number(row.cgpa),
    activeBacklogs: row.active_backlogs,
    academicStanding: row.academic_standing,
    resumeUrl: row.resume_url,
  };
}

function mapInterview(row: InterviewRow) {
  return {
    id: row.id,
    applicationId: row.application_id,
    roundNumber: row.round_number,
    roundName: row.round_name,
    mode: row.mode,
    scheduledAt: row.scheduled_at,
    durationMinutes: row.duration_minutes,
    locationOrLink: row.location_or_link,
    interviewerName: row.interviewer_name,
    result: row.result,
    score: row.score !== null ? Number(row.score) : null,
    feedback: row.feedback,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapOffer(row: OfferRow) {
  return {
    id: row.id,
    applicationId: row.application_id,
    driveId: row.drive_id,
    companyId: row.company_id,
    studentUserId: row.student_user_id,
    offeredRole: row.offered_role,
    packageCtcLpa: Number(row.package_ctc_lpa),
    joiningDate: row.joining_date,
    offerDeadline: row.offer_deadline,
    offerReference: row.offer_reference,
    status: row.status,
    notes: row.notes,
    issuedAt: row.issued_at,
    respondedAt: row.responded_at,
    updatedAt: row.updated_at,
  };
}

async function fetchPeopleNameMap(ctx: RequestContext): Promise<Map<string, string>> {
  const { data, error } = await ctx.userClient
    .from('people')
    .select('id, full_name, role');
  if (error) throw error;
  return new Map(((data ?? []) as PersonRow[]).map((p) => [p.id, p.full_name]));
}

export async function listCompanies(ctx: RequestContext) {
  const { data, error } = await ctx.userClient
    .from('placement_companies')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as CompanyRow[]).map(mapCompany);
}

export async function createCompany(
  ctx: RequestContext,
  input: z.infer<typeof createCompanySchema>
) {
  const { data, error } = await ctx.userClient
    .from('placement_companies')
    .insert({
      name: input.name,
      industry: input.industry,
      location: input.location,
      website: input.website || null,
      tier: input.tier,
      package_range_lpa: input.packageRangeLpa || null,
      contact_name: input.contactName,
      contact_email: input.contactEmail,
      contact_phone: input.contactPhone || null,
      status: input.status,
      notes: input.notes || null,
      created_by: ctx.userId,
    })
    .select('*')
    .single();
  if (error) throw error;

  await audit(ctx, 'placement.company_created', 'placement_company', data.id, {
    name: data.name,
  });
  return mapCompany(data as CompanyRow);
}

export async function updateCompany(
  ctx: RequestContext,
  companyId: string,
  input: z.infer<typeof updateCompanySchema>
) {
  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.industry !== undefined) patch.industry = input.industry;
  if (input.location !== undefined) patch.location = input.location;
  if (input.website !== undefined) patch.website = input.website || null;
  if (input.tier !== undefined) patch.tier = input.tier;
  if (input.packageRangeLpa !== undefined) patch.package_range_lpa = input.packageRangeLpa || null;
  if (input.contactName !== undefined) patch.contact_name = input.contactName;
  if (input.contactEmail !== undefined) patch.contact_email = input.contactEmail;
  if (input.contactPhone !== undefined) patch.contact_phone = input.contactPhone || null;
  if (input.status !== undefined) patch.status = input.status;
  if (input.notes !== undefined) patch.notes = input.notes || null;

  const { data, error } = await ctx.userClient
    .from('placement_companies')
    .update(patch)
    .eq('id', companyId)
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'Company not found.');

  await audit(ctx, 'placement.company_updated', 'placement_company', companyId);
  return mapCompany(data as CompanyRow);
}

export async function listDrives(ctx: RequestContext) {
  const [drivesRes, rulesRes, companiesRes] = await Promise.all([
    ctx.userClient.from('placement_drives').select('*').order('created_at', { ascending: false }),
    ctx.userClient.from('placement_eligibility_rules').select('*'),
    ctx.userClient.from('placement_companies').select('id, name'),
  ]);

  if (drivesRes.error) throw drivesRes.error;
  if (rulesRes.error) throw rulesRes.error;
  if (companiesRes.error) throw companiesRes.error;

  const ruleMap = new Map(((rulesRes.data ?? []) as RuleRow[]).map((r) => [r.drive_id, r]));
  const companyMap = new Map(
    ((companiesRes.data ?? []) as Array<{ id: string; name: string }>).map((c) => [c.id, c.name])
  );

  const drives = ((drivesRes.data ?? []) as DriveRow[]).map((d) =>
    mapDrive(d, ruleMap.get(d.id), companyMap.get(d.company_id))
  );

  if (ctx.role === 'student') {
    const [profileRes, offersRes] = await Promise.all([
      ctx.userClient
        .from('placement_student_profiles')
        .select('*')
        .eq('user_id', ctx.userId)
        .maybeSingle(),
      ctx.userClient
        .from('placement_offers')
        .select('id, status')
        .eq('student_user_id', ctx.userId),
    ]);
    if (profileRes.error) throw profileRes.error;
    if (offersRes.error) throw offersRes.error;

    const studentProfile = profileRes.data
      ? mapStudentProfile(profileRes.data as StudentProfileRow)
      : null;
    const isPlaced = ((offersRes.data ?? []) as Array<{ status: string }>).some(
      (o) => o.status === 'accepted'
    );

    return drives.map((drive) => ({
      ...drive,
      eligibilityEvaluation: studentProfile
        ? evaluateEligibility(studentProfile, drive.eligibility, isPlaced)
        : {
            eligible: false,
            reasons: ['Placement academic profile not configured yet. Contact Placement Cell.'],
            details: [],
          },
    }));
  }

  return drives;
}

export async function createDrive(
  ctx: RequestContext,
  input: z.infer<typeof createDriveSchema>
) {
  const { data: drive, error: driveError } = await ctx.userClient
    .from('placement_drives')
    .insert({
      company_id: input.companyId,
      title: input.title,
      role_title: input.roleTitle,
      employment_type: input.employmentType,
      job_description: input.jobDescription,
      work_location: input.workLocation,
      ctc_lpa: input.ctcLpa,
      stipend_monthly: input.stipendMonthly ?? null,
      openings_count: input.openingsCount,
      application_deadline: input.applicationDeadline,
      drive_date: input.driveDate ?? null,
      status: input.status,
      created_by: ctx.userId,
    })
    .select('*')
    .single();
  if (driveError) throw driveError;

  const { data: rule, error: ruleError } = await ctx.userClient
    .from('placement_eligibility_rules')
    .insert({
      drive_id: drive.id,
      min_cgpa: input.eligibility.minCgpa,
      max_active_backlogs: input.eligibility.maxActiveBacklogs,
      allowed_departments: input.eligibility.allowedDepartments,
      allowed_programs: input.eligibility.allowedPrograms,
      allowed_batches: input.eligibility.allowedBatches,
      allowed_graduation_years: input.eligibility.allowedGraduationYears,
      allow_already_placed: input.eligibility.allowAlreadyPlaced,
      additional_requirements: input.eligibility.additionalRequirements || null,
      created_by: ctx.userId,
    })
    .select('*')
    .single();
  if (ruleError) throw ruleError;

  await audit(ctx, 'placement.drive_created', 'placement_drive', drive.id, {
    title: drive.title,
  });
  return mapDrive(drive as DriveRow, rule as RuleRow);
}

export async function updateDrive(
  ctx: RequestContext,
  driveId: string,
  input: z.infer<typeof updateDriveSchema>
) {
  const patch: Record<string, unknown> = {};
  if (input.companyId !== undefined) patch.company_id = input.companyId;
  if (input.title !== undefined) patch.title = input.title;
  if (input.roleTitle !== undefined) patch.role_title = input.roleTitle;
  if (input.employmentType !== undefined) patch.employment_type = input.employmentType;
  if (input.jobDescription !== undefined) patch.job_description = input.jobDescription;
  if (input.workLocation !== undefined) patch.work_location = input.workLocation;
  if (input.ctcLpa !== undefined) patch.ctc_lpa = input.ctcLpa;
  if (input.stipendMonthly !== undefined) patch.stipend_monthly = input.stipendMonthly;
  if (input.openingsCount !== undefined) patch.openings_count = input.openingsCount;
  if (input.applicationDeadline !== undefined) patch.application_deadline = input.applicationDeadline;
  if (input.driveDate !== undefined) patch.drive_date = input.driveDate;
  if (input.status !== undefined) patch.status = input.status;

  let updatedDrive: DriveRow | null = null;
  if (Object.keys(patch).length > 0) {
    const { data, error } = await ctx.userClient
      .from('placement_drives')
      .update(patch)
      .eq('id', driveId)
      .select('*')
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ApiError(404, 'NOT_FOUND', 'Placement drive not found.');
    updatedDrive = data as DriveRow;
  } else {
    const { data, error } = await ctx.userClient
      .from('placement_drives')
      .select('*')
      .eq('id', driveId)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ApiError(404, 'NOT_FOUND', 'Placement drive not found.');
    updatedDrive = data as DriveRow;
  }

  let updatedRule: RuleRow | undefined;
  if (input.eligibility) {
    const { data: rule, error: ruleErr } = await ctx.userClient
      .from('placement_eligibility_rules')
      .upsert(
        {
          drive_id: driveId,
          min_cgpa: input.eligibility.minCgpa,
          max_active_backlogs: input.eligibility.maxActiveBacklogs,
          allowed_departments: input.eligibility.allowedDepartments,
          allowed_programs: input.eligibility.allowedPrograms,
          allowed_batches: input.eligibility.allowedBatches,
          allowed_graduation_years: input.eligibility.allowedGraduationYears,
          allow_already_placed: input.eligibility.allowAlreadyPlaced,
          additional_requirements: input.eligibility.additionalRequirements || null,
        },
        { onConflict: 'drive_id' }
      )
      .select('*')
      .single();
    if (ruleErr) throw ruleErr;
    updatedRule = rule as RuleRow;
  } else {
    const { data: rule } = await ctx.userClient
      .from('placement_eligibility_rules')
      .select('*')
      .eq('drive_id', driveId)
      .maybeSingle();
    updatedRule = (rule as RuleRow | null) ?? undefined;
  }

  await audit(ctx, 'placement.drive_updated', 'placement_drive', driveId);
  return mapDrive(updatedDrive, updatedRule);
}

export async function getDriveEligibilityPool(ctx: RequestContext, driveId: string) {
  const [driveRes, ruleRes, profilesRes, offersRes, names] = await Promise.all([
    ctx.userClient.from('placement_drives').select('id, title').eq('id', driveId).maybeSingle(),
    ctx.userClient.from('placement_eligibility_rules').select('*').eq('drive_id', driveId).maybeSingle(),
    ctx.userClient.from('placement_student_profiles').select('*').order('roll_number'),
    ctx.userClient.from('placement_offers').select('student_user_id, status'),
    fetchPeopleNameMap(ctx),
  ]);

  if (driveRes.error) throw driveRes.error;
  if (!driveRes.data) throw new ApiError(404, 'NOT_FOUND', 'Placement drive not found.');
  if (ruleRes.error) throw ruleRes.error;
  if (profilesRes.error) throw profilesRes.error;
  if (offersRes.error) throw offersRes.error;

  const rule = mapRule((ruleRes.data as RuleRow | null) ?? undefined);
  const placedUserIds = new Set(
    ((offersRes.data ?? []) as Array<{ student_user_id: string; status: string }>)
      .filter((o) => o.status === 'accepted')
      .map((o) => o.student_user_id)
  );

  return ((profilesRes.data ?? []) as StudentProfileRow[]).map((row) => {
    const student = mapStudentProfile(row, names.get(row.user_id));
    const evaluation = evaluateEligibility(student, rule, placedUserIds.has(row.user_id));
    return { student, evaluation };
  });
}

export async function listStudentProfiles(ctx: RequestContext) {
  const [profilesRes, names] = await Promise.all([
    ctx.userClient.from('placement_student_profiles').select('*').order('roll_number'),
    fetchPeopleNameMap(ctx),
  ]);
  if (profilesRes.error) throw profilesRes.error;
  return ((profilesRes.data ?? []) as StudentProfileRow[]).map((row) =>
    mapStudentProfile(row, names.get(row.user_id))
  );
}

export async function upsertStudentProfile(
  ctx: RequestContext,
  userId: string,
  input: z.infer<typeof upsertStudentProfileSchema>
) {
  const { data, error } = await ctx.userClient
    .from('placement_student_profiles')
    .upsert(
      {
        user_id: userId,
        roll_number: input.rollNumber,
        department: input.department,
        program: input.program,
        batch: input.batch,
        graduation_year: input.graduationYear,
        cgpa: input.cgpa,
        active_backlogs: input.activeBacklogs,
        academic_standing: input.academicStanding,
        resume_url: input.resumeUrl || null,
        created_by: ctx.userId,
      },
      { onConflict: 'tenant_id,user_id' }
    )
    .select('*')
    .single();
  if (error) throw error;
  const names = await fetchPeopleNameMap(ctx);
  return mapStudentProfile(data as StudentProfileRow, names.get(userId));
}

export async function updateOwnResume(ctx: RequestContext, resumeUrl: string) {
  const { data, error } = await ctx.userClient
    .from('placement_student_profiles')
    .update({ resume_url: resumeUrl || null })
    .eq('user_id', ctx.userId)
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    throw new ApiError(
      404,
      'PROFILE_NOT_FOUND',
      'Placement academic profile not initialized. Contact Placement Officer.'
    );
  }
  const names = await fetchPeopleNameMap(ctx);
  return mapStudentProfile(data as StudentProfileRow, names.get(ctx.userId));
}

export async function applyToDrive(
  ctx: RequestContext,
  driveId: string,
  input: z.infer<typeof applyDriveSchema>
) {
  const [driveRes, ruleRes, profileRes, existingRes, offersRes] = await Promise.all([
    ctx.userClient.from('placement_drives').select('*').eq('id', driveId).maybeSingle(),
    ctx.userClient.from('placement_eligibility_rules').select('*').eq('drive_id', driveId).maybeSingle(),
    ctx.userClient
      .from('placement_student_profiles')
      .select('*')
      .eq('user_id', ctx.userId)
      .maybeSingle(),
    ctx.userClient
      .from('placement_applications')
      .select('*')
      .eq('drive_id', driveId)
      .eq('student_user_id', ctx.userId)
      .neq('stage', 'withdrawn')
      .maybeSingle(),
    ctx.userClient
      .from('placement_offers')
      .select('status')
      .eq('student_user_id', ctx.userId),
  ]);

  if (driveRes.error) throw driveRes.error;
  if (!driveRes.data) throw new ApiError(404, 'NOT_FOUND', 'Placement drive not found.');
  const drive = driveRes.data as DriveRow;

  if (drive.status !== 'open' || new Date(drive.application_deadline).getTime() < Date.now()) {
    throw new ApiError(422, 'DRIVE_CLOSED', 'Applications are closed for this drive.');
  }

  if (profileRes.error) throw profileRes.error;
  if (!profileRes.data) {
    throw new ApiError(
      422,
      'PROFILE_REQUIRED',
      'Your academic placement profile is not configured yet. Contact the Placement Cell.'
    );
  }

  if (existingRes.error) throw existingRes.error;
  if (existingRes.data && existingRes.data.stage !== 'withdrawn') {
    throw new ApiError(409, 'DUPLICATE_APPLICATION', 'You have already applied to this drive.');
  }

  if (offersRes.error) throw offersRes.error;
  const isPlaced = ((offersRes.data ?? []) as Array<{ status: string }>).some(
    (o) => o.status === 'accepted'
  );
  const student = mapStudentProfile(profileRes.data as StudentProfileRow);
  const rule = mapRule((ruleRes.data as RuleRow | null) ?? undefined);
  const evaluation = evaluateEligibility(student, rule, isPlaced);

  if (!evaluation.eligible) {
    throw new ApiError(422, 'NOT_ELIGIBLE', evaluation.reasons[0] ?? 'Eligibility criteria not met.', {
      reasons: evaluation.reasons,
    });
  }

  const { data: created, error: insertError } = await ctx.userClient
    .from('placement_applications')
    .insert({
      drive_id: driveId,
      student_user_id: ctx.userId,
      stage: 'applied',
      resume_url: input.resumeUrl || student.resumeUrl || null,
      cover_note: input.coverNote || null,
    })
    .select('*')
    .single();
  if (insertError) throw insertError;

  await audit(ctx, 'placement.application_submitted', 'placement_application', created.id, {
    driveId,
  });
  return created;
}

export async function withdrawApplication(ctx: RequestContext, applicationId: string) {
  const { data: app, error: fetchError } = await ctx.userClient
    .from('placement_applications')
    .select('*')
    .eq('id', applicationId)
    .maybeSingle();
  if (fetchError) throw fetchError;
  if (!app) throw new ApiError(404, 'NOT_FOUND', 'Application not found.');
  if (app.student_user_id !== ctx.userId) {
    throw new ApiError(403, 'FORBIDDEN', 'Students can only withdraw their own applications.');
  }
  if (app.stage !== 'applied' && app.stage !== 'shortlisted') {
    throw new ApiError(
      422,
      'WITHDRAW_NOT_ALLOWED',
      'Applications cannot be withdrawn after assessment or interview stage.'
    );
  }

  const { data, error } = await ctx.userClient
    .from('placement_applications')
    .update({ stage: 'withdrawn', withdrawn_at: new Date().toISOString() })
    .eq('id', applicationId)
    .select('*')
    .single();
  if (error) throw error;

  await audit(ctx, 'placement.application_withdrawn', 'placement_application', applicationId);
  return data;
}

export async function listApplications(ctx: RequestContext) {
  const [appsRes, interviewsRes, profilesRes, drivesRes, companiesRes, offersRes, names] =
    await Promise.all([
      ctx.userClient
        .from('placement_applications')
        .select('*')
        .order('applied_at', { ascending: false }),
      ctx.userClient.from('placement_interviews').select('*').order('round_number'),
      ctx.userClient.from('placement_student_profiles').select('*'),
      ctx.userClient.from('placement_drives').select('id, title, role_title, ctc_lpa, company_id'),
      ctx.userClient.from('placement_companies').select('id, name'),
      ctx.userClient.from('placement_offers').select('*'),
      fetchPeopleNameMap(ctx),
    ]);

  if (appsRes.error) throw appsRes.error;
  if (interviewsRes.error) throw interviewsRes.error;
  if (profilesRes.error) throw profilesRes.error;
  if (drivesRes.error) throw drivesRes.error;
  if (companiesRes.error) throw companiesRes.error;
  if (offersRes.error) throw offersRes.error;

  const profileMap = new Map(
    ((profilesRes.data ?? []) as StudentProfileRow[]).map((p) => [p.user_id, p])
  );
  const driveMap = new Map(
    ((drivesRes.data ?? []) as Array<{
      id: string;
      title: string;
      role_title: string;
      ctc_lpa: number;
      company_id: string;
    }>).map((d) => [d.id, d])
  );
  const companyMap = new Map(
    ((companiesRes.data ?? []) as Array<{ id: string; name: string }>).map((c) => [c.id, c.name])
  );
  const interviewsByApp = new Map<string, ReturnType<typeof mapInterview>[]>();
  for (const row of (interviewsRes.data ?? []) as InterviewRow[]) {
    const list = interviewsByApp.get(row.application_id) ?? [];
    list.push(mapInterview(row));
    interviewsByApp.set(row.application_id, list);
  }
  const offerByApp = new Map(
    ((offersRes.data ?? []) as OfferRow[]).map((o) => [o.application_id, mapOffer(o)])
  );

  return ((appsRes.data ?? []) as ApplicationRow[]).map((app) => {
    const profile = profileMap.get(app.student_user_id);
    const drive = driveMap.get(app.drive_id);
    return {
      id: app.id,
      driveId: app.drive_id,
      driveTitle: drive?.title ?? null,
      roleTitle: drive?.role_title ?? null,
      ctcLpa: drive ? Number(drive.ctc_lpa) : null,
      companyName: drive ? companyMap.get(drive.company_id) ?? null : null,
      studentUserId: app.student_user_id,
      studentName: names.get(app.student_user_id) ?? 'Student',
      rollNumber: profile?.roll_number ?? null,
      department: profile?.department ?? null,
      program: profile?.program ?? null,
      cgpa: profile ? Number(profile.cgpa) : null,
      stage: app.stage,
      resumeUrl: app.resume_url,
      coverNote: app.cover_note,
      officerNotes: app.officer_notes,
      appliedAt: app.applied_at,
      withdrawnAt: app.withdrawn_at,
      updatedAt: app.updated_at,
      interviews: interviewsByApp.get(app.id) ?? [],
      offer: offerByApp.get(app.id) ?? null,
    };
  });
}

export async function updateApplicationStage(
  ctx: RequestContext,
  applicationId: string,
  input: z.infer<typeof updateApplicationStageSchema>
) {
  const { data: existing, error: fetchError } = await ctx.userClient
    .from('placement_applications')
    .select('id, stage')
    .eq('id', applicationId)
    .maybeSingle();
  if (fetchError) throw fetchError;
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Application not found.');
  if (existing.stage === 'withdrawn') {
    throw new ApiError(422, 'ALREADY_WITHDRAWN', 'Cannot update a withdrawn application.');
  }

  const patch: Record<string, unknown> = { stage: input.stage, updated_by: ctx.userId };
  if (input.officerNotes !== undefined) patch.officer_notes = input.officerNotes;

  const { data, error } = await ctx.userClient
    .from('placement_applications')
    .update(patch)
    .eq('id', applicationId)
    .select('*')
    .single();
  if (error) throw error;

  await audit(ctx, 'placement.application_stage_updated', 'placement_application', applicationId, {
    stage: input.stage,
  });
  return data;
}

export async function scheduleInterview(
  ctx: RequestContext,
  applicationId: string,
  input: z.infer<typeof scheduleInterviewSchema>
) {
  const { data: app, error: appError } = await ctx.userClient
    .from('placement_applications')
    .select('id, stage')
    .eq('id', applicationId)
    .maybeSingle();
  if (appError) throw appError;
  if (!app) throw new ApiError(404, 'NOT_FOUND', 'Application not found.');
  if (app.stage === 'withdrawn' || app.stage === 'rejected') {
    throw new ApiError(422, 'INVALID_STAGE', 'Cannot schedule interview for closed application.');
  }

  const { data: interview, error: intError } = await ctx.userClient
    .from('placement_interviews')
    .insert({
      application_id: applicationId,
      round_number: input.roundNumber,
      round_name: input.roundName,
      mode: input.mode,
      scheduled_at: input.scheduledAt,
      duration_minutes: input.durationMinutes,
      location_or_link: input.locationOrLink || null,
      interviewer_name: input.interviewerName || null,
      result: 'scheduled',
      created_by: ctx.userId,
    })
    .select('*')
    .single();
  if (intError) throw intError;

  if (app.stage === 'applied' || app.stage === 'shortlisted' || app.stage === 'assessment') {
    await ctx.userClient
      .from('placement_applications')
      .update({ stage: 'interview', updated_by: ctx.userId })
      .eq('id', applicationId);
  }

  await audit(ctx, 'placement.interview_scheduled', 'placement_interview', interview.id, {
    applicationId,
    roundName: input.roundName,
  });
  return mapInterview(interview as InterviewRow);
}

export async function updateInterview(
  ctx: RequestContext,
  interviewId: string,
  input: z.infer<typeof updateInterviewSchema>
) {
  const patch: Record<string, unknown> = {};
  if (input.roundNumber !== undefined) patch.round_number = input.roundNumber;
  if (input.roundName !== undefined) patch.round_name = input.roundName;
  if (input.mode !== undefined) patch.mode = input.mode;
  if (input.scheduledAt !== undefined) patch.scheduled_at = input.scheduledAt;
  if (input.durationMinutes !== undefined) patch.duration_minutes = input.durationMinutes;
  if (input.locationOrLink !== undefined) patch.location_or_link = input.locationOrLink || null;
  if (input.interviewerName !== undefined) patch.interviewer_name = input.interviewerName || null;
  if (input.result !== undefined) patch.result = input.result;
  if (input.score !== undefined) patch.score = input.score;
  if (input.feedback !== undefined) patch.feedback = input.feedback || null;

  const { data, error } = await ctx.userClient
    .from('placement_interviews')
    .update(patch)
    .eq('id', interviewId)
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'Interview not found.');

  await audit(ctx, 'placement.interview_updated', 'placement_interview', interviewId, {
    result: input.result,
  });
  return mapInterview(data as InterviewRow);
}

export async function listOffers(ctx: RequestContext) {
  const [offersRes, companiesRes, drivesRes, profilesRes, names] = await Promise.all([
    ctx.userClient.from('placement_offers').select('*').order('issued_at', { ascending: false }),
    ctx.userClient.from('placement_companies').select('id, name'),
    ctx.userClient.from('placement_drives').select('id, title'),
    ctx.userClient.from('placement_student_profiles').select('user_id, roll_number, department'),
    fetchPeopleNameMap(ctx),
  ]);
  if (offersRes.error) throw offersRes.error;
  if (companiesRes.error) throw companiesRes.error;
  if (drivesRes.error) throw drivesRes.error;
  if (profilesRes.error) throw profilesRes.error;

  const companyMap = new Map(
    ((companiesRes.data ?? []) as Array<{ id: string; name: string }>).map((c) => [c.id, c.name])
  );
  const driveMap = new Map(
    ((drivesRes.data ?? []) as Array<{ id: string; title: string }>).map((d) => [d.id, d.title])
  );
  const profileMap = new Map(
    ((profilesRes.data ?? []) as Array<{ user_id: string; roll_number: string; department: string }>).map(
      (p) => [p.user_id, p]
    )
  );

  return ((offersRes.data ?? []) as OfferRow[]).map((row) => {
    const prof = profileMap.get(row.student_user_id);
    return {
      ...mapOffer(row),
      studentName: names.get(row.student_user_id) ?? 'Student',
      rollNumber: prof?.roll_number ?? null,
      department: prof?.department ?? null,
      companyName: companyMap.get(row.company_id) ?? null,
      driveTitle: driveMap.get(row.drive_id) ?? null,
    };
  });
}

export async function issueOffer(
  ctx: RequestContext,
  applicationId: string,
  input: z.infer<typeof issueOfferSchema>
) {
  const { data: app, error: appErr } = await ctx.userClient
    .from('placement_applications')
    .select('id, drive_id, student_user_id, stage')
    .eq('id', applicationId)
    .maybeSingle();
  if (appErr) throw appErr;
  if (!app) throw new ApiError(404, 'NOT_FOUND', 'Application not found.');
  if (app.stage === 'withdrawn' || app.stage === 'rejected') {
    throw new ApiError(422, 'INVALID_STAGE', 'Cannot issue offer for a rejected or withdrawn application.');
  }

  const { data: drive, error: driveErr } = await ctx.userClient
    .from('placement_drives')
    .select('id, company_id')
    .eq('id', app.drive_id)
    .single();
  if (driveErr) throw driveErr;

  const { data: offer, error: offerErr } = await ctx.userClient
    .from('placement_offers')
    .insert({
      application_id: applicationId,
      drive_id: app.drive_id,
      company_id: drive.company_id,
      student_user_id: app.student_user_id,
      offered_role: input.offeredRole,
      package_ctc_lpa: input.packageCtcLpa,
      joining_date: input.joiningDate || null,
      offer_deadline: input.offerDeadline || null,
      offer_reference: input.offerReference || null,
      status: 'pending',
      notes: input.notes || null,
      created_by: ctx.userId,
    })
    .select('*')
    .single();
  if (offerErr) {
    if ((offerErr as { code?: string }).code === '23505') {
      throw new ApiError(409, 'DUPLICATE_OFFER', 'An offer already exists for this application.');
    }
    throw offerErr;
  }

  await ctx.userClient
    .from('placement_applications')
    .update({ stage: 'selected', updated_by: ctx.userId })
    .eq('id', applicationId);

  await audit(ctx, 'placement.offer_issued', 'placement_offer', offer.id, {
    applicationId,
    packageCtcLpa: input.packageCtcLpa,
  });
  return mapOffer(offer as OfferRow);
}

export async function updateOfferStatus(
  ctx: RequestContext,
  offerId: string,
  input: z.infer<typeof updateOfferStatusSchema>
) {
  const { data: existing, error: fetchErr } = await ctx.userClient
    .from('placement_offers')
    .select('*')
    .eq('id', offerId)
    .maybeSingle();
  if (fetchErr) throw fetchErr;
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Offer not found.');

  if (ctx.role === 'student') {
    if (existing.student_user_id !== ctx.userId) {
      throw new ApiError(403, 'FORBIDDEN', 'Students can only respond to their own offers.');
    }
    if (existing.status !== 'pending' || (input.status !== 'accepted' && input.status !== 'declined')) {
      throw new ApiError(
        422,
        'INVALID_OFFER_TRANSITION',
        'Students can only accept or decline a pending offer.'
      );
    }
  }

  const respondedAt =
    input.status === 'accepted' || input.status === 'declined'
      ? new Date().toISOString()
      : existing.responded_at;

  const { data, error } = await ctx.userClient
    .from('placement_offers')
    .update({ status: input.status, responded_at: respondedAt })
    .eq('id', offerId)
    .select('*')
    .single();
  if (error) throw error;

  await audit(ctx, 'placement.offer_status_updated', 'placement_offer', offerId, {
    status: input.status,
  });
  return mapOffer(data as OfferRow);
}

export async function updateOfferDetails(
  ctx: RequestContext,
  offerId: string,
  input: z.infer<typeof updateOfferSchema>
) {
  const patch: Record<string, unknown> = {};
  if (input.offeredRole !== undefined) patch.offered_role = input.offeredRole;
  if (input.packageCtcLpa !== undefined) patch.package_ctc_lpa = input.packageCtcLpa;
  if (input.joiningDate !== undefined) patch.joining_date = input.joiningDate || null;
  if (input.offerDeadline !== undefined) patch.offer_deadline = input.offerDeadline || null;
  if (input.offerReference !== undefined) patch.offer_reference = input.offerReference || null;
  if (input.notes !== undefined) patch.notes = input.notes || null;

  const { data, error } = await ctx.userClient
    .from('placement_offers')
    .update(patch)
    .eq('id', offerId)
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'Offer not found.');

  await audit(ctx, 'placement.offer_updated', 'placement_offer', offerId);
  return mapOffer(data as OfferRow);
}

export async function getOverviewAndReports(ctx: RequestContext) {
  const [companiesRes, drivesRes, rulesRes, profilesRes, appsRes, interviewsRes, offersRes] =
    await Promise.all([
      ctx.userClient.from('placement_companies').select('*'),
      ctx.userClient.from('placement_drives').select('*'),
      ctx.userClient.from('placement_eligibility_rules').select('*'),
      ctx.userClient.from('placement_student_profiles').select('*'),
      ctx.userClient.from('placement_applications').select('*'),
      ctx.userClient.from('placement_interviews').select('*').order('scheduled_at'),
      ctx.userClient.from('placement_offers').select('*'),
    ]);

  if (companiesRes.error) throw companiesRes.error;
  if (drivesRes.error) throw drivesRes.error;
  if (rulesRes.error) throw rulesRes.error;
  if (profilesRes.error) throw profilesRes.error;
  if (appsRes.error) throw appsRes.error;
  if (interviewsRes.error) throw interviewsRes.error;
  if (offersRes.error) throw offersRes.error;

  const companies = (companiesRes.data ?? []) as CompanyRow[];
  const drives = (drivesRes.data ?? []) as DriveRow[];
  const rules = (rulesRes.data ?? []) as RuleRow[];
  const profiles = (profilesRes.data ?? []) as StudentProfileRow[];
  const apps = (appsRes.data ?? []) as ApplicationRow[];
  const interviews = (interviewsRes.data ?? []) as InterviewRow[];
  const offers = (offersRes.data ?? []) as OfferRow[];

  const ruleMap = new Map(rules.map((r) => [r.drive_id, mapRule(r)]));
  const openDrives = drives.filter((d) => d.status === 'open');
  const activeApps = apps.filter((a) => a.stage !== 'withdrawn');
  const acceptedOffers = offers.filter((o) => o.status === 'accepted');
  const placedIds = new Set(acceptedOffers.map((o) => o.student_user_id));

  let eligibleCount = 0;
  for (const prof of profiles) {
    const student = mapStudentProfile(prof);
    const placed = placedIds.has(prof.user_id);
    const eligibleAny = openDrives.some((d) =>
      evaluateEligibility(student, ruleMap.get(d.id) ?? mapRule(undefined), placed).eligible
    );
    if (eligibleAny) eligibleCount += 1;
  }

  const shortlistedStages = new Set(['shortlisted', 'assessment', 'interview', 'selected']);
  const shortlistedCandidates = activeApps.filter((a) => shortlistedStages.has(a.stage)).length;
  const selectedIds = new Set(activeApps.filter((a) => a.stage === 'selected').map((a) => a.student_user_id));

  const packages = acceptedOffers.map((o) => Number(o.package_ctc_lpa)).sort((a, b) => a - b);
  const avgPkg = packages.length > 0 ? packages.reduce((s, p) => s + p, 0) / packages.length : 0;
  const maxPkg = packages.length > 0 ? packages[packages.length - 1] : 0;
  const minPkg = packages.length > 0 ? packages[0] : 0;
  const medianPkg =
    packages.length === 0
      ? 0
      : packages.length % 2 === 1
        ? packages[(packages.length - 1) / 2]
        : (packages[packages.length / 2 - 1] + packages[packages.length / 2]) / 2;
  const placementPct = profiles.length > 0 ? (placedIds.size / profiles.length) * 100 : 0;

  const companyReports = companies.map((c) => {
    const cDrives = drives.filter((d) => d.company_id === c.id);
    const dIds = new Set(cDrives.map((d) => d.id));
    const cApps = activeApps.filter((a) => dIds.has(a.drive_id));
    const cOffers = offers.filter((o) => o.company_id === c.id);
    const cAccepted = cOffers.filter((o) => o.status === 'accepted');
    const cPkgs = cOffers.filter((o) => o.status !== 'revoked').map((o) => Number(o.package_ctc_lpa));

    return {
      companyId: c.id,
      companyName: c.name,
      industry: c.industry,
      tier: c.tier,
      drivesCount: cDrives.length,
      applicationsCount: cApps.length,
      shortlistedCount: cApps.filter((a) => shortlistedStages.has(a.stage)).length,
      offersCount: cOffers.length,
      acceptedOffersCount: cAccepted.length,
      maxPackageLpa: cPkgs.length > 0 ? Math.max(...cPkgs) : 0,
      avgPackageLpa:
        cPkgs.length > 0 ? Number((cPkgs.reduce((s, p) => s + p, 0) / cPkgs.length).toFixed(2)) : 0,
    };
  });

  const deptSet = Array.from(new Set(profiles.map((p) => p.department))).sort();
  const departmentReports = deptSet.map((dept) => {
    const dProfiles = profiles.filter((p) => p.department === dept);
    const dIds = new Set(dProfiles.map((p) => p.user_id));
    const dEligible = dProfiles.filter((p) => {
      const stu = mapStudentProfile(p);
      return openDrives.some((d) =>
        evaluateEligibility(stu, ruleMap.get(d.id) ?? mapRule(undefined), placedIds.has(p.user_id))
          .eligible
      );
    }).length;
    const dApplicants = new Set(activeApps.filter((a) => dIds.has(a.student_user_id)).map((a) => a.student_user_id));
    const dAccepted = acceptedOffers.filter((o) => dIds.has(o.student_user_id));
    const dPlacedIds = new Set(dAccepted.map((o) => o.student_user_id));
    const dPkgs = dAccepted.map((o) => Number(o.package_ctc_lpa));

    return {
      department: dept,
      totalStudents: dProfiles.length,
      eligibleStudents: dEligible,
      applicantsCount: dApplicants.size,
      placedStudents: dPlacedIds.size,
      placementPercentage:
        dProfiles.length > 0 ? Number(((dPlacedIds.size / dProfiles.length) * 100).toFixed(1)) : 0,
      avgPackageLpa:
        dPkgs.length > 0 ? Number((dPkgs.reduce((s, p) => s + p, 0) / dPkgs.length).toFixed(2)) : 0,
      highestPackageLpa: dPkgs.length > 0 ? Math.max(...dPkgs) : 0,
    };
  });

  const companyNameMap = new Map(companies.map((c) => [c.id, c.name]));
  const driveReports = drives.map((d) => {
    const dApps = activeApps.filter((a) => a.drive_id === d.id);
    const dOffers = offers.filter((o) => o.drive_id === d.id);
    return {
      driveId: d.id,
      driveTitle: d.title,
      companyName: companyNameMap.get(d.company_id) ?? 'Company',
      status: d.status,
      ctcLpa: Number(d.ctc_lpa),
      openingsCount: d.openings_count,
      applicationsCount: dApps.length,
      shortlistedCount: dApps.filter((a) => shortlistedStages.has(a.stage)).length,
      interviewCount: dApps.filter((a) => ['interview', 'selected'].includes(a.stage)).length,
      selectedCount: dApps.filter((a) => a.stage === 'selected').length,
      acceptedOffersCount: dOffers.filter((o) => o.status === 'accepted').length,
    };
  });

  return {
    metrics: {
      totalStudents: profiles.length,
      eligibleStudents: eligibleCount,
      registeredCompanies: companies.filter((c) => c.status !== 'blacklisted').length,
      activeDrives: openDrives.length,
      totalApplications: activeApps.length,
      shortlistedCandidates,
      selectedStudents: selectedIds.size,
      placedStudents: placedIds.size,
      placementPercentage: Number(placementPct.toFixed(1)),
      averagePackageLpa: Number(avgPkg.toFixed(2)),
      medianPackageLpa: Number(medianPkg.toFixed(2)),
      minPackageLpa: Number(minPkg.toFixed(2)),
      highestPackageLpa: Number(maxPkg.toFixed(2)),
    },
    upcomingInterviews: interviews.filter((i) => i.result === 'scheduled').slice(0, 6).map(mapInterview),
    companyReports,
    departmentReports,
    driveReports,
  };
}
