import { z } from 'zod';

export const companyTierSchema = z.enum(['dream', 'super_dream', 'core', 'standard']);
export const companyStatusSchema = z.enum(['active', 'inactive', 'archived', 'blacklisted']);

export const createCompanySchema = z.object({
  name: z.string().trim().min(1).max(160),
  industry: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1500).optional().or(z.literal('')),
  location: z.string().trim().min(1).max(120),
  website: z.string().trim().url().optional().or(z.literal('')),
  tier: companyTierSchema.default('standard'),
  packageRangeLpa: z.string().trim().max(80).optional().or(z.literal('')),
  contactName: z.string().trim().min(1).max(120),
  contactEmail: z.string().trim().email(),
  contactPhone: z.string().trim().max(40).optional().or(z.literal('')),
  status: companyStatusSchema.default('active'),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export const updateCompanySchema = createCompanySchema.partial();

export const employmentTypeSchema = z.enum(['full_time', 'internship', 'internship_ppo']);
export const workModeSchema = z.enum(['on_site', 'hybrid', 'remote']);
export const driveStatusSchema = z.enum(['draft', 'open', 'closed', 'completed', 'cancelled']);

export const eligibilityRuleSchema = z.object({
  minCgpa: z.number().min(0).max(10).default(0),
  maxActiveBacklogs: z.number().int().min(0).default(0),
  allowedDepartments: z.array(z.string().trim().min(1)).default([]),
  allowedPrograms: z.array(z.string().trim().min(1)).default([]),
  allowedBatches: z.array(z.string().trim().min(1)).default([]),
  allowedGraduationYears: z.array(z.number().int().min(2000).max(2100)).default([]),
  allowAlreadyPlaced: z.boolean().default(false),
  additionalRequirements: z.string().trim().max(1000).optional().or(z.literal('')),
});

const isoDateTime = z.string().datetime({ offset: true }).or(z.string().datetime());

export const createDriveSchema = z
  .object({
    companyId: z.string().uuid(),
    title: z.string().trim().min(1).max(200),
    roleTitle: z.string().trim().min(1).max(160),
    employmentType: employmentTypeSchema.default('full_time'),
    workMode: workModeSchema.default('on_site'),
    jobDescription: z.string().trim().min(1).max(5000),
    workLocation: z.string().trim().min(1).max(160),
    ctcLpa: z.number().min(0).max(500),
    stipendMonthly: z.number().min(0).max(1000000).nullable().optional(),
    openingsCount: z.number().int().min(1).max(5000).default(1),
    applicationOpenAt: isoDateTime.optional(),
    applicationDeadline: isoDateTime,
    driveDate: isoDateTime.nullable().optional(),
    status: driveStatusSchema.default('draft'),
    eligibility: eligibilityRuleSchema,
  })
  .refine(
    (d) =>
      !d.applicationOpenAt ||
      new Date(d.applicationDeadline).getTime() >= new Date(d.applicationOpenAt).getTime(),
    {
      message: 'Application deadline must be on or after the application opening date.',
      path: ['applicationDeadline'],
    }
  );

export const updateDriveSchema = z
  .object({
    companyId: z.string().uuid().optional(),
    title: z.string().trim().min(1).max(200).optional(),
    roleTitle: z.string().trim().min(1).max(160).optional(),
    employmentType: employmentTypeSchema.optional(),
    workMode: workModeSchema.optional(),
    jobDescription: z.string().trim().min(1).max(5000).optional(),
    workLocation: z.string().trim().min(1).max(160).optional(),
    ctcLpa: z.number().min(0).max(500).optional(),
    stipendMonthly: z.number().min(0).max(1000000).nullable().optional(),
    openingsCount: z.number().int().min(1).max(5000).optional(),
    applicationOpenAt: isoDateTime.optional(),
    applicationDeadline: isoDateTime.optional(),
    driveDate: isoDateTime.nullable().optional(),
    status: driveStatusSchema.optional(),
    eligibility: eligibilityRuleSchema.optional(),
  })
  .refine(
    (d) =>
      !d.applicationOpenAt ||
      !d.applicationDeadline ||
      new Date(d.applicationDeadline).getTime() >= new Date(d.applicationOpenAt).getTime(),
    {
      message: 'Application deadline must be on or after the application opening date.',
      path: ['applicationDeadline'],
    }
  );

const optionalUrl = z.string().trim().url().optional().or(z.literal('')).nullable();

export const upsertStudentProfileSchema = z.object({
  enrollmentId: z.string().uuid().nullable().optional(),
  rollNumber: z.string().trim().min(1).max(40).nullable().optional(),
  department: z.string().trim().min(1).max(80).nullable().optional(),
  program: z.string().trim().min(1).max(80).nullable().optional(),
  batch: z.string().trim().min(1).max(40).nullable().optional(),
  graduationYear: z.number().int().min(2000).max(2100).nullable().optional(),
  cgpa: z.number().min(0).max(10).nullable().optional(),
  activeBacklogs: z.number().int().min(0).max(50).default(0),
  academicStanding: z.enum(['good', 'probation']).default('good'),
  skills: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  resumeUrl: optionalUrl,
  linkedinUrl: optionalUrl,
  portfolioUrl: optionalUrl,
  phone: z.string().trim().max(40).optional().or(z.literal('')).nullable(),
});

export const updateOwnProfileSchema = z.object({
  resumeUrl: optionalUrl,
  skills: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  linkedinUrl: optionalUrl,
  portfolioUrl: optionalUrl,
  phone: z.string().trim().max(40).optional().or(z.literal('')).nullable(),
});

export const applyDriveSchema = z.object({
  resumeUrl: z.string().trim().url().optional().or(z.literal('')),
  coverNote: z.string().trim().max(2000).optional().or(z.literal('')),
});

export const applicationStageSchema = z.enum([
  'applied',
  'under_review',
  'shortlisted',
  'assessment',
  'interview',
  'selected',
  'rejected',
  'withdrawn',
]);

export const updateApplicationStageSchema = z.object({
  stage: applicationStageSchema.exclude(['withdrawn']),
  officerNotes: z.string().trim().max(1000).optional().or(z.literal('')),
  rejectionReason: z.string().trim().max(1000).optional().or(z.literal('')),
});

export const scheduleInterviewSchema = z.object({
  roundNumber: z.number().int().min(1).max(20).default(1),
  roundName: z.string().trim().min(1).max(160),
  mode: z.enum(['online', 'in_person', 'phone']).default('online'),
  scheduledAt: isoDateTime,
  durationMinutes: z.number().int().min(10).max(480).default(45),
  locationOrLink: z.string().trim().max(300).optional().or(z.literal('')),
  interviewerName: z.string().trim().max(120).optional().or(z.literal('')),
});

export const updateInterviewSchema = z.object({
  roundNumber: z.number().int().min(1).max(20).optional(),
  roundName: z.string().trim().min(1).max(160).optional(),
  mode: z.enum(['online', 'in_person', 'phone']).optional(),
  scheduledAt: isoDateTime.optional(),
  durationMinutes: z.number().int().min(10).max(480).optional(),
  locationOrLink: z.string().trim().max(300).nullable().optional(),
  interviewerName: z.string().trim().max(120).nullable().optional(),
  result: z.enum(['scheduled', 'passed', 'failed', 'no_show', 'rescheduled']).optional(),
  score: z.number().min(0).max(100).nullable().optional(),
  feedback: z.string().trim().max(2000).nullable().optional(),
});

export const issueOfferSchema = z.object({
  offeredRole: z.string().trim().min(1).max(160),
  packageCtcLpa: z.number().min(0).max(500),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')),
  offerDeadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')),
  offerReference: z.string().trim().max(120).optional().or(z.literal('')),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export const updateOfferSchema = issueOfferSchema.partial();

export const offerStatusSchema = z.enum(['pending', 'accepted', 'declined', 'expired', 'revoked']);

export const updateOfferStatusSchema = z.object({
  status: offerStatusSchema,
});

export const reportsQuerySchema = z.object({
  department: z.string().trim().max(80).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

const baseListQueryFields = {
  page: z.coerce.number().int().min(1).max(1000).optional(),
  pageSize: z.coerce.number().int().min(1).max(500).optional(),
  search: z.string().trim().max(160).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
};

export const companiesQuerySchema = z.object({
  ...baseListQueryFields,
  status: companyStatusSchema.optional(),
  tier: companyTierSchema.optional(),
  sortBy: z.enum(['createdAt', 'name', 'driveCount']).optional(),
});

export const drivesQuerySchema = z.object({
  ...baseListQueryFields,
  status: driveStatusSchema.optional(),
  employmentType: employmentTypeSchema.optional(),
  workMode: workModeSchema.optional(),
  companyId: z.string().uuid().optional(),
  department: z.string().trim().max(80).optional(),
  eligibleOnly: z.enum(['true', 'false']).optional(),
  sortBy: z.enum(['createdAt', 'deadline', 'ctc', 'applicants']).optional(),
});

export const eligibilityPoolQuerySchema = z.object({
  ...baseListQueryFields,
  eligible: z.enum(['true', 'false']).optional(),
  department: z.string().trim().max(80).optional(),
  batch: z.string().trim().max(40).optional(),
  sortBy: z.enum(['rollNumber', 'name', 'cgpa']).optional(),
});

export const studentProfilesQuerySchema = z.object({
  ...baseListQueryFields,
  department: z.string().trim().max(80).optional(),
  batch: z.string().trim().max(40).optional(),
  sortBy: z.enum(['rollNumber', 'name', 'cgpa']).optional(),
});

export const studentDirectoryQuerySchema = z.object({
  ...baseListQueryFields,
});

export const applicationsQuerySchema = z.object({
  ...baseListQueryFields,
  companyId: z.string().uuid().optional(),
  driveId: z.string().uuid().optional(),
  department: z.string().trim().max(80).optional(),
  batch: z.string().trim().max(40).optional(),
  stage: applicationStageSchema.optional(),
  sortBy: z.enum(['appliedAt', 'cgpa', 'studentName']).optional(),
});

export const interviewsQuerySchema = z.object({
  ...baseListQueryFields,
  mode: z.enum(['online', 'in_person', 'phone']).optional(),
  result: z.enum(['scheduled', 'passed', 'failed', 'no_show', 'rescheduled']).optional(),
  statusGroup: z.enum(['upcoming', 'completed', 'all']).optional(),
  sortBy: z.enum(['scheduledAt', 'roundNumber']).optional(),
});

export const offersQuerySchema = z.object({
  ...baseListQueryFields,
  status: offerStatusSchema.optional(),
  companyId: z.string().uuid().optional(),
  sortBy: z.enum(['issuedAt', 'packageCtcLpa', 'offerDeadline']).optional(),
});
