import { z } from 'zod';

export const companyTierSchema = z.enum(['dream', 'super_dream', 'core', 'standard']);
export const companyStatusSchema = z.enum(['active', 'inactive', 'blacklisted']);

export const createCompanySchema = z.object({
  name: z.string().trim().min(1).max(160),
  industry: z.string().trim().min(1).max(120),
  location: z.string().trim().min(1).max(120),
  website: z.string().trim().url().optional().or(z.literal('')),
  tier: companyTierSchema.default('standard'),
  packageRangeLpa: z.string().trim().max(80).optional(),
  contactName: z.string().trim().min(1).max(120),
  contactEmail: z.string().trim().email(),
  contactPhone: z.string().trim().max(40).optional(),
  status: companyStatusSchema.default('active'),
  notes: z.string().trim().max(1000).optional(),
});

export const updateCompanySchema = createCompanySchema.partial();

export const employmentTypeSchema = z.enum(['full_time', 'internship', 'internship_ppo']);
export const driveStatusSchema = z.enum(['draft', 'open', 'closed', 'completed', 'cancelled']);

export const eligibilityRuleSchema = z.object({
  minCgpa: z.number().min(0).max(10).default(0),
  maxActiveBacklogs: z.number().int().min(0).default(0),
  allowedDepartments: z.array(z.string().trim().min(1)).default([]),
  allowedPrograms: z.array(z.string().trim().min(1)).default([]),
  allowedBatches: z.array(z.string().trim().min(1)).default([]),
  allowedGraduationYears: z.array(z.number().int().min(2000).max(2100)).default([]),
  allowAlreadyPlaced: z.boolean().default(false),
  additionalRequirements: z.string().trim().max(1000).optional(),
});

export const createDriveSchema = z.object({
  companyId: z.string().uuid(),
  title: z.string().trim().min(1).max(200),
  roleTitle: z.string().trim().min(1).max(160),
  employmentType: employmentTypeSchema.default('full_time'),
  jobDescription: z.string().trim().min(1).max(5000),
  workLocation: z.string().trim().min(1).max(160),
  ctcLpa: z.number().min(0).max(500),
  stipendMonthly: z.number().min(0).max(1000000).nullable().optional(),
  openingsCount: z.number().int().min(1).max(5000).default(1),
  applicationDeadline: z.string().datetime({ offset: true }).or(z.string().datetime()),
  driveDate: z.string().datetime({ offset: true }).or(z.string().datetime()).nullable().optional(),
  status: driveStatusSchema.default('draft'),
  eligibility: eligibilityRuleSchema,
});

export const updateDriveSchema = createDriveSchema.partial();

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
  resumeUrl: z.string().trim().url().optional().or(z.literal('')),
});

export const updateOwnResumeSchema = z.object({
  resumeUrl: z.string().trim().url().or(z.literal('')),
});

export const applyDriveSchema = z.object({
  resumeUrl: z.string().trim().url().optional().or(z.literal('')),
  coverNote: z.string().trim().max(2000).optional(),
});

export const applicationStageSchema = z.enum([
  'applied',
  'shortlisted',
  'assessment',
  'interview',
  'selected',
  'rejected',
  'withdrawn',
]);

export const updateApplicationStageSchema = z.object({
  stage: applicationStageSchema.exclude(['withdrawn']),
  officerNotes: z.string().trim().max(1000).optional(),
});

export const scheduleInterviewSchema = z.object({
  roundNumber: z.number().int().min(1).max(20).default(1),
  roundName: z.string().trim().min(1).max(160),
  mode: z.enum(['online', 'in_person', 'phone']).default('online'),
  scheduledAt: z.string().datetime({ offset: true }).or(z.string().datetime()),
  durationMinutes: z.number().int().min(10).max(480).default(45),
  locationOrLink: z.string().trim().max(300).optional(),
  interviewerName: z.string().trim().max(120).optional(),
});

export const updateInterviewSchema = z.object({
  roundNumber: z.number().int().min(1).max(20).optional(),
  roundName: z.string().trim().min(1).max(160).optional(),
  mode: z.enum(['online', 'in_person', 'phone']).optional(),
  scheduledAt: z.string().datetime({ offset: true }).or(z.string().datetime()).optional(),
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
  offerReference: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const updateOfferSchema = issueOfferSchema.partial();

export const updateOfferStatusSchema = z.object({
  status: z.enum(['pending', 'accepted', 'declined', 'expired', 'revoked']),
});
