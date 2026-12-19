import type { z } from 'zod';
import { audit } from '../../core/audit.js';
import type { RequestContext } from '../../core/auth.js';
import { ApiError } from '../../core/errors.js';
import {
  fetchInstitutionalEnrollmentsMap,
  fetchPeopleNameMap,
  getAcademicCatalog,
  resolveStudentAcademicRecords,
} from './placements.academic.js';
import { evaluateEligibility, type EligibilityRuleRecord } from './placements.eligibility.js';
import type {
  applicationsQuerySchema,
  applyDriveSchema,
  companiesQuerySchema,
  createCompanySchema,
  createDriveSchema,
  drivesQuerySchema,
  eligibilityPoolQuerySchema,
  interviewsQuerySchema,
  issueOfferSchema,
  offersQuerySchema,
  reportsQuerySchema,
  scheduleInterviewSchema,
  studentDirectoryQuerySchema,
  studentProfilesQuerySchema,
  updateApplicationStageSchema,
  updateCompanySchema,
  updateDriveSchema,
  updateInterviewSchema,
  updateOfferSchema,
  updateOfferStatusSchema,
  updateOwnProfileSchema,
  upsertStudentProfileSchema,
} from './placements.schemas.js';

interface CompanyRow {
  id: string;
  tenant_id: string;
  name: string;
  industry: string;
  description: string | null;
  location: string;
  website: string | null;
  tier: 'dream' | 'super_dream' | 'core' | 'standard';
  package_range_lpa: string | null;
  contact_name?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  status: 'active' | 'inactive' | 'archived' | 'blacklisted';
  notes?: string | null;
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
  work_mode: 'on_site' | 'hybrid' | 'remote';
  job_description: string;
  work_location: string;
  ctc_lpa: number;
  stipend_monthly: number | null;
  openings_count: number;
  application_open_at: string;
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

interface ApplicationRow {
  id: string;
  drive_id: string;
  student_user_id: string;
  stage:
    | 'applied'
    | 'under_review'
    | 'shortlisted'
    | 'assessment'
    | 'interview'
    | 'selected'
    | 'rejected'
    | 'withdrawn';
  resume_url: string | null;
  cover_note: string | null;
  officer_notes?: string | null;
  rejection_reason?: string | null;
  applied_at: string;
  withdrawn_at: string | null;
  updated_at: string;
}

interface ApplicationHistoryRow {
  id: string;
  application_id: string;
  from_stage: string | null;
  to_stage: string;
  note?: string | null;
  changed_by?: string | null;
  created_at: string;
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
  interviewer_name?: string | null;
  result?: 'scheduled' | 'passed' | 'failed' | 'no_show' | 'rescheduled' | null;
  schedule_status?: 'scheduled' | 'rescheduled' | 'completed';
  score?: number | null;
  feedback?: string | null;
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
  notes?: string | null;
  issued_at: string;
  responded_at: string | null;
  updated_at: string;
}

function mapCompany(row: CompanyRow, counts?: { driveCount: number; openDriveCount: number; selectedCount: number }) {
  return {
    id: row.id,
    name: row.name,
    industry: row.industry,
    description: row.description,
    location: row.location,
    website: row.website,
    tier: row.tier,
    packageRangeLpa: row.package_range_lpa,
    contactName: row.contact_name ?? '',
    contactEmail: row.contact_email ?? '',
    contactPhone: row.contact_phone ?? null,
    status: row.status,
    notes: row.notes ?? null,
    driveCount: counts?.driveCount ?? 0,
    openDriveCount: counts?.openDriveCount ?? 0,
    selectedCount: counts?.selectedCount ?? 0,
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

function mapDrive(row: DriveRow, rule?: RuleRow, companyName?: string | null, applicantsCount = 0) {
  return {
    id: row.id,
    companyId: row.company_id,
    companyName: companyName ?? null,
    title: row.title,
    roleTitle: row.role_title,
    employmentType: row.employment_type,
    workMode: row.work_mode,
    jobDescription: row.job_description,
    workLocation: row.work_location,
    ctcLpa: Number(row.ctc_lpa),
    stipendMonthly: row.stipend_monthly !== null ? Number(row.stipend_monthly) : null,
    openingsCount: row.openings_count,
    applicationOpenAt: row.application_open_at,
    applicationDeadline: row.application_deadline,
    driveDate: row.drive_date,
    status: row.status,
    applicantsCount,
    eligibility: mapRule(rule),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapInterview(row: InterviewRow) {
  const scheduleStatus =
    row.schedule_status ??
    (row.result === 'rescheduled'
      ? 'rescheduled'
      : row.result === 'scheduled'
        ? 'scheduled'
        : 'completed');
  return {
    id: row.id,
    applicationId: row.application_id,
    roundNumber: row.round_number,
    roundName: row.round_name,
    mode: row.mode,
    scheduledAt: row.scheduled_at,
    durationMinutes: row.duration_minutes,
    locationOrLink: row.location_or_link,
    interviewerName: row.interviewer_name ?? null,
    result: row.result ?? null,
    scheduleStatus,
    score: row.score !== null && row.score !== undefined ? Number(row.score) : null,
    feedback: row.feedback ?? null,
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
    notes: row.notes ?? null,
    issuedAt: row.issued_at,
    respondedAt: row.responded_at,
    updatedAt: row.updated_at,
  };
}

function mapHistory(row: ApplicationHistoryRow, changedByName?: string | null) {
  return {
    id: row.id,
    applicationId: row.application_id,
    fromStage: row.from_stage,
    toStage: row.to_stage,
    note: row.note ?? null,
    changedBy: row.changed_by ?? null,
    changedByName: changedByName ?? null,
    createdAt: row.created_at,
  };
}

export { getAcademicCatalog };

export async function listCompanies(
  ctx: RequestContext,
  filters: z.infer<typeof companiesQuerySchema> = {}
) {
  const companyTable =
    ctx.role === 'student' || ctx.role === 'faculty'
      ? 'placement_companies_student'
      : 'placement_companies';
  const [companiesRes, drivesRes] = await Promise.all([
    ctx.userClient.from(companyTable).select('*').order('created_at', { ascending: false }),
    ctx.userClient.from('placement_drives').select('id, company_id, status'),
  ]);
  if (companiesRes.error) throw companiesRes.error;
  if (drivesRes.error) throw drivesRes.error;

  const drives = (drivesRes.data ?? []) as Array<{ id: string; company_id: string; status: string }>;
  let selectedByDrive = new Map<string, number>();

  if (ctx.role !== 'student' && ctx.role !== 'faculty') {
    const { data: appsData, error: appsErr } = await ctx.userClient
      .from('placement_applications')
      .select('drive_id, stage')
      .eq('stage', 'selected');
    if (appsErr) throw appsErr;
    selectedByDrive = new Map<string, number>();
    for (const app of (appsData ?? []) as Array<{ drive_id: string; stage: string }>) {
      selectedByDrive.set(app.drive_id, (selectedByDrive.get(app.drive_id) ?? 0) + 1);
    }
  }

  let mapped = ((companiesRes.data ?? []) as CompanyRow[]).map((company) => {
    const cDrives = drives.filter((d) => d.company_id === company.id);
    const openDriveCount = cDrives.filter((d) => d.status === 'open').length;
    const selectedCount = cDrives.reduce((sum, d) => sum + (selectedByDrive.get(d.id) ?? 0), 0);
    return mapCompany(company, {
      driveCount: cDrives.length,
      openDriveCount,
      selectedCount,
    });
  });

  if (filters.status) {
    mapped = mapped.filter((c) => c.status === filters.status);
  }
  if (filters.tier) {
    mapped = mapped.filter((c) => c.tier === filters.tier);
  }
  if (filters.search) {
    const q = filters.search.toLowerCase();
    mapped = mapped.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        (ctx.role !== 'student' && ctx.role !== 'faculty' && c.contactName.toLowerCase().includes(q))
    );
  }

  const dir = filters.sortOrder === 'asc' ? 1 : -1;
  if (filters.sortBy === 'name') {
    mapped.sort((a, b) => a.name.localeCompare(b.name) * (filters.sortOrder === 'desc' ? -1 : 1));
  } else if (filters.sortBy === 'driveCount') {
    mapped.sort((a, b) => (a.driveCount - b.driveCount) * dir);
  } else if (filters.sortOrder === 'asc') {
    mapped.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  return mapped;
}

export async function getCompanyDetail(ctx: RequestContext, companyId: string) {
  const companyTable =
    ctx.role === 'student' || ctx.role === 'faculty'
      ? 'placement_companies_student'
      : 'placement_companies';
  const [companyRes, drivesRes] = await Promise.all([
    ctx.userClient.from(companyTable).select('*').eq('id', companyId).maybeSingle(),
    ctx.userClient
      .from('placement_drives')
      .select('*')
      .eq('company_id', companyId)
      .order('created_at', { ascending: false }),
  ]);
  if (companyRes.error) throw companyRes.error;
  if (!companyRes.data) throw new ApiError(404, 'NOT_FOUND', 'Company not found.');
  if (drivesRes.error) throw drivesRes.error;

  const company = companyRes.data as CompanyRow;
  const drives = (drivesRes.data ?? []) as DriveRow[];

  return {
    ...mapCompany(company, {
      driveCount: drives.length,
      openDriveCount: drives.filter((d) => d.status === 'open').length,
      selectedCount: 0,
    }),
    drives: drives.map((d) => mapDrive(d, undefined, company.name)),
  };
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
      description: input.description || null,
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
  if (error) {
    if ((error as { code?: string }).code === '23505') {
      throw new ApiError(
        409,
        'DUPLICATE_COMPANY',
        'A company with this name already exists in your institution.'
      );
    }
    throw error;
  }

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
  if (input.description !== undefined) patch.description = input.description || null;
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
  if (error) {
    if ((error as { code?: string }).code === '23505') {
      throw new ApiError(
        409,
        'DUPLICATE_COMPANY',
        'Another company with this name already exists in your institution.'
      );
    }
    throw error;
  }
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'Company not found.');

  await audit(ctx, 'placement.company_updated', 'placement_company', companyId, {
    status: input.status,
  });
  return mapCompany(data as CompanyRow);
}

function applyDriveFilters(
  drives: ReturnType<typeof mapDrive>[],
  filters: z.infer<typeof drivesQuerySchema>
) {
  let result = drives;
  if (filters.status) result = result.filter((d) => d.status === filters.status);
  if (filters.employmentType) {
    result = result.filter((d) => d.employmentType === filters.employmentType);
  }
  if (filters.workMode) result = result.filter((d) => d.workMode === filters.workMode);
  if (filters.companyId) result = result.filter((d) => d.companyId === filters.companyId);
  if (filters.department) {
    const deptNorm = filters.department.trim().toLowerCase();
    result = result.filter(
      (d) =>
        d.eligibility.allowedDepartments.length === 0 ||
        d.eligibility.allowedDepartments.some((dep) => dep.trim().toLowerCase() === deptNorm)
    );
  }
  if (filters.search) {
    const q = filters.search.toLowerCase();
    result = result.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.roleTitle.toLowerCase().includes(q) ||
        (d.companyName ?? '').toLowerCase().includes(q) ||
        d.workLocation.toLowerCase().includes(q)
    );
  }

  const order = filters.sortOrder === 'asc' ? 1 : -1;
  if (filters.sortBy === 'deadline') {
    const dir = filters.sortOrder === 'desc' ? -1 : 1;
    result = [...result].sort((a, b) => a.applicationDeadline.localeCompare(b.applicationDeadline) * dir);
  } else if (filters.sortBy === 'ctc') {
    result = [...result].sort((a, b) => (a.ctcLpa - b.ctcLpa) * order);
  } else if (filters.sortBy === 'applicants') {
    result = [...result].sort((a, b) => (a.applicantsCount - b.applicantsCount) * order);
  } else if (filters.sortOrder === 'asc') {
    result = [...result].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  return result;
}

export async function listDrives(
  ctx: RequestContext,
  filters: z.infer<typeof drivesQuerySchema> = {}
) {
  const companyTable =
    ctx.role === 'student' || ctx.role === 'faculty'
      ? 'placement_companies_student'
      : 'placement_companies';
  const [drivesRes, rulesRes, companiesRes] = await Promise.all([
    ctx.userClient.from('placement_drives').select('*').order('created_at', { ascending: false }),
    ctx.userClient.from('placement_eligibility_rules').select('*'),
    ctx.userClient.from(companyTable).select('id, name'),
  ]);

  if (drivesRes.error) throw drivesRes.error;
  if (rulesRes.error) throw rulesRes.error;
  if (companiesRes.error) throw companiesRes.error;

  const ruleMap = new Map(((rulesRes.data ?? []) as RuleRow[]).map((r) => [r.drive_id, r]));
  const companyMap = new Map(
    ((companiesRes.data ?? []) as Array<{ id: string; name: string }>).map((c) => [c.id, c.name])
  );

  const applicantCountByDrive = new Map<string, number>();
  if (ctx.role !== 'student' && ctx.role !== 'faculty') {
    const { data: appsData, error: appsErr } = await ctx.userClient
      .from('placement_applications')
      .select('drive_id, stage');
    if (appsErr) throw appsErr;
    for (const app of (appsData ?? []) as Array<{ drive_id: string; stage: string }>) {
      if (app.stage === 'withdrawn') continue;
      applicantCountByDrive.set(app.drive_id, (applicantCountByDrive.get(app.drive_id) ?? 0) + 1);
    }
  }

  const drives = applyDriveFilters(
    ((drivesRes.data ?? []) as DriveRow[]).map((d) =>
      mapDrive(d, ruleMap.get(d.id), companyMap.get(d.company_id), applicantCountByDrive.get(d.id) ?? 0)
    ),
    filters
  );

  if (ctx.role === 'student') {
    const [students, offersRes] = await Promise.all([
      resolveStudentAcademicRecords(ctx, ctx.userId),
      ctx.userClient.from('placement_offers_student').select('id, status').eq('student_user_id', ctx.userId),
    ]);
    if (offersRes.error) throw offersRes.error;

    const studentProfile = students[0] ?? null;
    const isPlaced = ((offersRes.data ?? []) as Array<{ status: string }>).some(
      (o) => o.status === 'accepted'
    );

    const evaluated = drives.map((drive) => ({
      ...drive,
      eligibilityEvaluation: studentProfile
        ? evaluateEligibility(studentProfile, drive.eligibility, isPlaced)
        : {
            eligible: false,
            reasons: ['Placement academic profile not configured yet. Contact Placement Cell.'],
            details: [],
          },
    }));

    return filters.eligibleOnly === 'true'
      ? evaluated.filter((d) => d.eligibilityEvaluation.eligible)
      : evaluated;
  }

  return drives;
}

export async function createDrive(
  ctx: RequestContext,
  input: z.infer<typeof createDriveSchema>
) {
  const { data: company, error: companyErr } = await ctx.userClient
    .from('placement_companies')
    .select('id, name')
    .eq('id', input.companyId)
    .maybeSingle();
  if (companyErr) throw companyErr;
  if (!company) {
    throw new ApiError(404, 'NOT_FOUND', 'Company not found in your institution.');
  }

  const { data: drive, error: driveError } = await ctx.userClient
    .from('placement_drives')
    .insert({
      company_id: input.companyId,
      title: input.title,
      role_title: input.roleTitle,
      employment_type: input.employmentType,
      work_mode: input.workMode,
      job_description: input.jobDescription,
      work_location: input.workLocation,
      ctc_lpa: input.ctcLpa,
      stipend_monthly: input.stipendMonthly ?? null,
      openings_count: input.openingsCount,
      application_open_at: input.applicationOpenAt ?? new Date().toISOString(),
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
  return mapDrive(drive as DriveRow, rule as RuleRow, (company as { name: string }).name);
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
  if (input.workMode !== undefined) patch.work_mode = input.workMode;
  if (input.jobDescription !== undefined) patch.job_description = input.jobDescription;
  if (input.workLocation !== undefined) patch.work_location = input.workLocation;
  if (input.ctcLpa !== undefined) patch.ctc_lpa = input.ctcLpa;
  if (input.stipendMonthly !== undefined) patch.stipend_monthly = input.stipendMonthly;
  if (input.openingsCount !== undefined) patch.openings_count = input.openingsCount;
  if (input.applicationOpenAt !== undefined) patch.application_open_at = input.applicationOpenAt;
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
          tenant_id: ctx.tenantId,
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
        { onConflict: 'tenant_id,drive_id' }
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

  const { data: company } = await ctx.userClient
    .from('placement_companies')
    .select('name')
    .eq('id', updatedDrive.company_id)
    .maybeSingle();

  await audit(ctx, 'placement.drive_updated', 'placement_drive', driveId, {
    status: updatedDrive.status,
  });
  return mapDrive(
    updatedDrive,
    updatedRule,
    (company as { name?: string } | null)?.name ?? null
  );
}

export async function getDriveEligibilityPool(
  ctx: RequestContext,
  driveId: string,
  filters: z.infer<typeof eligibilityPoolQuerySchema> = {}
) {
  const [driveRes, ruleRes, students, offersRes] = await Promise.all([
    ctx.userClient.from('placement_drives').select('id, title').eq('id', driveId).maybeSingle(),
    ctx.userClient.from('placement_eligibility_rules').select('*').eq('drive_id', driveId).maybeSingle(),
    resolveStudentAcademicRecords(ctx),
    ctx.userClient.from('placement_offers').select('student_user_id, status'),
  ]);

  if (driveRes.error) throw driveRes.error;
  if (!driveRes.data) throw new ApiError(404, 'NOT_FOUND', 'Placement drive not found.');
  if (ruleRes.error) throw ruleRes.error;
  if (offersRes.error) throw offersRes.error;

  const rule = mapRule((ruleRes.data as RuleRow | null) ?? undefined);
  const placedUserIds = new Set(
    ((offersRes.data ?? []) as Array<{ student_user_id: string; status: string }>)
      .filter((o) => o.status === 'accepted')
      .map((o) => o.student_user_id)
  );

  let pool = students.map((student) => {
    const evaluation = evaluateEligibility(student, rule, placedUserIds.has(student.userId));
    return { student, evaluation };
  });

  if (filters.eligible === 'true') pool = pool.filter((p) => p.evaluation.eligible);
  if (filters.eligible === 'false') pool = pool.filter((p) => !p.evaluation.eligible);
  if (filters.department) {
    const dep = filters.department.trim().toLowerCase();
    pool = pool.filter((p) => p.student.department.trim().toLowerCase() === dep);
  }
  if (filters.batch) {
    const bat = filters.batch.trim().toLowerCase();
    pool = pool.filter((p) => p.student.batch.trim().toLowerCase() === bat);
  }
  if (filters.search) {
    const q = filters.search.toLowerCase();
    pool = pool.filter(
      (p) =>
        p.student.fullName.toLowerCase().includes(q) ||
        p.student.rollNumber.toLowerCase().includes(q) ||
        p.student.department.toLowerCase().includes(q) ||
        p.student.batch.toLowerCase().includes(q)
    );
  }

  const asc = filters.sortOrder === 'desc' ? -1 : 1;
  if (filters.sortBy === 'cgpa') {
    const dir = filters.sortOrder === 'asc' ? 1 : -1;
    pool.sort((a, b) => (a.student.cgpa - b.student.cgpa) * dir);
  } else if (filters.sortBy === 'name') {
    pool.sort((a, b) => a.student.fullName.localeCompare(b.student.fullName) * asc);
  } else if (filters.sortOrder === 'desc') {
    pool.sort((a, b) => b.student.rollNumber.localeCompare(a.student.rollNumber));
  }

  return pool;
}

export async function listStudentProfiles(
  ctx: RequestContext,
  filters: z.infer<typeof studentProfilesQuerySchema> = {}
) {
  let rows = await resolveStudentAcademicRecords(
    ctx,
    ctx.role === 'student' ? ctx.userId : undefined
  );

  if (filters.department) {
    const dep = filters.department.trim().toLowerCase();
    rows = rows.filter((r) => r.department.trim().toLowerCase() === dep);
  }
  if (filters.batch) {
    const bat = filters.batch.trim().toLowerCase();
    rows = rows.filter((r) => r.batch.trim().toLowerCase() === bat);
  }
  if (filters.search) {
    const q = filters.search.toLowerCase();
    rows = rows.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.rollNumber.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q)
    );
  }
  if (filters.sortBy === 'cgpa') {
    const dir = filters.sortOrder === 'asc' ? 1 : -1;
    rows = [...rows].sort((a, b) => (a.cgpa - b.cgpa) * dir);
  } else if (filters.sortBy === 'name') {
    const dir = filters.sortOrder === 'desc' ? -1 : 1;
    rows = [...rows].sort((a, b) => a.fullName.localeCompare(b.fullName) * dir);
  }
  return rows;
}

export async function listStudentDirectory(
  ctx: RequestContext,
  filters: z.infer<typeof studentDirectoryQuerySchema> = {}
) {
  const [peopleRes, enrollmentsResult, profilesRes] = await Promise.all([
    ctx.userClient.from('people').select('id, full_name, role').eq('role', 'student').order('full_name'),
    fetchInstitutionalEnrollmentsMap(ctx),
    ctx.userClient.from('placement_student_profiles').select('user_id'),
  ]);
  if (peopleRes.error) throw peopleRes.error;
  if (profilesRes.error) throw profilesRes.error;

  const profileSet = new Set(
    ((profilesRes.data ?? []) as Array<{ user_id: string }>).map((p) => p.user_id)
  );

  let directory = ((peopleRes.data ?? []) as Array<{ id: string; full_name: string }>).map((p) => {
    const enr = enrollmentsResult.enrollments.get(p.id);
    return {
      userId: p.id,
      fullName: p.full_name,
      hasEnrollment: Boolean(enr),
      hasPlacementProfile: profileSet.has(p.id),
      rollNumber: enr?.rollNumber ?? null,
      department: enr?.department ?? null,
      program: enr?.program ?? null,
      batch: enr?.batch ?? null,
      cgpa: enr?.cgpa ?? null,
    };
  });

  if (filters.search) {
    const q = filters.search.toLowerCase();
    directory = directory.filter(
      (d) =>
        d.fullName.toLowerCase().includes(q) ||
        (d.rollNumber ?? '').toLowerCase().includes(q) ||
        (d.department ?? '').toLowerCase().includes(q)
    );
  }
  return directory;
}

export async function upsertStudentProfile(
  ctx: RequestContext,
  userId: string,
  input: z.infer<typeof upsertStudentProfileSchema>
) {
  const enrollmentResult = await fetchInstitutionalEnrollmentsMap(ctx, userId);
  const enrollment = enrollmentResult.enrollments.get(userId);
  const resolvedEnrollmentId = input.enrollmentId ?? enrollment?.enrollmentId ?? null;

  const payload: Record<string, unknown> = {
    tenant_id: ctx.tenantId,
    user_id: userId,
    enrollment_id: resolvedEnrollmentId,
    active_backlogs: input.activeBacklogs,
    academic_standing: input.academicStanding,
    graduation_year: input.graduationYear ?? null,
    created_by: ctx.userId,
  };

  if (input.skills !== undefined) payload.skills = input.skills;
  if (input.resumeUrl !== undefined) payload.resume_url = input.resumeUrl || null;
  if (input.linkedinUrl !== undefined) payload.linkedin_url = input.linkedinUrl || null;
  if (input.portfolioUrl !== undefined) payload.portfolio_url = input.portfolioUrl || null;
  if (input.phone !== undefined) payload.phone = input.phone || null;

  if (!resolvedEnrollmentId) {
    payload.roll_number = input.rollNumber ?? null;
    payload.department = input.department ?? null;
    payload.program = input.program ?? null;
    payload.batch = input.batch ?? null;
    payload.cgpa = input.cgpa ?? null;
  }

  const { error } = await ctx.userClient
    .from('placement_student_profiles')
    .upsert(payload, { onConflict: 'tenant_id,user_id' })
    .select('*')
    .single();
  if (error) {
    if ((error as { code?: string }).code === '23503') {
      throw new ApiError(404, 'NOT_FOUND', 'Student membership not found in your institution.');
    }
    throw error;
  }

  const resolved = await resolveStudentAcademicRecords(ctx, userId);
  if (resolved[0]) return resolved[0];
  throw new ApiError(404, 'NOT_FOUND', 'Student profile could not be resolved.');
}

export async function updateOwnProfile(
  ctx: RequestContext,
  input: z.infer<typeof updateOwnProfileSchema>
) {
  const patch: Record<string, unknown> = {};
  if (input.resumeUrl !== undefined) patch.resume_url = input.resumeUrl || null;
  if (input.skills !== undefined) patch.skills = input.skills;
  if (input.linkedinUrl !== undefined) patch.linkedin_url = input.linkedinUrl || null;
  if (input.portfolioUrl !== undefined) patch.portfolio_url = input.portfolioUrl || null;
  if (input.phone !== undefined) patch.phone = input.phone || null;

  const { data: existing, error: fetchErr } = await ctx.userClient
    .from('placement_student_profiles')
    .select('id')
    .eq('user_id', ctx.userId)
    .maybeSingle();
  if (fetchErr) throw fetchErr;

  if (existing) {
    if (Object.keys(patch).length > 0) {
      const { error } = await ctx.userClient
        .from('placement_student_profiles')
        .update(patch)
        .eq('user_id', ctx.userId)
        .select('*')
        .single();
      if (error) throw error;
    }
  } else {
    const enrollmentResult = await fetchInstitutionalEnrollmentsMap(ctx, ctx.userId);
    const enrollment = enrollmentResult.enrollments.get(ctx.userId);
    if (!enrollment) {
      throw new ApiError(
        404,
        'PROFILE_NOT_FOUND',
        'Placement academic profile not initialized. Contact Placement Cell.'
      );
    }

    const { error: insertErr } = await ctx.userClient
      .from('placement_student_profiles')
      .insert({
        tenant_id: ctx.tenantId,
        user_id: ctx.userId,
        enrollment_id: enrollment.enrollmentId,
        resume_url: input.resumeUrl || null,
        skills: input.skills ?? [],
        linkedin_url: input.linkedinUrl || null,
        portfolio_url: input.portfolioUrl || null,
        phone: input.phone || null,
        created_by: ctx.userId,
      })
      .select('*')
      .single();
    if (insertErr) throw insertErr;
  }

  const resolved = await resolveStudentAcademicRecords(ctx, ctx.userId);
  if (resolved[0]) return resolved[0];
  throw new ApiError(404, 'PROFILE_NOT_FOUND', 'Placement academic profile not found.');
}

export async function applyToDrive(
  ctx: RequestContext,
  driveId: string,
  input: z.infer<typeof applyDriveSchema>
) {
  const [driveRes, ruleRes, students, existingRes, offersRes] = await Promise.all([
    ctx.userClient.from('placement_drives').select('*').eq('id', driveId).maybeSingle(),
    ctx.userClient.from('placement_eligibility_rules').select('*').eq('drive_id', driveId).maybeSingle(),
    resolveStudentAcademicRecords(ctx, ctx.userId),
    ctx.userClient
      .from('placement_applications_student')
      .select('*')
      .eq('drive_id', driveId)
      .eq('student_user_id', ctx.userId)
      .neq('stage', 'withdrawn')
      .maybeSingle(),
    ctx.userClient
      .from('placement_offers_student')
      .select('status')
      .eq('student_user_id', ctx.userId),
  ]);

  if (driveRes.error) throw driveRes.error;
  if (!driveRes.data) throw new ApiError(404, 'NOT_FOUND', 'Placement drive not found.');
  const drive = driveRes.data as DriveRow;

  const now = Date.now();
  const openAt = new Date(drive.application_open_at).getTime();
  const deadline = new Date(drive.application_deadline).getTime();

  if (drive.status !== 'open' || now < openAt || deadline < now) {
    throw new ApiError(422, 'DRIVE_CLOSED', 'Applications are not open for this drive.');
  }

  const student = students[0] ?? null;
  if (!student) {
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
  const rule = mapRule((ruleRes.data as RuleRow | null) ?? undefined);
  const evaluation = evaluateEligibility(student, rule, isPlaced);

  if (!evaluation.eligible) {
    throw new ApiError(422, 'NOT_ELIGIBLE', evaluation.reasons[0] ?? 'Eligibility criteria not met.', {
      reasons: evaluation.reasons,
    });
  }

  const { data: created, error: insertError } = await ctx.userClient.rpc(
    'placement_student_apply_to_drive',
    {
      p_drive_id: driveId,
      p_resume_url: input.resumeUrl || student.resumeUrl || null,
      p_cover_note: input.coverNote || null,
    }
  );
  if (insertError) {
    if ((insertError as { code?: string }).code === '23505') {
      throw new ApiError(409, 'DUPLICATE_APPLICATION', 'You have already applied to this drive.');
    }
    if (insertError.message?.includes('DRIVE_CLOSED')) {
      throw new ApiError(422, 'DRIVE_CLOSED', 'Applications are not open for this drive.');
    }
    if (insertError.message?.includes('PROFILE_REQUIRED')) {
      throw new ApiError(
        422,
        'PROFILE_REQUIRED',
        'Your academic placement profile is not configured yet. Contact the Placement Cell.'
      );
    }
    if (insertError.message?.includes('NOT_ELIGIBLE:')) {
      const reason = insertError.message.split('NOT_ELIGIBLE:')[1]?.trim() ?? 'Eligibility criteria not met.';
      throw new ApiError(422, 'NOT_ELIGIBLE', reason);
    }
    if (insertError.message?.includes('INVALID_RESUME_URL')) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Resume URL must be a valid http(s) URL under 500 characters.');
    }
    if (insertError.message?.includes('INVALID_COVER_NOTE')) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Cover note must be 2000 characters or fewer.');
    }
    throw insertError;
  }

  const createdRow = created as { id: string };
  await audit(ctx, 'placement.application_submitted', 'placement_application', createdRow.id, {
    driveId,
  });
  return created;
}

export async function withdrawApplication(ctx: RequestContext, applicationId: string) {
  const { data: app, error: fetchError } = await ctx.userClient
    .from('placement_applications_student')
    .select('*')
    .eq('id', applicationId)
    .maybeSingle();
  if (fetchError) throw fetchError;
  if (!app) throw new ApiError(404, 'NOT_FOUND', 'Application not found.');
  if (app.student_user_id !== ctx.userId) {
    throw new ApiError(403, 'FORBIDDEN', 'Students can only withdraw their own applications.');
  }
  if (!['applied', 'under_review', 'shortlisted'].includes(app.stage)) {
    throw new ApiError(
      422,
      'WITHDRAW_NOT_ALLOWED',
      'Applications cannot be withdrawn after assessment or interview stage.'
    );
  }

  const { data, error } = await ctx.userClient.rpc('placement_student_withdraw_application', {
    p_application_id: applicationId,
  });
  if (error) {
    if (error.message?.includes('NOT_FOUND')) {
      throw new ApiError(404, 'NOT_FOUND', 'Application not found.');
    }
    if (error.message?.includes('FORBIDDEN')) {
      throw new ApiError(403, 'FORBIDDEN', 'Students can only withdraw their own applications.');
    }
    if (error.message?.includes('WITHDRAW_NOT_ALLOWED')) {
      throw new ApiError(
        422,
        'WITHDRAW_NOT_ALLOWED',
        'Applications cannot be withdrawn after assessment or interview stage.'
      );
    }
    throw error;
  }

  await audit(ctx, 'placement.application_withdrawn', 'placement_application', applicationId);
  return data;
}

export async function listApplications(
  ctx: RequestContext,
  filters: z.infer<typeof applicationsQuerySchema> = {}
) {
  const isStudent = ctx.role === 'student';
  const [appsRes, interviewsRes, historyRes, students, drivesRes, companiesRes, offersRes, names] =
    await Promise.all([
      ctx.userClient
        .from(isStudent ? 'placement_applications_student' : 'placement_applications')
        .select('*')
        .order('applied_at', { ascending: false }),
      ctx.userClient
        .from(isStudent ? 'placement_interviews_student' : 'placement_interviews')
        .select('*')
        .order('round_number'),
      ctx.userClient
        .from(isStudent ? 'placement_application_history_student' : 'placement_application_history')
        .select('*')
        .order('created_at', { ascending: true }),
      resolveStudentAcademicRecords(ctx, isStudent ? ctx.userId : undefined),
      ctx.userClient.from('placement_drives').select('id, title, role_title, ctc_lpa, company_id'),
      ctx.userClient
        .from(isStudent ? 'placement_companies_student' : 'placement_companies')
        .select('id, name'),
      ctx.userClient
        .from(isStudent ? 'placement_offers_student' : 'placement_offers')
        .select('*')
        .order('issued_at', { ascending: false }),
      fetchPeopleNameMap(ctx),
    ]);

  if (appsRes.error) throw appsRes.error;
  if (interviewsRes.error) throw interviewsRes.error;
  if (historyRes.error) throw historyRes.error;
  if (drivesRes.error) throw drivesRes.error;
  if (companiesRes.error) throw companiesRes.error;
  if (offersRes.error) throw offersRes.error;

  const profileMap = new Map(students.map((s) => [s.userId, s]));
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

  const historyByApp = new Map<string, ReturnType<typeof mapHistory>[]>();
  for (const row of (historyRes.data ?? []) as ApplicationHistoryRow[]) {
    const list = historyByApp.get(row.application_id) ?? [];
    list.push(mapHistory(row, row.changed_by ? names.get(row.changed_by) ?? null : null));
    historyByApp.set(row.application_id, list);
  }

  const offerByApp = new Map<string, ReturnType<typeof mapOffer>>();
  const sortedOffers = ((offersRes.data ?? []) as OfferRow[]).slice().sort((a, b) => {
    const aActive = a.status === 'pending' || a.status === 'accepted' ? 1 : 0;
    const bActive = b.status === 'pending' || b.status === 'accepted' ? 1 : 0;
    if (aActive !== bActive) return bActive - aActive;
    return b.issued_at.localeCompare(a.issued_at);
  });
  for (const o of sortedOffers) {
    if (!offerByApp.has(o.application_id)) {
      offerByApp.set(o.application_id, mapOffer(o));
    }
  }

  let records = ((appsRes.data ?? []) as ApplicationRow[]).map((app) => {
    const profile = profileMap.get(app.student_user_id);
    const drive = driveMap.get(app.drive_id);
    return {
      id: app.id,
      driveId: app.drive_id,
      driveTitle: drive?.title ?? null,
      roleTitle: drive?.role_title ?? null,
      ctcLpa: drive ? Number(drive.ctc_lpa) : null,
      companyId: drive?.company_id ?? null,
      companyName: drive ? companyMap.get(drive.company_id) ?? null : null,
      studentUserId: app.student_user_id,
      studentName: profile?.fullName ?? names.get(app.student_user_id) ?? 'Student',
      rollNumber: profile?.rollNumber ?? null,
      department: profile?.department ?? null,
      program: profile?.program ?? null,
      batch: profile?.batch ?? null,
      cgpa: profile ? profile.cgpa : null,
      activeBacklogs: profile ? profile.activeBacklogs : null,
      stage: app.stage,
      resumeUrl: app.resume_url,
      coverNote: app.cover_note,
      officerNotes: isStudent ? null : app.officer_notes ?? null,
      rejectionReason: isStudent ? null : app.rejection_reason ?? null,
      appliedAt: app.applied_at,
      withdrawnAt: app.withdrawn_at,
      updatedAt: app.updated_at,
      interviews: interviewsByApp.get(app.id) ?? [],
      history: historyByApp.get(app.id) ?? [],
      offer: offerByApp.get(app.id) ?? null,
    };
  });

  if (filters.companyId) records = records.filter((r) => r.companyId === filters.companyId);
  if (filters.driveId) records = records.filter((r) => r.driveId === filters.driveId);
  if (filters.stage) records = records.filter((r) => r.stage === filters.stage);
  if (filters.department) {
    const dep = filters.department.trim().toLowerCase();
    records = records.filter((r) => (r.department ?? '').trim().toLowerCase() === dep);
  }
  if (filters.batch) {
    const bat = filters.batch.trim().toLowerCase();
    records = records.filter((r) => (r.batch ?? '').trim().toLowerCase() === bat);
  }
  if (filters.search) {
    const q = filters.search.toLowerCase();
    records = records.filter(
      (r) =>
        r.studentName.toLowerCase().includes(q) ||
        (r.rollNumber ?? '').toLowerCase().includes(q) ||
        (r.companyName ?? '').toLowerCase().includes(q) ||
        (r.driveTitle ?? '').toLowerCase().includes(q)
    );
  }

  if (filters.sortBy === 'cgpa') {
    const dir = filters.sortOrder === 'asc' ? 1 : -1;
    records.sort((a, b) => ((a.cgpa ?? 0) - (b.cgpa ?? 0)) * dir);
  } else if (filters.sortBy === 'studentName') {
    const dir = filters.sortOrder === 'desc' ? -1 : 1;
    records.sort((a, b) => a.studentName.localeCompare(b.studentName) * dir);
  } else if (filters.sortOrder === 'asc') {
    records.sort((a, b) => a.appliedAt.localeCompare(b.appliedAt));
  }

  return records;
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
  if (input.officerNotes !== undefined) patch.officer_notes = input.officerNotes || null;
  if (input.stage === 'rejected') {
    if (input.rejectionReason !== undefined) {
      patch.rejection_reason = input.rejectionReason || null;
    }
  } else if (input.rejectionReason !== undefined) {
    patch.rejection_reason = null;
  }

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

export async function listInterviews(
  ctx: RequestContext,
  filters: z.infer<typeof interviewsQuerySchema> = {}
) {
  const isStudent = ctx.role === 'student';
  const [interviewsRes, appsRes, drivesRes, companiesRes, students, names] = await Promise.all([
    ctx.userClient
      .from(isStudent ? 'placement_interviews_student' : 'placement_interviews')
      .select('*')
      .order('scheduled_at', { ascending: true }),
    ctx.userClient
      .from(isStudent ? 'placement_applications_student' : 'placement_applications')
      .select('id, drive_id, student_user_id, stage'),
    ctx.userClient.from('placement_drives').select('id, title, role_title, company_id'),
    ctx.userClient
      .from(isStudent ? 'placement_companies_student' : 'placement_companies')
      .select('id, name'),
    resolveStudentAcademicRecords(ctx, isStudent ? ctx.userId : undefined),
    fetchPeopleNameMap(ctx),
  ]);

  if (interviewsRes.error) throw interviewsRes.error;
  if (appsRes.error) throw appsRes.error;
  if (drivesRes.error) throw drivesRes.error;
  if (companiesRes.error) throw companiesRes.error;

  const appMap = new Map(
    ((appsRes.data ?? []) as Array<{ id: string; drive_id: string; student_user_id: string; stage: string }>).map(
      (a) => [a.id, a]
    )
  );
  const driveMap = new Map(
    ((drivesRes.data ?? []) as Array<{ id: string; title: string; role_title: string; company_id: string }>).map(
      (d) => [d.id, d]
    )
  );
  const companyMap = new Map(
    ((companiesRes.data ?? []) as Array<{ id: string; name: string }>).map((c) => [c.id, c.name])
  );
  const profileMap = new Map(students.map((s) => [s.userId, s]));

  let records = ((interviewsRes.data ?? []) as InterviewRow[]).map((row) => {
    const app = appMap.get(row.application_id);
    const drive = app ? driveMap.get(app.drive_id) : undefined;
    const prof = app ? profileMap.get(app.student_user_id) : undefined;
    return {
      ...mapInterview(row),
      driveId: drive?.id ?? null,
      driveTitle: drive?.title ?? null,
      roleTitle: drive?.role_title ?? null,
      companyName: drive ? companyMap.get(drive.company_id) ?? null : null,
      studentUserId: app?.student_user_id ?? null,
      studentName: app ? prof?.fullName ?? names.get(app.student_user_id) ?? 'Student' : 'Student',
      rollNumber: prof?.rollNumber ?? null,
      applicationStage: app?.stage ?? null,
    };
  });

  if (filters.mode) records = records.filter((iv) => iv.mode === filters.mode);
  if (filters.result && !isStudent) records = records.filter((iv) => iv.result === filters.result);
  if (filters.statusGroup === 'upcoming') {
    records = records.filter((iv) => ['scheduled', 'rescheduled'].includes(iv.scheduleStatus));
  } else if (filters.statusGroup === 'completed') {
    records = records.filter((iv) => !['scheduled', 'rescheduled'].includes(iv.scheduleStatus));
  }
  if (filters.search) {
    const q = filters.search.toLowerCase();
    records = records.filter(
      (iv) =>
        (iv.studentName ?? '').toLowerCase().includes(q) ||
        (iv.rollNumber ?? '').toLowerCase().includes(q) ||
        (iv.companyName ?? '').toLowerCase().includes(q) ||
        iv.roundName.toLowerCase().includes(q) ||
        (iv.interviewerName ?? '').toLowerCase().includes(q)
    );
  }

  if (filters.sortBy === 'roundNumber') {
    const dir = filters.sortOrder === 'desc' ? -1 : 1;
    records.sort((a, b) => (a.roundNumber - b.roundNumber) * dir);
  } else if (filters.sortOrder === 'desc') {
    records.sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt));
  }

  return records;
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

  if (['applied', 'under_review', 'shortlisted', 'assessment'].includes(app.stage)) {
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

export async function listOffers(
  ctx: RequestContext,
  filters: z.infer<typeof offersQuerySchema> = {}
) {
  const isStudent = ctx.role === 'student';
  const [offersRes, companiesRes, drivesRes, students, names] = await Promise.all([
    ctx.userClient
      .from(isStudent ? 'placement_offers_student' : 'placement_offers')
      .select('*')
      .order('issued_at', { ascending: false }),
    ctx.userClient
      .from(isStudent ? 'placement_companies_student' : 'placement_companies')
      .select('id, name'),
    ctx.userClient.from('placement_drives').select('id, title'),
    resolveStudentAcademicRecords(ctx, isStudent ? ctx.userId : undefined),
    fetchPeopleNameMap(ctx),
  ]);
  if (offersRes.error) throw offersRes.error;
  if (companiesRes.error) throw companiesRes.error;
  if (drivesRes.error) throw drivesRes.error;

  const companyMap = new Map(
    ((companiesRes.data ?? []) as Array<{ id: string; name: string }>).map((c) => [c.id, c.name])
  );
  const driveMap = new Map(
    ((drivesRes.data ?? []) as Array<{ id: string; title: string }>).map((d) => [d.id, d.title])
  );
  const profileMap = new Map(students.map((s) => [s.userId, s]));

  let records = ((offersRes.data ?? []) as OfferRow[]).map((row) => {
    const prof = profileMap.get(row.student_user_id);
    return {
      ...mapOffer(row),
      studentName: prof?.fullName ?? names.get(row.student_user_id) ?? 'Student',
      rollNumber: prof?.rollNumber ?? null,
      department: prof?.department ?? null,
      companyName: companyMap.get(row.company_id) ?? null,
      driveTitle: driveMap.get(row.drive_id) ?? null,
    };
  });

  if (filters.status) records = records.filter((o) => o.status === filters.status);
  if (filters.companyId) records = records.filter((o) => o.companyId === filters.companyId);
  if (filters.search) {
    const q = filters.search.toLowerCase();
    records = records.filter(
      (o) =>
        (o.studentName ?? '').toLowerCase().includes(q) ||
        (o.rollNumber ?? '').toLowerCase().includes(q) ||
        (o.companyName ?? '').toLowerCase().includes(q) ||
        o.offeredRole.toLowerCase().includes(q) ||
        (o.offerReference ?? '').toLowerCase().includes(q)
    );
  }

  const order = filters.sortOrder === 'asc' ? 1 : -1;
  if (filters.sortBy === 'packageCtcLpa') {
    records.sort((a, b) => (a.packageCtcLpa - b.packageCtcLpa) * order);
  } else if (filters.sortBy === 'offerDeadline') {
    const dir = filters.sortOrder === 'desc' ? -1 : 1;
    records.sort((a, b) => (a.offerDeadline ?? '9999-12-31').localeCompare(b.offerDeadline ?? '9999-12-31') * dir);
  } else if (filters.sortOrder === 'asc') {
    records.sort((a, b) => a.issuedAt.localeCompare(b.issuedAt));
  }

  return records;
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
    throw new ApiError(
      422,
      'INVALID_STAGE',
      'Cannot issue offer for a rejected or withdrawn application.'
    );
  }

  const { data: existingActive, error: activeCheckErr } = await ctx.userClient
    .from('placement_offers')
    .select('id, status')
    .eq('application_id', applicationId)
    .in('status', ['pending', 'accepted'])
    .maybeSingle();
  if (activeCheckErr) throw activeCheckErr;
  if (existingActive) {
    throw new ApiError(
      409,
      'DUPLICATE_ACTIVE_OFFER',
      'An active offer already exists for this application. Revoke or expire it before issuing a new offer.'
    );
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
      throw new ApiError(
        409,
        'DUPLICATE_ACTIVE_OFFER',
        'An active offer already exists for this application. Revoke or expire it before issuing a new offer.'
      );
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
  if (ctx.role === 'student') {
    const { data: existing, error: fetchErr } = await ctx.userClient
      .from('placement_offers_student')
      .select('*')
      .eq('id', offerId)
      .maybeSingle();
    if (fetchErr) throw fetchErr;
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Offer not found.');
    if (existing.student_user_id !== ctx.userId) {
      throw new ApiError(403, 'FORBIDDEN', 'Students can only respond to their own offers.');
    }

    const { data, error } = await ctx.userClient.rpc('placement_student_respond_offer', {
      p_offer_id: offerId,
      p_status: input.status,
    });
    if (error) {
      if (error.message?.includes('OFFER_EXPIRED')) {
        throw new ApiError(
          422,
          'OFFER_EXPIRED',
          'The response deadline for this placement offer has already passed.'
        );
      }
      if (error.message?.includes('ALREADY_PLACED')) {
        throw new ApiError(
          422,
          'ALREADY_PLACED',
          'You have already accepted an active placement offer under institutional placement policy.'
        );
      }
      if (error.message?.includes('INVALID_OFFER_TRANSITION')) {
        throw new ApiError(
          422,
          'INVALID_OFFER_TRANSITION',
          'Students can only accept or decline a pending offer.'
        );
      }
      if (error.message?.includes('NOT_FOUND')) {
        throw new ApiError(404, 'NOT_FOUND', 'Offer not found.');
      }
      if (error.message?.includes('FORBIDDEN')) {
        throw new ApiError(403, 'FORBIDDEN', 'Students can only respond to their own offers.');
      }
      throw error;
    }

    await audit(ctx, 'placement.offer_status_updated', 'placement_offer', offerId, {
      status: input.status,
    });
    return mapOffer(data as OfferRow);
  }

  const { data: existing, error: fetchErr } = await ctx.userClient
    .from('placement_offers')
    .select('*')
    .eq('id', offerId)
    .maybeSingle();
  if (fetchErr) throw fetchErr;
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Offer not found.');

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
  if (error) {
    if ((error as { code?: string }).code === '23505') {
      throw new ApiError(
        409,
        'DUPLICATE_ACTIVE_OFFER',
        'Another active offer already exists for this application.'
      );
    }
    throw error;
  }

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

function inDateRange(iso: string, from?: string, to?: string): boolean {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return false;
  if (from) {
    const fromTs = new Date(`${from}T00:00:00.000Z`).getTime();
    if (ts < fromTs) return false;
  }
  if (to) {
    const toTs = new Date(`${to}T23:59:59.999Z`).getTime();
    if (ts > toTs) return false;
  }
  return true;
}

export async function getOverviewAndReports(
  ctx: RequestContext,
  filters: z.infer<typeof reportsQuerySchema> = {}
) {
  const [
    allProfiles,
    companiesRes,
    drivesRes,
    rulesRes,
    appsRes,
    interviewsRes,
    offersRes,
    historyRes,
    names,
  ] = await Promise.all([
    resolveStudentAcademicRecords(ctx),
    ctx.userClient.from('placement_companies').select('*'),
    ctx.userClient.from('placement_drives').select('*').order('created_at', { ascending: false }),
    ctx.userClient.from('placement_eligibility_rules').select('*'),
    ctx.userClient.from('placement_applications').select('*'),
    ctx.userClient.from('placement_interviews').select('*').order('scheduled_at', { ascending: true }),
    ctx.userClient.from('placement_offers').select('*'),
    ctx.userClient
      .from('placement_application_history')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(12),
    fetchPeopleNameMap(ctx),
  ]);

  if (companiesRes.error) throw companiesRes.error;
  if (drivesRes.error) throw drivesRes.error;
  if (rulesRes.error) throw rulesRes.error;
  if (appsRes.error) throw appsRes.error;
  if (interviewsRes.error) throw interviewsRes.error;
  if (offersRes.error) throw offersRes.error;
  if (historyRes.error) throw historyRes.error;

  const companies = (companiesRes.data ?? []) as CompanyRow[];
  const drives = (drivesRes.data ?? []) as DriveRow[];
  const rules = (rulesRes.data ?? []) as RuleRow[];
  const allApps = (appsRes.data ?? []) as ApplicationRow[];
  const interviews = (interviewsRes.data ?? []) as InterviewRow[];
  const allOffers = (offersRes.data ?? []) as OfferRow[];
  const historyRows = (historyRes.data ?? []) as ApplicationHistoryRow[];

  const deptFilter = filters.department?.trim();
  const profiles = deptFilter
    ? allProfiles.filter((p) => p.department.toLowerCase() === deptFilter.toLowerCase())
    : allProfiles;
  const scopedStudentIds = new Set(profiles.map((p) => p.userId));
  const profileByUser = new Map(allProfiles.map((p) => [p.userId, p]));

  const restrictToScopedStudents = Boolean(deptFilter) || ctx.role === 'hod';
  const apps = allApps.filter(
    (a) =>
      (!restrictToScopedStudents || scopedStudentIds.has(a.student_user_id)) &&
      inDateRange(a.applied_at, filters.from, filters.to)
  );
  const offers = allOffers.filter(
    (o) =>
      (!restrictToScopedStudents || scopedStudentIds.has(o.student_user_id)) &&
      inDateRange(o.issued_at, filters.from, filters.to)
  );

  const ruleMap = new Map(rules.map((r) => [r.drive_id, mapRule(r)]));
  const companyMap = new Map(companies.map((c) => [c.id, c]));
  const driveMap = new Map(drives.map((d) => [d.id, d]));
  const appMap = new Map(allApps.map((a) => [a.id, a]));

  const acceptedOffers = offers.filter((o) => o.status === 'accepted');
  const placedIds = new Set(acceptedOffers.map((o) => o.student_user_id));

  const openDrives = drives.filter((d) => d.status === 'open');
  const eligibleCount = profiles.filter((stu) =>
    openDrives.some((d) =>
      evaluateEligibility(stu, ruleMap.get(d.id) ?? mapRule(undefined), placedIds.has(stu.userId))
        .eligible
    )
  ).length;

  const activeApps = apps.filter((a) => a.stage !== 'withdrawn');
  const shortlistedStages = new Set(['shortlisted', 'assessment', 'interview', 'selected']);
  const shortlistedCandidates = activeApps.filter((a) => shortlistedStages.has(a.stage)).length;
  const underReviewCount = activeApps.filter((a) => a.stage === 'under_review').length;
  const interviewStageCount = activeApps.filter((a) => a.stage === 'interview').length;
  const selectedIds = new Set(
    activeApps.filter((a) => a.stage === 'selected').map((a) => a.student_user_id)
  );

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

  const totalAppsCount = activeApps.length;
  const interviewCandidatesCount = activeApps.filter((a) =>
    ['interview', 'selected'].includes(a.stage)
  ).length;
  const shortlistRatePct =
    totalAppsCount > 0 ? Number(((shortlistedCandidates / totalAppsCount) * 100).toFixed(1)) : 0;
  const interviewRatePct =
    totalAppsCount > 0 ? Number(((interviewCandidatesCount / totalAppsCount) * 100).toFixed(1)) : 0;
  const selectionRatePct =
    totalAppsCount > 0 ? Number(((selectedIds.size / totalAppsCount) * 100).toFixed(1)) : 0;
  const offerAcceptancePct =
    offers.length > 0 ? Number(((acceptedOffers.length / offers.length) * 100).toFixed(1)) : 0;

  const companyReports = companies.map((c) => {
    const cDrives = drives.filter((d) => d.company_id === c.id);
    const dIds = new Set(cDrives.map((d) => d.id));
    const cApps = activeApps.filter((a) => dIds.has(a.drive_id));
    const cOffers = offers.filter((o) => o.company_id === c.id);
    const cAccepted = cOffers.filter((o) => o.status === 'accepted');
    const cPkgs = cOffers
      .filter((o) => o.status !== 'revoked')
      .map((o) => Number(o.package_ctc_lpa));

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
    const dIds = new Set(dProfiles.map((p) => p.userId));
    const dEligible = dProfiles.filter((stu) =>
      openDrives.some((d) =>
        evaluateEligibility(stu, ruleMap.get(d.id) ?? mapRule(undefined), placedIds.has(stu.userId))
          .eligible
      )
    ).length;
    const dApplicants = new Set(
      activeApps.filter((a) => dIds.has(a.student_user_id)).map((a) => a.student_user_id)
    );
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

  const batchSet = Array.from(new Set(profiles.map((p) => p.batch || 'General'))).sort();
  const batchReports = batchSet.map((batch) => {
    const bProfiles = profiles.filter((p) => (p.batch || 'General') === batch);
    const bIds = new Set(bProfiles.map((p) => p.userId));
    const bEligible = bProfiles.filter((stu) =>
      openDrives.some((d) =>
        evaluateEligibility(stu, ruleMap.get(d.id) ?? mapRule(undefined), placedIds.has(stu.userId))
          .eligible
      )
    ).length;
    const bApplicants = new Set(
      activeApps.filter((a) => bIds.has(a.student_user_id)).map((a) => a.student_user_id)
    );
    const bAccepted = acceptedOffers.filter((o) => bIds.has(o.student_user_id));
    const bPlacedIds = new Set(bAccepted.map((o) => o.student_user_id));
    const bPkgs = bAccepted.map((o) => Number(o.package_ctc_lpa));

    return {
      batch,
      totalStudents: bProfiles.length,
      eligibleStudents: bEligible,
      applicantsCount: bApplicants.size,
      placedStudents: bPlacedIds.size,
      placementPercentage:
        bProfiles.length > 0 ? Number(((bPlacedIds.size / bProfiles.length) * 100).toFixed(1)) : 0,
      avgPackageLpa:
        bPkgs.length > 0 ? Number((bPkgs.reduce((s, p) => s + p, 0) / bPkgs.length).toFixed(2)) : 0,
      highestPackageLpa: bPkgs.length > 0 ? Math.max(...bPkgs) : 0,
    };
  });

  const packageBuckets = [
    { label: '< 5 LPA', min: 0, max: 5 },
    { label: '5 - 10 LPA', min: 5, max: 10 },
    { label: '10 - 15 LPA', min: 10, max: 15 },
    { label: '15 - 20 LPA', min: 15, max: 20 },
    { label: '20+ LPA', min: 20, max: Number.POSITIVE_INFINITY },
  ];
  const packageDistribution = packageBuckets.map((bucket) => ({
    label: bucket.label,
    count: acceptedOffers.filter((o) => {
      const ctc = Number(o.package_ctc_lpa);
      return ctc >= bucket.min && ctc < bucket.max;
    }).length,
  }));

  const upcomingDeadlines = [...openDrives]
    .sort((a, b) => a.application_deadline.localeCompare(b.application_deadline))
    .slice(0, 6)
    .map((d) =>
      mapDrive(
        d,
        undefined,
        companyMap.get(d.company_id)?.name ?? null,
        activeApps.filter((a) => a.drive_id === d.id).length
      )
    );

  const driveReports = drives.map((d) => {
    const dApps = activeApps.filter((a) => a.drive_id === d.id);
    const dOffers = offers.filter((o) => o.drive_id === d.id);
    return {
      driveId: d.id,
      driveTitle: d.title,
      companyName: companyMap.get(d.company_id)?.name ?? 'Company',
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

  const upcomingInterviews = interviews
    .filter((i) => i.result === 'scheduled' || i.result === 'rescheduled')
    .slice(0, 6)
    .map((iv) => {
      const app = appMap.get(iv.application_id);
      const drive = app ? driveMap.get(app.drive_id) : undefined;
      const comp = drive ? companyMap.get(drive.company_id) : undefined;
      const stu = app ? profileByUser.get(app.student_user_id) : undefined;
      return {
        ...mapInterview(iv),
        studentName: app ? stu?.fullName ?? names.get(app.student_user_id) ?? 'Student' : 'Student',
        rollNumber: stu?.rollNumber ?? null,
        companyName: comp?.name ?? null,
        driveTitle: drive?.title ?? null,
      };
    });

  const recentActivities = historyRows.map((h) => {
    const app = appMap.get(h.application_id);
    const drive = app ? driveMap.get(app.drive_id) : undefined;
    const comp = drive ? companyMap.get(drive.company_id) : undefined;
    const stu = app ? profileByUser.get(app.student_user_id) : undefined;
    return {
      id: h.id,
      applicationId: h.application_id,
      studentName: app ? stu?.fullName ?? names.get(app.student_user_id) ?? 'Student' : 'Student',
      companyName: comp?.name ?? null,
      driveTitle: drive?.title ?? null,
      fromStage: h.from_stage,
      toStage: h.to_stage,
      note: h.note,
      createdAt: h.created_at,
    };
  });

  return {
    metrics: {
      totalStudents: profiles.length,
      eligibleStudents: eligibleCount,
      registeredCompanies: companies.filter((c) => c.status === 'active').length,
      activeDrives: openDrives.length,
      totalApplications: totalAppsCount,
      underReviewCount,
      shortlistedCandidates,
      interviewCount: interviewStageCount,
      selectedStudents: selectedIds.size,
      placedStudents: placedIds.size,
      totalOffers: offers.length,
      acceptedOffersCount: acceptedOffers.length,
      pendingOffersCount: offers.filter((o) => o.status === 'pending').length,
      declinedOffersCount: offers.filter((o) => o.status === 'declined').length,
      placementPercentage: Number(placementPct.toFixed(1)),
      averagePackageLpa: Number(avgPkg.toFixed(2)),
      medianPackageLpa: Number(medianPkg.toFixed(2)),
      minPackageLpa: Number(minPkg.toFixed(2)),
      highestPackageLpa: Number(maxPkg.toFixed(2)),
      shortlistRatePct,
      interviewRatePct,
      selectionRatePct,
      offerAcceptancePct,
    },
    upcomingInterviews,
    upcomingDeadlines,
    recentActivities,
    activeDrives: openDrives.slice(0, 6).map((d) =>
      mapDrive(
        d,
        undefined,
        companyMap.get(d.company_id)?.name ?? null,
        activeApps.filter((a) => a.drive_id === d.id).length
      )
    ),
    companyReports,
    departmentReports,
    batchReports,
    driveReports,
    packageDistribution,
  };
}
