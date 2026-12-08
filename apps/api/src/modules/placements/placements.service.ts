import type { z } from 'zod';
import { audit } from '../../core/audit.js';
import type { RequestContext } from '../../core/auth.js';
import { ApiError } from '../../core/errors.js';
import {
  getAcademicCatalog,
  getStudentAcademicById,
  getTenantStudentsWithAcademics,
} from './academicAdapter.js';
import {
  canTransitionApplicationStatus,
  evaluateStudentEligibility,
  type AcademicDataSource,
  type EligibilityCriteria,
  type StudentAcademicRecord,
} from './eligibility.js';
import type {
  analyticsQuerySchema,
  ApplicationStatus,
  applyDriveSchema,
  CompanyStatus,
  createAnnouncementSchema,
  createCompanySchema,
  createDriveSchema,
  DriveStatus,
  eligibilityRuleSchema,
  exportReportQuerySchema,
  JobType,
  listApplicationsQuerySchema,
  listCompaniesQuerySchema,
  listDrivesQuerySchema,
  updateApplicationStatusSchema,
  updateCompanySchema,
  updateDriveSchema,
} from './placements.schemas.js';

export interface CompanyDto {
  id: string;
  name: string;
  industry: string;
  website: string | null;
  location: string;
  description: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  status: CompanyStatus;
  createdAt: string;
  updatedAt: string;
  driveCount?: number;
  selectedCount?: number;
}

export interface DriveDto {
  id: string;
  companyId: string;
  companyName: string;
  companyIndustry?: string;
  title: string;
  jobDescription: string;
  jobType: JobType;
  workLocation: string;
  packageCtc: string;
  packageNumeric: number | null;
  positionsAvailable: number;
  applicationOpenAt: string;
  applicationCloseAt: string;
  driveDate: string | null;
  interviewDate: string | null;
  status: DriveStatus;
  createdAt: string;
  updatedAt: string;
  eligibility?: EligibilityCriteria;
  applicationCount?: number;
  selectedCount?: number;
  eligibleStudentCount?: number;
}

export interface ApplicationHistoryDto {
  id: string;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  changedBy: string | null;
  changedByName: string | null;
  note: string | null;
  changedAt: string;
}

export interface ApplicationDto {
  id: string;
  driveId: string;
  driveTitle: string;
  companyId: string;
  companyName: string;
  jobType: JobType;
  packageCtc: string;
  driveDate: string | null;
  interviewDate: string | null;
  studentId: string;
  studentName: string;
  studentRegNo: string;
  studentDepartment: string;
  studentProgram: string;
  studentBatch: string;
  studentCgpa: number;
  status: ApplicationStatus;
  studentNote: string | null;
  officerNote: string | null;
  offerCtc: string | null;
  appliedAt: string;
  withdrawnAt: string | null;
  statusUpdatedAt: string;
  history?: ApplicationHistoryDto[];
}

export interface AnnouncementDto {
  id: string;
  driveId: string | null;
  driveTitle: string | null;
  title: string;
  body: string;
  audienceDepartments: string[];
  publishedAt: string;
}

const DEFAULT_ELIGIBILITY: EligibilityCriteria = {
  allowedDepartments: [],
  allowedPrograms: [],
  allowedBatches: [],
  graduationYears: [],
  minCgpa: 0,
  maxBacklogs: 0,
  additionalNotes: null,
};

function mapCompany(row: Record<string, unknown>): CompanyDto {
  return {
    id: String(row.id),
    name: String(row.name),
    industry: String(row.industry),
    website: row.website ? String(row.website) : null,
    location: String(row.location),
    description: row.description ? String(row.description) : null,
    contactName: row.contact_name ? String(row.contact_name) : null,
    contactEmail: row.contact_email ? String(row.contact_email) : null,
    contactPhone: row.contact_phone ? String(row.contact_phone) : null,
    status: row.status as CompanyStatus,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapEligibility(row?: Record<string, unknown> | null): EligibilityCriteria {
  if (!row) return { ...DEFAULT_ELIGIBILITY };
  return {
    allowedDepartments: Array.isArray(row.allowed_departments)
      ? row.allowed_departments.map(String)
      : [],
    allowedPrograms: Array.isArray(row.allowed_programs)
      ? row.allowed_programs.map(String)
      : [],
    allowedBatches: Array.isArray(row.allowed_batches)
      ? row.allowed_batches.map(String)
      : [],
    graduationYears: Array.isArray(row.graduation_years)
      ? row.graduation_years.map(Number)
      : [],
    minCgpa: row.min_cgpa !== null && row.min_cgpa !== undefined ? Number(row.min_cgpa) : 0,
    maxBacklogs:
      row.max_backlogs !== null && row.max_backlogs !== undefined ? Number(row.max_backlogs) : 0,
    additionalNotes: row.additional_notes ? String(row.additional_notes) : null,
  };
}

function mapDrive(row: Record<string, unknown>): DriveDto {
  const company = row.placement_companies as Record<string, unknown> | null | undefined;
  const rulesRaw = Array.isArray(row.placement_eligibility_rules)
    ? (row.placement_eligibility_rules[0] as Record<string, unknown> | undefined)
    : (row.placement_eligibility_rules as Record<string, unknown> | null | undefined);

  return {
    id: String(row.id),
    companyId: String(row.company_id),
    companyName: company?.name ? String(company.name) : 'Partner Company',
    companyIndustry: company?.industry ? String(company.industry) : undefined,
    title: String(row.title),
    jobDescription: String(row.job_description),
    jobType: row.job_type as JobType,
    workLocation: String(row.work_location),
    packageCtc: String(row.package_ctc),
    packageNumeric:
      row.package_numeric !== null && row.package_numeric !== undefined
        ? Number(row.package_numeric)
        : null,
    positionsAvailable: Number(row.positions_available ?? 1),
    applicationOpenAt: String(row.application_open_at),
    applicationCloseAt: String(row.application_close_at),
    driveDate: row.drive_date ? String(row.drive_date) : null,
    interviewDate: row.interview_date ? String(row.interview_date) : null,
    status: row.status as DriveStatus,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    eligibility: mapEligibility(rulesRaw),
  };
}

function mapPgError(err: unknown, conflictMessage: string): never {
  if (err && typeof err === 'object') {
    const code = (err as { code?: string }).code;
    const message = (err as { message?: string }).message ?? '';
    if (code === '23505') {
      throw new ApiError(409, 'CONFLICT', conflictMessage);
    }
    if (message.includes('INVALID_STATUS_TRANSITION')) {
      throw new ApiError(422, 'INVALID_STATUS_TRANSITION', 'This status transition is not allowed.');
    }
  }
  throw err;
}

export async function getCatalog(ctx: RequestContext) {
  const { students, academicDataSource } = await getTenantStudentsWithAcademics(ctx);
  return getAcademicCatalog(students, academicDataSource);
}

// ---------------------------------------------------------------
// Companies
// ---------------------------------------------------------------
export async function listCompanies(
  ctx: RequestContext,
  query: z.infer<typeof listCompaniesQuerySchema>
) {
  const { page, pageSize, search, industry, status } = query;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let req = ctx.userClient
    .from('placement_companies')
    .select('*', { count: 'exact' })
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null);

  if (status) req = req.eq('status', status);
  if (industry) req = req.eq('industry', industry);
  if (search) {
    req = req.or(`name.ilike.%${search}%,industry.ilike.%${search}%,location.ilike.%${search}%`);
  }

  const { data, error, count } = await req.order('name', { ascending: true }).range(from, to);
  if (error) throw error;

  const companies = (data ?? []).map((r) => mapCompany(r as Record<string, unknown>));

  if (companies.length > 0) {
    const companyIds = companies.map((c) => c.id);
    const { data: drivesData } = await ctx.userClient
      .from('placement_drives')
      .select('id, company_id')
      .eq('tenant_id', ctx.tenantId)
      .is('deleted_at', null)
      .in('company_id', companyIds);

    const driveCountByCompany = new Map<string, number>();
    const driveToCompany = new Map<string, string>();
    for (const d of (drivesData ?? []) as Array<{ id: string; company_id: string }>) {
      driveCountByCompany.set(d.company_id, (driveCountByCompany.get(d.company_id) ?? 0) + 1);
      driveToCompany.set(d.id, d.company_id);
    }

    const selectedByCompany = new Map<string, number>();
    if (ctx.role !== 'student' && ctx.role !== 'faculty' && driveToCompany.size > 0) {
      const { data: selectedApps } = await ctx.userClient
        .from('placement_applications')
        .select('drive_id')
        .eq('tenant_id', ctx.tenantId)
        .eq('status', 'selected')
        .in('drive_id', Array.from(driveToCompany.keys()));

      for (const app of (selectedApps ?? []) as Array<{ drive_id: string }>) {
        const compId = driveToCompany.get(app.drive_id);
        if (compId) {
          selectedByCompany.set(compId, (selectedByCompany.get(compId) ?? 0) + 1);
        }
      }
    }

    for (const c of companies) {
      c.driveCount = driveCountByCompany.get(c.id) ?? 0;
      c.selectedCount = selectedByCompany.get(c.id) ?? 0;
    }
  }

  return {
    data: companies,
    meta: { page, pageSize, total: count ?? 0 },
  };
}

export async function getCompany(ctx: RequestContext, id: string) {
  const { data, error } = await ctx.userClient
    .from('placement_companies')
    .select('*')
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new ApiError(404, 'NOT_FOUND', 'Company not found.');
  }

  const company = mapCompany(data as Record<string, unknown>);

  const { data: drivesData, error: drivesErr } = await ctx.userClient
    .from('placement_drives')
    .select('*, placement_companies(name, industry), placement_eligibility_rules(*)')
    .eq('tenant_id', ctx.tenantId)
    .eq('company_id', id)
    .is('deleted_at', null)
    .order('application_open_at', { ascending: false });

  if (drivesErr) throw drivesErr;

  const drives = (drivesData ?? []).map((r) => mapDrive(r as Record<string, unknown>));

  let totalApplications = 0;
  let totalSelected = 0;
  if (ctx.role !== 'student' && ctx.role !== 'faculty' && drives.length > 0) {
    const driveIds = drives.map((d) => d.id);
    const { data: appsData } = await ctx.userClient
      .from('placement_applications')
      .select('drive_id, status')
      .eq('tenant_id', ctx.tenantId)
      .in('drive_id', driveIds);

    const countsByDrive = new Map<string, { total: number; selected: number }>();
    for (const a of (appsData ?? []) as Array<{ drive_id: string; status: string }>) {
      const entry = countsByDrive.get(a.drive_id) ?? { total: 0, selected: 0 };
      if (a.status !== 'withdrawn') {
        entry.total += 1;
        totalApplications += 1;
      }
      if (a.status === 'selected') {
        entry.selected += 1;
        totalSelected += 1;
      }
      countsByDrive.set(a.drive_id, entry);
    }

    for (const d of drives) {
      const c = countsByDrive.get(d.id);
      d.applicationCount = c?.total ?? 0;
      d.selectedCount = c?.selected ?? 0;
    }
  }

  return {
    company: {
      ...company,
      driveCount: drives.length,
      selectedCount: totalSelected,
    },
    drives,
    history: {
      totalDrives: drives.length,
      totalApplications,
      totalSelected,
    },
  };
}

export async function createCompany(
  ctx: RequestContext,
  input: z.infer<typeof createCompanySchema>
): Promise<CompanyDto> {
  const { data, error } = await ctx.userClient
    .from('placement_companies')
    .insert({
      tenant_id: ctx.tenantId,
      name: input.name,
      industry: input.industry,
      website: input.website ?? null,
      location: input.location,
      description: input.description ?? null,
      contact_name: input.contactName ?? null,
      contact_email: input.contactEmail ?? null,
      contact_phone: input.contactPhone ?? null,
      status: 'active',
      created_by: ctx.userId,
    })
    .select('*')
    .single();

  if (error) {
    mapPgError(error, `A company named "${input.name}" already exists in this institution.`);
  }

  const company = mapCompany(data as Record<string, unknown>);
  await audit(ctx, 'placement.company.created', 'placement_company', company.id, {
    name: company.name,
    industry: company.industry,
  });

  return company;
}

export async function updateCompany(
  ctx: RequestContext,
  id: string,
  input: z.infer<typeof updateCompanySchema>
): Promise<CompanyDto> {
  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.industry !== undefined) patch.industry = input.industry;
  if (input.website !== undefined) patch.website = input.website;
  if (input.location !== undefined) patch.location = input.location;
  if (input.description !== undefined) patch.description = input.description;
  if (input.contactName !== undefined) patch.contact_name = input.contactName;
  if (input.contactEmail !== undefined) patch.contact_email = input.contactEmail;
  if (input.contactPhone !== undefined) patch.contact_phone = input.contactPhone;

  if (Object.keys(patch).length === 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'No company fields supplied to update.');
  }

  const { data, error } = await ctx.userClient
    .from('placement_companies')
    .update(patch)
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .select('*')
    .maybeSingle();

  if (error) {
    mapPgError(error, 'A company with that name already exists in this institution.');
  }
  if (!data) {
    throw new ApiError(404, 'NOT_FOUND', 'Company not found.');
  }

  const company = mapCompany(data as Record<string, unknown>);
  await audit(ctx, 'placement.company.updated', 'placement_company', company.id, {
    updatedFields: Object.keys(patch),
  });

  return company;
}

export async function setCompanyStatus(
  ctx: RequestContext,
  id: string,
  status: CompanyStatus
): Promise<CompanyDto> {
  if (status === 'archived') {
    const { data: openDrives } = await ctx.userClient
      .from('placement_drives')
      .select('id')
      .eq('tenant_id', ctx.tenantId)
      .eq('company_id', id)
      .eq('status', 'published')
      .is('deleted_at', null);

    if ((openDrives ?? []).length > 0) {
      throw new ApiError(
        422,
        'COMPANY_HAS_PUBLISHED_DRIVES',
        'Close or unpublish active placement drives before archiving this company.'
      );
    }
  }

  const { data, error } = await ctx.userClient
    .from('placement_companies')
    .update({ status })
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .select('*')
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new ApiError(404, 'NOT_FOUND', 'Company not found.');
  }

  const company = mapCompany(data as Record<string, unknown>);
  await audit(
    ctx,
    status === 'archived' ? 'placement.company.archived' : 'placement.company.restored',
    'placement_company',
    company.id
  );

  return company;
}

// ---------------------------------------------------------------
// Drives & Eligibility
// ---------------------------------------------------------------
export async function listDrives(
  ctx: RequestContext,
  query: z.infer<typeof listDrivesQuerySchema>
) {
  const { page, pageSize, search, status, jobType, companyId } = query;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let req = ctx.userClient
    .from('placement_drives')
    .select('*, placement_companies(name, industry), placement_eligibility_rules(*)', {
      count: 'exact',
    })
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null);

  if (status) req = req.eq('status', status);
  if (jobType) req = req.eq('job_type', jobType);
  if (companyId) req = req.eq('company_id', companyId);
  if (search) {
    req = req.or(`title.ilike.%${search}%,work_location.ilike.%${search}%`);
  }

  const { data, error, count } = await req
    .order('application_close_at', { ascending: true })
    .range(from, to);

  if (error) throw error;

  const drives = (data ?? []).map((r) => mapDrive(r as Record<string, unknown>));

  if (drives.length > 0) {
    const driveIds = drives.map((d) => d.id);
    if (ctx.role !== 'student' && ctx.role !== 'faculty') {
      const [{ data: appsData }, { students }] = await Promise.all([
        ctx.userClient
          .from('placement_applications')
          .select('drive_id, status')
          .eq('tenant_id', ctx.tenantId)
          .in('drive_id', driveIds),
        getTenantStudentsWithAcademics(ctx),
      ]);

      const appCounts = new Map<string, { total: number; selected: number }>();
      for (const a of (appsData ?? []) as Array<{ drive_id: string; status: string }>) {
        const entry = appCounts.get(a.drive_id) ?? { total: 0, selected: 0 };
        if (a.status !== 'withdrawn') entry.total += 1;
        if (a.status === 'selected') entry.selected += 1;
        appCounts.set(a.drive_id, entry);
      }

      for (const d of drives) {
        const c = appCounts.get(d.id);
        d.applicationCount = c?.total ?? 0;
        d.selectedCount = c?.selected ?? 0;
        const rules = d.eligibility ?? DEFAULT_ELIGIBILITY;
        d.eligibleStudentCount = students.filter(
          (s) => evaluateStudentEligibility(s, rules).eligible
        ).length;
      }
    }
  }

  return {
    data: drives,
    meta: { page, pageSize, total: count ?? 0 },
  };
}

export async function getDrive(ctx: RequestContext, id: string) {
  const { data, error } = await ctx.userClient
    .from('placement_drives')
    .select('*, placement_companies(*), placement_eligibility_rules(*)')
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new ApiError(404, 'NOT_FOUND', 'Placement drive not found.');
  }

  const drive = mapDrive(data as Record<string, unknown>);
  const companyRaw = (data as Record<string, unknown>).placement_companies as Record<
    string,
    unknown
  > | null;
  const company = companyRaw ? mapCompany(companyRaw) : null;

  let eligibilitySummary: {
    eligibleCount: number;
    ineligibleCount: number;
    totalStudents: number;
    academicDataSource: AcademicDataSource;
  } | null = null;

  if (ctx.role !== 'student' && ctx.role !== 'faculty') {
    const [{ students, academicDataSource }, { data: appsData }] = await Promise.all([
      getTenantStudentsWithAcademics(ctx),
      ctx.userClient
        .from('placement_applications')
        .select('status')
        .eq('tenant_id', ctx.tenantId)
        .eq('drive_id', id),
    ]);

    const rules = drive.eligibility ?? DEFAULT_ELIGIBILITY;
    let eligibleCount = 0;
    for (const s of students) {
      if (evaluateStudentEligibility(s, rules).eligible) eligibleCount += 1;
    }

    eligibilitySummary = {
      eligibleCount,
      ineligibleCount: students.length - eligibleCount,
      totalStudents: students.length,
      academicDataSource,
    };

    const nonWithdrawn = (appsData ?? []).filter(
      (a: { status: string }) => a.status !== 'withdrawn'
    ).length;
    const selected = (appsData ?? []).filter(
      (a: { status: string }) => a.status === 'selected'
    ).length;
    drive.applicationCount = nonWithdrawn;
    drive.selectedCount = selected;
    drive.eligibleStudentCount = eligibleCount;
  }

  return {
    drive,
    company,
    eligibilitySummary,
  };
}

export async function createDrive(
  ctx: RequestContext,
  input: z.infer<typeof createDriveSchema>
): Promise<DriveDto> {
  const { data: company, error: compErr } = await ctx.userClient
    .from('placement_companies')
    .select('id, status')
    .eq('id', input.companyId)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .maybeSingle();

  if (compErr) throw compErr;
  if (!company) {
    throw new ApiError(404, 'COMPANY_NOT_FOUND', 'Associated company was not found.');
  }
  if (company.status !== 'active') {
    throw new ApiError(
      422,
      'COMPANY_ARCHIVED',
      'Cannot create a placement drive for an archived company.'
    );
  }

  const { data: driveRow, error: driveErr } = await ctx.userClient
    .from('placement_drives')
    .insert({
      tenant_id: ctx.tenantId,
      company_id: input.companyId,
      title: input.title,
      job_description: input.jobDescription,
      job_type: input.jobType,
      work_location: input.workLocation,
      package_ctc: input.packageCtc,
      package_numeric: input.packageNumeric ?? null,
      positions_available: input.positionsAvailable,
      application_open_at: input.applicationOpenAt,
      application_close_at: input.applicationCloseAt,
      drive_date: input.driveDate ?? null,
      interview_date: input.interviewDate ?? null,
      status: 'draft',
      created_by: ctx.userId,
    })
    .select('*')
    .single();

  if (driveErr) throw driveErr;

  const elig = input.eligibility ?? DEFAULT_ELIGIBILITY;
  const { error: eligErr } = await ctx.userClient.from('placement_eligibility_rules').insert({
    tenant_id: ctx.tenantId,
    drive_id: driveRow.id,
    allowed_departments: elig.allowedDepartments,
    allowed_programs: elig.allowedPrograms,
    allowed_batches: elig.allowedBatches,
    graduation_years: elig.graduationYears,
    min_cgpa: elig.minCgpa,
    max_backlogs: elig.maxBacklogs,
    additional_notes: elig.additionalNotes ?? null,
  });

  if (eligErr) throw eligErr;

  await audit(ctx, 'placement.drive.created', 'placement_drive', String(driveRow.id), {
    title: input.title,
    companyId: input.companyId,
  });

  const detail = await getDrive(ctx, String(driveRow.id));
  return detail.drive;
}

export async function updateDrive(
  ctx: RequestContext,
  id: string,
  input: z.infer<typeof updateDriveSchema>
): Promise<DriveDto> {
  const { data: existing, error: fetchErr } = await ctx.userClient
    .from('placement_drives')
    .select('*')
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .maybeSingle();

  if (fetchErr) throw fetchErr;
  if (!existing) {
    throw new ApiError(404, 'NOT_FOUND', 'Placement drive not found.');
  }

  if (existing.status === 'archived') {
    throw new ApiError(422, 'DRIVE_ARCHIVED', 'Archived drives cannot be modified.');
  }

  const nextOpen = input.applicationOpenAt ?? String(existing.application_open_at);
  const nextClose = input.applicationCloseAt ?? String(existing.application_close_at);
  const nextDriveDate =
    input.driveDate !== undefined ? input.driveDate : (existing.drive_date as string | null);
  const nextInterviewDate =
    input.interviewDate !== undefined
      ? input.interviewDate
      : (existing.interview_date as string | null);

  if (new Date(nextClose) <= new Date(nextOpen)) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'Application closing date must be after opening date.'
    );
  }
  if (nextDriveDate && new Date(nextDriveDate) < new Date(nextOpen)) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'Drive date cannot be earlier than application opening date.'
    );
  }
  if (nextDriveDate && nextInterviewDate && new Date(nextInterviewDate) < new Date(nextDriveDate)) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'Interview date cannot be earlier than the drive date.'
    );
  }

  const patch: Record<string, unknown> = {};
  if (input.companyId !== undefined) patch.company_id = input.companyId;
  if (input.title !== undefined) patch.title = input.title;
  if (input.jobDescription !== undefined) patch.job_description = input.jobDescription;
  if (input.jobType !== undefined) patch.job_type = input.jobType;
  if (input.workLocation !== undefined) patch.work_location = input.workLocation;
  if (input.packageCtc !== undefined) patch.package_ctc = input.packageCtc;
  if (input.packageNumeric !== undefined) patch.package_numeric = input.packageNumeric;
  if (input.positionsAvailable !== undefined) patch.positions_available = input.positionsAvailable;
  if (input.applicationOpenAt !== undefined) patch.application_open_at = input.applicationOpenAt;
  if (input.applicationCloseAt !== undefined) patch.application_close_at = input.applicationCloseAt;
  if (input.driveDate !== undefined) patch.drive_date = input.driveDate;
  if (input.interviewDate !== undefined) patch.interview_date = input.interviewDate;

  if (Object.keys(patch).length > 0) {
    const { error: updateErr } = await ctx.userClient
      .from('placement_drives')
      .update(patch)
      .eq('id', id)
      .eq('tenant_id', ctx.tenantId);
    if (updateErr) throw updateErr;
  }

  if (input.eligibility) {
    await updateDriveEligibility(ctx, id, input.eligibility);
  }

  await audit(ctx, 'placement.drive.updated', 'placement_drive', id, {
    updatedFields: Object.keys(patch),
  });

  const detail = await getDrive(ctx, id);
  return detail.drive;
}

export async function transitionDriveStatus(
  ctx: RequestContext,
  id: string,
  targetStatus: DriveStatus
): Promise<DriveDto> {
  const { data: existing, error: fetchErr } = await ctx.userClient
    .from('placement_drives')
    .select('id, status, company_id')
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .maybeSingle();

  if (fetchErr) throw fetchErr;
  if (!existing) {
    throw new ApiError(404, 'NOT_FOUND', 'Placement drive not found.');
  }

  const current = existing.status as DriveStatus;
  const allowed: Record<DriveStatus, DriveStatus[]> = {
    draft: ['published', 'archived'],
    published: ['draft', 'closed', 'archived'],
    closed: ['published', 'archived'],
    archived: [],
  };

  if (!allowed[current].includes(targetStatus)) {
    throw new ApiError(
      422,
      'INVALID_DRIVE_STATUS_TRANSITION',
      `Cannot transition drive from ${current} to ${targetStatus}.`
    );
  }

  if (targetStatus === 'published') {
    const { data: company } = await ctx.userClient
      .from('placement_companies')
      .select('status')
      .eq('id', existing.company_id)
      .eq('tenant_id', ctx.tenantId)
      .is('deleted_at', null)
      .maybeSingle();

    if (!company || company.status !== 'active') {
      throw new ApiError(
        422,
        'COMPANY_ARCHIVED',
        'Cannot publish a drive for an archived company.'
      );
    }
  }

  if (targetStatus === 'draft' && current === 'published') {
    const { data: apps } = await ctx.userClient
      .from('placement_applications')
      .select('id')
      .eq('tenant_id', ctx.tenantId)
      .eq('drive_id', id)
      .neq('status', 'withdrawn')
      .limit(1);

    if ((apps ?? []).length > 0) {
      throw new ApiError(
        422,
        'DRIVE_HAS_APPLICATIONS',
        'Drives with active student applications cannot be unpublished back to draft. Close the drive instead.'
      );
    }
  }

  const { error: updateErr } = await ctx.userClient
    .from('placement_drives')
    .update({ status: targetStatus })
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId);

  if (updateErr) throw updateErr;

  await audit(ctx, `placement.drive.${targetStatus}`, 'placement_drive', id, {
    from: current,
    to: targetStatus,
  });

  const detail = await getDrive(ctx, id);
  return detail.drive;
}

export async function getDriveEligibility(ctx: RequestContext, driveId: string) {
  const { drive } = await getDrive(ctx, driveId);
  const rules = drive.eligibility ?? DEFAULT_ELIGIBILITY;
  const { students, academicDataSource } = await getTenantStudentsWithAcademics(ctx);

  const evaluations = students.map((student) => {
    const res = evaluateStudentEligibility(student, rules);
    return {
      ...student,
      eligible: res.eligible,
      reasons: res.reasons,
    };
  });

  const eligibleStudents = evaluations.filter((e) => e.eligible);
  const ineligibleStudents = evaluations.filter((e) => !e.eligible);

  return {
    driveId,
    driveTitle: drive.title,
    rules,
    academicDataSource,
    summary: {
      totalStudents: evaluations.length,
      eligibleCount: eligibleStudents.length,
      ineligibleCount: ineligibleStudents.length,
    },
    students: evaluations,
  };
}

export async function updateDriveEligibility(
  ctx: RequestContext,
  driveId: string,
  input: z.infer<typeof eligibilityRuleSchema>
): Promise<EligibilityCriteria> {
  const { data: drive, error: driveErr } = await ctx.userClient
    .from('placement_drives')
    .select('id')
    .eq('id', driveId)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .maybeSingle();

  if (driveErr) throw driveErr;
  if (!drive) {
    throw new ApiError(404, 'NOT_FOUND', 'Placement drive not found.');
  }

  const payload = {
    tenant_id: ctx.tenantId,
    drive_id: driveId,
    allowed_departments: input.allowedDepartments,
    allowed_programs: input.allowedPrograms,
    allowed_batches: input.allowedBatches,
    graduation_years: input.graduationYears,
    min_cgpa: input.minCgpa,
    max_backlogs: input.maxBacklogs,
    additional_notes: input.additionalNotes ?? null,
  };

  const { data, error } = await ctx.userClient
    .from('placement_eligibility_rules')
    .upsert(payload, { onConflict: 'drive_id' })
    .select('*')
    .single();

  if (error) throw error;

  await audit(ctx, 'placement.eligibility.updated', 'placement_drive', driveId, {
    minCgpa: input.minCgpa,
    maxBacklogs: input.maxBacklogs,
    allowedDepartments: input.allowedDepartments,
  });

  return mapEligibility(data as Record<string, unknown>);
}

// ---------------------------------------------------------------
// Applications & Status Tracking
// ---------------------------------------------------------------
async function hydrateApplications(
  ctx: RequestContext,
  rows: Array<Record<string, unknown>>
): Promise<ApplicationDto[]> {
  if (rows.length === 0) return [];
  const { students } = await getTenantStudentsWithAcademics(ctx);
  const studentMap = new Map<string, StudentAcademicRecord>();
  for (const s of students) studentMap.set(s.studentId, s);

  return rows.map((row) => {
    const drive = row.placement_drives as Record<string, unknown> | null;
    const company = drive?.placement_companies as Record<string, unknown> | null;
    const studentId = String(row.student_id);
    const stu = studentMap.get(studentId);

    return {
      id: String(row.id),
      driveId: String(row.drive_id),
      driveTitle: drive?.title ? String(drive.title) : 'Placement Drive',
      companyId: drive?.company_id ? String(drive.company_id) : '',
      companyName: company?.name ? String(company.name) : 'Partner Company',
      jobType: (drive?.job_type as JobType) ?? 'full_time',
      packageCtc: drive?.package_ctc ? String(drive.package_ctc) : '',
      driveDate: drive?.drive_date ? String(drive.drive_date) : null,
      interviewDate: drive?.interview_date ? String(drive.interview_date) : null,
      studentId,
      studentName: stu?.fullName ?? 'Student',
      studentRegNo: stu?.regNo ?? 'N/A',
      studentDepartment: stu?.department ?? 'Unknown',
      studentProgram: stu?.program ?? 'Unknown',
      studentBatch: stu?.batch ?? 'Unknown',
      studentCgpa: stu?.cgpa ?? 0,
      status: row.status as ApplicationStatus,
      studentNote: row.student_note ? String(row.student_note) : null,
      officerNote: row.officer_note ? String(row.officer_note) : null,
      offerCtc: row.offer_ctc ? String(row.offer_ctc) : null,
      appliedAt: String(row.applied_at),
      withdrawnAt: row.withdrawn_at ? String(row.withdrawn_at) : null,
      statusUpdatedAt: String(row.status_updated_at),
    };
  });
}

export async function listApplications(
  ctx: RequestContext,
  query: z.infer<typeof listApplicationsQuerySchema>
) {
  const { page, pageSize, driveId, status, department, search } = query;

  let req = ctx.userClient
    .from('placement_applications')
    .select(
      '*, placement_drives(id, title, company_id, job_type, package_ctc, drive_date, interview_date, placement_companies(name))'
    )
    .eq('tenant_id', ctx.tenantId);

  if (ctx.role === 'student') {
    req = req.eq('student_id', ctx.userId);
  }
  if (driveId) req = req.eq('drive_id', driveId);
  if (status) req = req.eq('status', status);

  const { data, error } = await req.order('applied_at', { ascending: false });
  if (error) throw error;

  let hydrated = await hydrateApplications(
    ctx,
    (data ?? []) as Array<Record<string, unknown>>
  );

  if (department) {
    const targetDept = department.trim().toUpperCase();
    hydrated = hydrated.filter((a) => a.studentDepartment.toUpperCase() === targetDept);
  }

  if (search) {
    const q = search.trim().toLowerCase();
    hydrated = hydrated.filter(
      (a) =>
        a.studentName.toLowerCase().includes(q) ||
        a.studentRegNo.toLowerCase().includes(q) ||
        a.companyName.toLowerCase().includes(q) ||
        a.driveTitle.toLowerCase().includes(q)
    );
  }

  const total = hydrated.length;
  const from = (page - 1) * pageSize;
  const paged = hydrated.slice(from, from + pageSize);

  return {
    data: paged,
    meta: { page, pageSize, total },
  };
}

export async function getApplication(ctx: RequestContext, id: string): Promise<ApplicationDto> {
  let req = ctx.userClient
    .from('placement_applications')
    .select(
      '*, placement_drives(id, title, company_id, job_type, package_ctc, drive_date, interview_date, placement_companies(name))'
    )
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId);

  if (ctx.role === 'student') {
    req = req.eq('student_id', ctx.userId);
  }

  const { data, error } = await req.maybeSingle();
  if (error) throw error;
  if (!data) {
    throw new ApiError(404, 'NOT_FOUND', 'Application not found.');
  }

  const [hydrated] = await hydrateApplications(ctx, [data as Record<string, unknown>]);

  const [{ data: histData, error: histErr }, { data: peopleRows }] = await Promise.all([
    ctx.userClient
      .from('placement_application_history')
      .select('*')
      .eq('tenant_id', ctx.tenantId)
      .eq('application_id', id)
      .order('changed_at', { ascending: true }),
    ctx.userClient.from('people').select('id, full_name').eq('tenant_id', ctx.tenantId),
  ]);

  if (histErr) throw histErr;

  const peopleNames = new Map<string, string>();
  for (const p of (peopleRows ?? []) as Array<{ id: string; full_name: string }>) {
    peopleNames.set(p.id, p.full_name);
  }

  hydrated.history = (histData ?? []).map((h: Record<string, unknown>) => ({
    id: String(h.id),
    fromStatus: h.from_status ? (String(h.from_status) as ApplicationStatus) : null,
    toStatus: String(h.to_status) as ApplicationStatus,
    changedBy: h.changed_by ? String(h.changed_by) : null,
    changedByName: h.changed_by ? (peopleNames.get(String(h.changed_by)) ?? 'Staff') : null,
    note: h.note ? String(h.note) : null,
    changedAt: String(h.changed_at),
  }));

  return hydrated;
}

export async function applyToDrive(
  ctx: RequestContext,
  driveId: string,
  input: z.infer<typeof applyDriveSchema>
): Promise<ApplicationDto> {
  if (ctx.role !== 'student') {
    throw new ApiError(403, 'FORBIDDEN', 'Only students can apply for placement drives.');
  }

  const { data: driveRow, error: driveErr } = await ctx.userClient
    .from('placement_drives')
    .select('*, placement_companies(name, industry), placement_eligibility_rules(*)')
    .eq('id', driveId)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .maybeSingle();

  if (driveErr) throw driveErr;
  if (!driveRow) {
    throw new ApiError(404, 'NOT_FOUND', 'Placement drive not found.');
  }

  const drive = mapDrive(driveRow as Record<string, unknown>);
  if (drive.status !== 'published') {
    throw new ApiError(
      422,
      'DRIVE_NOT_OPEN',
      'Applications are only accepted for published placement drives.'
    );
  }

  const now = Date.now();
  if (now < new Date(drive.applicationOpenAt).getTime()) {
    throw new ApiError(
      422,
      'APPLICATIONS_NOT_OPEN_YET',
      'Applications for this drive have not opened yet.'
    );
  }
  if (now > new Date(drive.applicationCloseAt).getTime()) {
    throw new ApiError(
      422,
      'APPLICATION_DEADLINE_PASSED',
      'The application deadline for this drive has passed.'
    );
  }

  const { data: existingApp } = await ctx.userClient
    .from('placement_applications')
    .select('id, status')
    .eq('tenant_id', ctx.tenantId)
    .eq('drive_id', driveId)
    .eq('student_id', ctx.userId)
    .maybeSingle();

  if (existingApp) {
    throw new ApiError(
      409,
      'ALREADY_APPLIED',
      'You have already submitted an application for this drive.'
    );
  }

  const student = await getStudentAcademicById(ctx, ctx.userId);
  if (!student) {
    throw new ApiError(
      404,
      'STUDENT_PROFILE_NOT_FOUND',
      'Student directory record not found in your institution.'
    );
  }

  const rules = drive.eligibility ?? DEFAULT_ELIGIBILITY;
  const eligResult = evaluateStudentEligibility(student, rules);
  if (!eligResult.eligible) {
    throw new ApiError(422, 'NOT_ELIGIBLE', 'You do not meet the eligibility criteria for this drive.', {
      reasons: eligResult.reasons,
    });
  }

  const { data: inserted, error: insertErr } = await ctx.userClient
    .from('placement_applications')
    .insert({
      tenant_id: ctx.tenantId,
      drive_id: driveId,
      student_id: ctx.userId,
      status: 'applied',
      student_note: input.studentNote ?? null,
    })
    .select('id')
    .single();

  if (insertErr) {
    mapPgError(insertErr, 'You have already applied for this placement drive.');
  }

  await audit(ctx, 'placement.application.submitted', 'placement_application', String(inserted.id), {
    driveId,
  });

  return getApplication(ctx, String(inserted.id));
}

export async function updateApplicationStatus(
  ctx: RequestContext,
  id: string,
  input: z.infer<typeof updateApplicationStatusSchema>
): Promise<ApplicationDto> {
  const { data: existing, error: fetchErr } = await ctx.userClient
    .from('placement_applications')
    .select('id, status')
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .maybeSingle();

  if (fetchErr) throw fetchErr;
  if (!existing) {
    throw new ApiError(404, 'NOT_FOUND', 'Application not found.');
  }

  const currentStatus = existing.status as ApplicationStatus;
  if (!canTransitionApplicationStatus(currentStatus, input.status, ctx.role)) {
    throw new ApiError(
      422,
      'INVALID_STATUS_TRANSITION',
      `Cannot move application from "${currentStatus}" to "${input.status}".`
    );
  }

  const patch: Record<string, unknown> = {
    status: input.status,
  };
  if (input.officerNote !== undefined) patch.officer_note = input.officerNote;
  if (input.offerCtc !== undefined) patch.offer_ctc = input.offerCtc;

  const { error: updateErr } = await ctx.userClient
    .from('placement_applications')
    .update(patch)
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId);

  if (updateErr) {
    mapPgError(updateErr, 'Unable to update application status.');
  }

  await audit(ctx, 'placement.application.status_updated', 'placement_application', id, {
    fromStatus: currentStatus,
    toStatus: input.status,
  });

  return getApplication(ctx, id);
}

export async function withdrawApplication(
  ctx: RequestContext,
  id: string,
  reason: string | null | undefined
): Promise<ApplicationDto> {
  if (ctx.role !== 'student') {
    throw new ApiError(403, 'FORBIDDEN', 'Only students can withdraw their applications.');
  }

  const { data: existing, error: fetchErr } = await ctx.userClient
    .from('placement_applications')
    .select('id, status, student_id')
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .eq('student_id', ctx.userId)
    .maybeSingle();

  if (fetchErr) throw fetchErr;
  if (!existing) {
    throw new ApiError(404, 'NOT_FOUND', 'Application not found.');
  }

  const currentStatus = existing.status as ApplicationStatus;
  if (!canTransitionApplicationStatus(currentStatus, 'withdrawn', 'student')) {
    throw new ApiError(
      422,
      'INVALID_STATUS_TRANSITION',
      `Applications in "${currentStatus}" status cannot be withdrawn.`
    );
  }

  const { error: updateErr } = await ctx.userClient
    .from('placement_applications')
    .update({
      status: 'withdrawn',
      student_note: reason ?? null,
    })
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .eq('student_id', ctx.userId);

  if (updateErr) {
    mapPgError(updateErr, 'Unable to withdraw application.');
  }

  await audit(ctx, 'placement.application.withdrawn', 'placement_application', id, {
    fromStatus: currentStatus,
  });

  return getApplication(ctx, id);
}

// ---------------------------------------------------------------
// Announcements
// ---------------------------------------------------------------
export async function listAnnouncements(ctx: RequestContext): Promise<AnnouncementDto[]> {
  const { data, error } = await ctx.userClient
    .from('placement_announcements')
    .select('*, placement_drives(title)')
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .order('published_at', { ascending: false })
    .limit(20);

  if (error) throw error;

  return (data ?? []).map((row: Record<string, unknown>) => {
    const drive = row.placement_drives as Record<string, unknown> | null;
    return {
      id: String(row.id),
      driveId: row.drive_id ? String(row.drive_id) : null,
      driveTitle: drive?.title ? String(drive.title) : null,
      title: String(row.title),
      body: String(row.body),
      audienceDepartments: Array.isArray(row.audience_departments)
        ? row.audience_departments.map(String)
        : [],
      publishedAt: String(row.published_at),
    };
  });
}

export async function createAnnouncement(
  ctx: RequestContext,
  input: z.infer<typeof createAnnouncementSchema>
): Promise<AnnouncementDto> {
  const { data, error } = await ctx.userClient
    .from('placement_announcements')
    .insert({
      tenant_id: ctx.tenantId,
      drive_id: input.driveId ?? null,
      title: input.title,
      body: input.body,
      audience_departments: input.audienceDepartments,
      created_by: ctx.userId,
    })
    .select('*, placement_drives(title)')
    .single();

  if (error) throw error;

  await audit(ctx, 'placement.announcement.created', 'placement_announcement', String(data.id), {
    title: input.title,
  });

  const drive = (data as Record<string, unknown>).placement_drives as Record<string, unknown> | null;
  return {
    id: String(data.id),
    driveId: data.drive_id ? String(data.drive_id) : null,
    driveTitle: drive?.title ? String(drive.title) : null,
    title: String(data.title),
    body: String(data.body),
    audienceDepartments: Array.isArray(data.audience_departments)
      ? data.audience_departments.map(String)
      : [],
    publishedAt: String(data.published_at),
  };
}

export async function deleteAnnouncement(ctx: RequestContext, id: string): Promise<void> {
  const { data, error } = await ctx.userClient
    .from('placement_announcements')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .select('id')
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new ApiError(404, 'NOT_FOUND', 'Announcement not found.');
  }

  await audit(ctx, 'placement.announcement.deleted', 'placement_announcement', id);
}

// ---------------------------------------------------------------
// Placement Officer Dashboard & Analytics & Student Overview
// ---------------------------------------------------------------
export async function getOfficerDashboard(ctx: RequestContext) {
  const [companiesRes, drivesRes, appsRes, announcements, studentsRes] = await Promise.all([
    ctx.userClient
      .from('placement_companies')
      .select('id, name, industry, status')
      .eq('tenant_id', ctx.tenantId)
      .is('deleted_at', null),
    ctx.userClient
      .from('placement_drives')
      .select('id, title, company_id, status, application_open_at, application_close_at, drive_date, interview_date, work_location, package_ctc, placement_companies(name)')
      .eq('tenant_id', ctx.tenantId)
      .is('deleted_at', null)
      .order('application_close_at', { ascending: true }),
    ctx.userClient
      .from('placement_applications')
      .select('id, drive_id, student_id, status, applied_at, status_updated_at, placement_drives(title, company_id, placement_companies(name))')
      .eq('tenant_id', ctx.tenantId)
      .order('status_updated_at', { ascending: false }),
    listAnnouncements(ctx),
    getTenantStudentsWithAcademics(ctx),
  ]);

  if (companiesRes.error) throw companiesRes.error;
  if (drivesRes.error) throw drivesRes.error;
  if (appsRes.error) throw appsRes.error;

  const companies = (companiesRes.data ?? []) as Array<Record<string, unknown>>;
  const drives = (drivesRes.data ?? []) as Array<Record<string, unknown>>;
  const apps = (appsRes.data ?? []) as Array<Record<string, unknown>>;
  const { students, academicDataSource } = studentsRes;

  const activeCompanies = companies.filter((c) => c.status === 'active').length;
  const nowMs = Date.now();

  const upcomingDrives = drives.filter((d) => {
    if (d.status !== 'published') return false;
    const targetDate = d.drive_date ? String(d.drive_date) : String(d.application_close_at);
    return new Date(targetDate).getTime() >= nowMs;
  });

  const activeApplications = apps.filter((a) =>
    ['applied', 'shortlisted', 'assessment', 'interview'].includes(String(a.status))
  );

  const placedStudentIds = new Set(
    apps.filter((a) => a.status === 'selected').map((a) => String(a.student_id))
  );
  const totalStudents = students.length;
  const studentsPlaced = placedStudentIds.size;
  const studentsNotPlaced = Math.max(0, totalStudents - studentsPlaced);
  const placementPercentage =
    totalStudents > 0 ? Math.round((studentsPlaced / totalStudents) * 1000) / 10 : null;

  const statusCounts: Record<ApplicationStatus, number> = {
    applied: 0,
    shortlisted: 0,
    assessment: 0,
    interview: 0,
    selected: 0,
    rejected: 0,
    withdrawn: 0,
  };
  for (const a of apps) {
    const st = String(a.status) as ApplicationStatus;
    if (st in statusCounts) statusCounts[st] += 1;
  }

  const studentById = new Map(students.map((s) => [s.studentId, s]));
  const deptMap = new Map<string, { department: string; totalStudents: number; placed: number; applications: number }>();
  for (const s of students) {
    const entry = deptMap.get(s.department) ?? {
      department: s.department,
      totalStudents: 0,
      placed: 0,
      applications: 0,
    };
    entry.totalStudents += 1;
    if (placedStudentIds.has(s.studentId)) {
      entry.placed += 1;
    }
    deptMap.set(s.department, entry);
  }
  for (const a of apps) {
    if (a.status === 'withdrawn') continue;
    const stu = studentById.get(String(a.student_id));
    if (stu) {
      const entry = deptMap.get(stu.department);
      if (entry) entry.applications += 1;
    }
  }

  const departmentStats = Array.from(deptMap.values()).map((d) => ({
    ...d,
    placementRate: d.totalStudents > 0 ? Math.round((d.placed / d.totalStudents) * 1000) / 10 : 0,
  }));

  const topCompaniesMap = new Map<string, { id: string; name: string; offers: number; applications: number }>();
  for (const c of companies) {
    topCompaniesMap.set(String(c.id), {
      id: String(c.id),
      name: String(c.name),
      offers: 0,
      applications: 0,
    });
  }
  for (const a of apps) {
    const d = a.placement_drives as Record<string, unknown> | null;
    const companyId = d?.company_id ? String(d.company_id) : '';
    const entry = topCompaniesMap.get(companyId);
    if (!entry) continue;
    if (a.status !== 'withdrawn') entry.applications += 1;
    if (a.status === 'selected') entry.offers += 1;
  }

  const recentActivities = apps.slice(0, 6).map((a) => {
    const d = a.placement_drives as Record<string, unknown> | null;
    const c = d?.placement_companies as Record<string, unknown> | null;
    const stu = studentById.get(String(a.student_id));
    return {
      id: String(a.id),
      title: `${stu?.fullName ?? 'Student'} · ${String(a.status).toUpperCase()} for ${String(d?.title ?? 'Drive')}`,
      meta: `${c?.name ? String(c.name) : 'Company'} · ${new Date(String(a.status_updated_at)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`,
      status: String(a.status) as ApplicationStatus,
    };
  });

  const upcomingEvents = upcomingDrives.slice(0, 5).map((d) => {
    const c = d.placement_companies as Record<string, unknown> | null;
    const eventDateStr = d.interview_date
      ? String(d.interview_date)
      : d.drive_date
        ? String(d.drive_date)
        : String(d.application_close_at);
    const dt = new Date(eventDateStr);
    return {
      id: String(d.id),
      title: `${c?.name ? String(c.name) : 'Partner'} — ${String(d.title)}`,
      dateIso: eventDateStr,
      day: String(dt.getDate()).padStart(2, '0'),
      month: dt.toLocaleDateString('en-US', { month: 'short' }),
      time: d.drive_date ? 'Drive Scheduled' : 'Application Closes',
      location: String(d.work_location),
    };
  });

  // Monthly application trend across available applications
  const monthBuckets = new Map<string, { label: string; applications: number; selected: number }>();
  for (const a of apps) {
    const dt = new Date(String(a.applied_at));
    const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = dt.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    const bucket = monthBuckets.get(key) ?? { label, applications: 0, selected: 0 };
    if (a.status !== 'withdrawn') bucket.applications += 1;
    if (a.status === 'selected') bucket.selected += 1;
    monthBuckets.set(key, bucket);
  }
  const monthlyTrends = Array.from(monthBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, val]) => val);

  return {
    metrics: {
      totalCompanies: companies.length,
      activeCompanies,
      totalDrives: drives.length,
      publishedDrives: drives.filter((d) => d.status === 'published').length,
      upcomingDrives: upcomingDrives.length,
      totalApplications: apps.filter((a) => a.status !== 'withdrawn').length,
      activeApplications: activeApplications.length,
      totalStudents,
      studentsPlaced,
      studentsNotPlaced,
      placementPercentage,
    },
    statusDistribution: statusCounts,
    departmentStats,
    topCompanies: Array.from(topCompaniesMap.values())
      .sort((a, b) => b.offers - a.offers || b.applications - a.applications)
      .slice(0, 6),
    recentActivities,
    upcomingEvents,
    monthlyTrends,
    announcements: announcements.slice(0, 4),
    academicDataSource,
  };
}

export async function getStudentPlacementOverview(ctx: RequestContext) {
  if (ctx.role !== 'student') {
    throw new ApiError(403, 'FORBIDDEN', 'Only students can access the student placement view.');
  }

  const [student, drivesRes, appsRes, announcements] = await Promise.all([
    getStudentAcademicById(ctx, ctx.userId),
    ctx.userClient
      .from('placement_drives')
      .select('*, placement_companies(name, industry, location), placement_eligibility_rules(*)')
      .eq('tenant_id', ctx.tenantId)
      .is('deleted_at', null)
      .in('status', ['published', 'closed'])
      .order('application_close_at', { ascending: true }),
    ctx.userClient
      .from('placement_applications')
      .select('*, placement_drives(id, title, company_id, job_type, package_ctc, drive_date, interview_date, work_location, placement_companies(name))')
      .eq('tenant_id', ctx.tenantId)
      .eq('student_id', ctx.userId)
      .order('applied_at', { ascending: false }),
    listAnnouncements(ctx),
  ]);

  if (drivesRes.error) throw drivesRes.error;
  if (appsRes.error) throw appsRes.error;

  const applications = await hydrateApplications(
    ctx,
    (appsRes.data ?? []) as Array<Record<string, unknown>>
  );
  const appByDrive = new Map(applications.map((a) => [a.driveId, a]));

  const drives = (drivesRes.data ?? []).map((row) => {
    const drive = mapDrive(row as Record<string, unknown>);
    const rules = drive.eligibility ?? DEFAULT_ELIGIBILITY;
    const elig = student
      ? evaluateStudentEligibility(student, rules)
      : { eligible: false, reasons: ['Student academic record is unavailable.'] };
    const app = appByDrive.get(drive.id) ?? null;

    return {
      ...drive,
      eligible: elig.eligible,
      eligibilityReasons: elig.reasons,
      myApplication: app,
    };
  });

  const selectedPlacements = applications.filter((a) => a.status === 'selected');
  const upcomingInterviews = applications.filter(
    (a) =>
      ['shortlisted', 'assessment', 'interview'].includes(a.status) &&
      (a.interviewDate || a.driveDate)
  );

  return {
    student,
    academicDataSource: student?.academicDataSource ?? 'synthetic_adapter',
    drives,
    applications,
    selectedPlacements,
    upcomingInterviews,
    announcements,
  };
}

export async function getPlacementAnalytics(
  ctx: RequestContext,
  query: z.infer<typeof analyticsQuerySchema>
) {
  const [companiesRes, drivesRes, appsRes, studentsRes] = await Promise.all([
    ctx.userClient
      .from('placement_companies')
      .select('id, name, industry, status')
      .eq('tenant_id', ctx.tenantId)
      .is('deleted_at', null),
    ctx.userClient
      .from('placement_drives')
      .select('id, company_id, title, job_type, package_ctc, package_numeric, positions_available, status, application_open_at, placement_companies(name)')
      .eq('tenant_id', ctx.tenantId)
      .is('deleted_at', null),
    ctx.userClient
      .from('placement_applications')
      .select('id, drive_id, student_id, status, applied_at')
      .eq('tenant_id', ctx.tenantId),
    getTenantStudentsWithAcademics(ctx),
  ]);

  if (companiesRes.error) throw companiesRes.error;
  if (drivesRes.error) throw drivesRes.error;
  if (appsRes.error) throw appsRes.error;

  let students = studentsRes.students;
  if (query.department) {
    const dept = query.department.trim().toUpperCase();
    students = students.filter((s) => s.department.toUpperCase() === dept);
  }
  if (query.batch) {
    const batch = query.batch.trim().toLowerCase();
    students = students.filter((s) => s.batch.toLowerCase() === batch);
  }

  const allowedStudentIds = new Set(students.map((s) => s.studentId));
  const studentMap = new Map(students.map((s) => [s.studentId, s]));

  const apps = ((appsRes.data ?? []) as Array<Record<string, unknown>>).filter((a) =>
    query.department || query.batch ? allowedStudentIds.has(String(a.student_id)) : true
  );
  const companies = (companiesRes.data ?? []) as Array<Record<string, unknown>>;
  const drives = (drivesRes.data ?? []) as Array<Record<string, unknown>>;

  const driveById = new Map(drives.map((d) => [String(d.id), d]));

  // 1. Company-wise stats
  const companyStatsMap = new Map<
    string,
    { companyId: string; companyName: string; industry: string; drivesCount: number; applications: number; selected: number; rejected: number }
  >();
  for (const c of companies) {
    companyStatsMap.set(String(c.id), {
      companyId: String(c.id),
      companyName: String(c.name),
      industry: String(c.industry),
      drivesCount: 0,
      applications: 0,
      selected: 0,
      rejected: 0,
    });
  }
  for (const d of drives) {
    const entry = companyStatsMap.get(String(d.company_id));
    if (entry) entry.drivesCount += 1;
  }
  for (const a of apps) {
    const d = driveById.get(String(a.drive_id));
    if (!d) continue;
    const entry = companyStatsMap.get(String(d.company_id));
    if (!entry) continue;
    if (a.status !== 'withdrawn') entry.applications += 1;
    if (a.status === 'selected') entry.selected += 1;
    if (a.status === 'rejected') entry.rejected += 1;
  }

  // 2. Drive-wise stats
  const driveStats = drives.map((d) => {
    const c = d.placement_companies as Record<string, unknown> | null;
    const dApps = apps.filter((a) => String(a.drive_id) === String(d.id));
    const nonWithdrawn = dApps.filter((a) => a.status !== 'withdrawn').length;
    const shortlisted = dApps.filter((a) =>
      ['shortlisted', 'assessment', 'interview', 'selected'].includes(String(a.status))
    ).length;
    const selected = dApps.filter((a) => a.status === 'selected').length;
    const rejected = dApps.filter((a) => a.status === 'rejected').length;

    return {
      driveId: String(d.id),
      title: String(d.title),
      companyName: c?.name ? String(c.name) : 'Partner',
      status: String(d.status),
      positionsAvailable: Number(d.positions_available ?? 1),
      applications: nonWithdrawn,
      shortlisted,
      selected,
      rejected,
      selectionRate: nonWithdrawn > 0 ? Math.round((selected / nonWithdrawn) * 1000) / 10 : 0,
    };
  });

  // 3. Department-wise & Batch-wise stats
  const placedIds = new Set(apps.filter((a) => a.status === 'selected').map((a) => String(a.student_id)));
  const deptStatsMap = new Map<
    string,
    { department: string; totalStudents: number; placed: number; applications: number; selectedOffers: number }
  >();
  const batchStatsMap = new Map<
    string,
    { batch: string; graduationYear: number; totalStudents: number; placed: number; applications: number }
  >();

  for (const s of students) {
    const dEntry = deptStatsMap.get(s.department) ?? {
      department: s.department,
      totalStudents: 0,
      placed: 0,
      applications: 0,
      selectedOffers: 0,
    };
    dEntry.totalStudents += 1;
    if (placedIds.has(s.studentId)) dEntry.placed += 1;
    deptStatsMap.set(s.department, dEntry);

    const bEntry = batchStatsMap.get(s.batch) ?? {
      batch: s.batch,
      graduationYear: s.graduationYear,
      totalStudents: 0,
      placed: 0,
      applications: 0,
    };
    bEntry.totalStudents += 1;
    if (placedIds.has(s.studentId)) bEntry.placed += 1;
    batchStatsMap.set(s.batch, bEntry);
  }

  for (const a of apps) {
    const stu = studentMap.get(String(a.student_id));
    if (!stu || a.status === 'withdrawn') continue;
    const dEntry = deptStatsMap.get(stu.department);
    if (dEntry) {
      dEntry.applications += 1;
      if (a.status === 'selected') dEntry.selectedOffers += 1;
    }
    const bEntry = batchStatsMap.get(stu.batch);
    if (bEntry) bEntry.applications += 1;
  }

  // 4. Selection & rejection funnel
  const funnel = {
    applied: apps.length,
    shortlisted: apps.filter((a) =>
      ['shortlisted', 'assessment', 'interview', 'selected'].includes(String(a.status))
    ).length,
    assessment: apps.filter((a) =>
      ['assessment', 'interview', 'selected'].includes(String(a.status))
    ).length,
    interview: apps.filter((a) => ['interview', 'selected'].includes(String(a.status))).length,
    selected: apps.filter((a) => a.status === 'selected').length,
    rejected: apps.filter((a) => a.status === 'rejected').length,
    withdrawn: apps.filter((a) => a.status === 'withdrawn').length,
  };

  // 5. Trends
  const monthBuckets = new Map<string, { label: string; applications: number; selected: number }>();
  for (const a of apps) {
    const dt = new Date(String(a.applied_at));
    const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = dt.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    const entry = monthBuckets.get(key) ?? { label, applications: 0, selected: 0 };
    if (a.status !== 'withdrawn') entry.applications += 1;
    if (a.status === 'selected') entry.selected += 1;
    monthBuckets.set(key, entry);
  }

  return {
    academicDataSource: studentsRes.academicDataSource,
    companyStats: Array.from(companyStatsMap.values()),
    driveStats,
    departmentStats: Array.from(deptStatsMap.values()).map((d) => ({
      ...d,
      placementRate: d.totalStudents > 0 ? Math.round((d.placed / d.totalStudents) * 1000) / 10 : 0,
    })),
    batchStats: Array.from(batchStatsMap.values()).map((b) => ({
      ...b,
      placementRate: b.totalStudents > 0 ? Math.round((b.placed / b.totalStudents) * 1000) / 10 : 0,
    })),
    funnel,
    trends: Array.from(monthBuckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, val]) => val),
  };
}

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  // Mitigate CSV formula injection when opened in spreadsheet software
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((r) => r.map(escapeCsvCell).join(','));
  return [headerLine, ...bodyLines].join('\r\n');
}

export async function exportAnalyticsCsv(
  ctx: RequestContext,
  query: z.infer<typeof exportReportQuerySchema>
): Promise<{ filename: string; csv: string }> {
  if (query.type === 'applications') {
    const res = await listApplications(ctx, {
      page: 1,
      pageSize: 100,
      driveId: query.driveId,
      department: query.department,
    });
    const csv = toCsv(
      [
        'Application ID',
        'Student Name',
        'Register No',
        'Department',
        'Batch',
        'CGPA',
        'Company',
        'Drive Title',
        'Package',
        'Status',
        'Applied At',
      ],
      res.data.map((a) => [
        a.id,
        a.studentName,
        a.studentRegNo,
        a.studentDepartment,
        a.studentBatch,
        a.studentCgpa.toFixed(2),
        a.companyName,
        a.driveTitle,
        a.packageCtc,
        a.status,
        a.appliedAt,
      ])
    );
    return { filename: 'placement-applications.csv', csv };
  }

  const analytics = await getPlacementAnalytics(ctx, { department: query.department });

  if (query.type === 'companies') {
    const csv = toCsv(
      ['Company', 'Industry', 'Drives', 'Applications', 'Selected', 'Rejected'],
      analytics.companyStats.map((c) => [
        c.companyName,
        c.industry,
        c.drivesCount,
        c.applications,
        c.selected,
        c.rejected,
      ])
    );
    return { filename: 'placement-companies.csv', csv };
  }

  if (query.type === 'drives') {
    const csv = toCsv(
      ['Drive Title', 'Company', 'Status', 'Positions', 'Applications', 'Shortlisted', 'Selected', 'Rejected', 'Selection Rate %'],
      analytics.driveStats.map((d) => [
        d.title,
        d.companyName,
        d.status,
        d.positionsAvailable,
        d.applications,
        d.shortlisted,
        d.selected,
        d.rejected,
        d.selectionRate,
      ])
    );
    return { filename: 'placement-drives.csv', csv };
  }

  const csv = toCsv(
    ['Department', 'Total Students', 'Placed Students', 'Placement Rate %', 'Applications', 'Selected Offers'],
    analytics.departmentStats.map((d) => [
      d.department,
      d.totalStudents,
      d.placed,
      d.placementRate,
      d.applications,
      d.selectedOffers,
    ])
  );
  return { filename: 'placement-departments.csv', csv };
}
