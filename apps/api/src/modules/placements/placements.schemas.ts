import { z } from 'zod';

export const COMPANY_STATUSES = ['active', 'archived'] as const;
export const JOB_TYPES = ['full_time', 'internship', 'internship_to_ppo'] as const;
export const DRIVE_STATUSES = ['draft', 'published', 'closed', 'archived'] as const;
export const APPLICATION_STATUSES = [
  'applied',
  'shortlisted',
  'assessment',
  'interview',
  'selected',
  'rejected',
  'withdrawn',
] as const;

export type CompanyStatus = (typeof COMPANY_STATUSES)[number];
export type JobType = (typeof JOB_TYPES)[number];
export type DriveStatus = (typeof DRIVE_STATUSES)[number];
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

const optionalUrlSchema = z
  .string()
  .trim()
  .max(255)
  .refine(
    (val) => val === '' || /^https?:\/\/.+/i.test(val),
    'Website must start with http:// or https://'
  )
  .transform((val) => (val === '' ? null : val))
  .nullable()
  .optional();

const optionalNullableString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((val) => (val === '' ? null : val))
    .nullable()
    .optional();

export const createCompanySchema = z.object({
  name: z.string().trim().min(2, 'Company name is required.').max(160),
  industry: z.string().trim().min(2, 'Industry is required.').max(100),
  website: optionalUrlSchema,
  location: z.string().trim().min(2, 'Location is required.').max(160),
  description: optionalNullableString(2000),
  contactName: optionalNullableString(120),
  contactEmail: z
    .string()
    .trim()
    .email('Invalid contact email.')
    .max(160)
    .transform((v) => v.toLowerCase())
    .or(z.literal(''))
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional(),
  contactPhone: optionalNullableString(40),
});

export const updateCompanySchema = createCompanySchema.partial();

export const listCompaniesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  industry: z.string().trim().optional(),
  status: z.enum(COMPANY_STATUSES).optional(),
});

export const eligibilityRuleSchema = z.object({
  allowedDepartments: z.array(z.string().trim().min(1).max(40)).max(50).default([]),
  allowedPrograms: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  allowedBatches: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  graduationYears: z.array(z.coerce.number().int().min(2000).max(2100)).max(20).default([]),
  minCgpa: z.coerce.number().min(0).max(10).default(0),
  maxBacklogs: z.coerce.number().int().min(0).max(50).default(0),
  additionalNotes: optionalNullableString(1000),
});

const driveBaseObject = z.object({
  companyId: z.string().uuid('Valid company ID is required.'),
  title: z.string().trim().min(2, 'Job title is required.').max(160),
  jobDescription: z.string().trim().min(10, 'Job description must be at least 10 characters.').max(6000),
  jobType: z.enum(JOB_TYPES),
  workLocation: z.string().trim().min(2, 'Work location is required.').max(160),
  packageCtc: z.string().trim().min(1, 'Package / compensation info is required.').max(80),
  packageNumeric: z.coerce.number().min(0).max(500).nullable().optional(),
  positionsAvailable: z.coerce.number().int().min(1).max(10000).default(1),
  applicationOpenAt: z.string().datetime({ offset: true }),
  applicationCloseAt: z.string().datetime({ offset: true }),
  driveDate: z.string().datetime({ offset: true }).nullable().optional(),
  interviewDate: z.string().datetime({ offset: true }).nullable().optional(),
  eligibility: eligibilityRuleSchema.optional(),
});

function validateDriveDates(
  data: {
    applicationOpenAt?: string;
    applicationCloseAt?: string;
    driveDate?: string | null;
    interviewDate?: string | null;
  },
  ctx: z.RefinementCtx
) {
  if (data.applicationOpenAt && data.applicationCloseAt) {
    if (new Date(data.applicationCloseAt) <= new Date(data.applicationOpenAt)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['applicationCloseAt'],
        message: 'Application closing date must be after opening date.',
      });
    }
  }
  if (data.applicationOpenAt && data.driveDate) {
    if (new Date(data.driveDate) < new Date(data.applicationOpenAt)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['driveDate'],
        message: 'Drive date cannot be earlier than application opening date.',
      });
    }
  }
  if (data.driveDate && data.interviewDate) {
    if (new Date(data.interviewDate) < new Date(data.driveDate)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['interviewDate'],
        message: 'Interview date cannot be earlier than the drive date.',
      });
    }
  }
}

export const createDriveSchema = driveBaseObject.superRefine(validateDriveDates);

export const updateDriveSchema = driveBaseObject
  .omit({ companyId: true })
  .partial()
  .extend({ companyId: z.string().uuid().optional() })
  .superRefine(validateDriveDates);

export const listDrivesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  status: z.enum(DRIVE_STATUSES).optional(),
  jobType: z.enum(JOB_TYPES).optional(),
  companyId: z.string().uuid().optional(),
});

export const listApplicationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  driveId: z.string().uuid().optional(),
  status: z.enum(APPLICATION_STATUSES).optional(),
  department: z.string().trim().optional(),
  search: z.string().trim().optional(),
});

export const applyDriveSchema = z.object({
  studentNote: optionalNullableString(1000),
});

export const updateApplicationStatusSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
  officerNote: optionalNullableString(1000),
  offerCtc: optionalNullableString(80),
});

export const withdrawApplicationSchema = z.object({
  reason: optionalNullableString(500),
});

export const createAnnouncementSchema = z.object({
  driveId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2, 'Title is required.').max(160),
  body: z.string().trim().min(5, 'Announcement message must be at least 5 characters.').max(3000),
  audienceDepartments: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
});

export const analyticsQuerySchema = z.object({
  department: z.string().trim().optional(),
  batch: z.string().trim().optional(),
});

export const exportReportQuerySchema = z.object({
  type: z.enum(['companies', 'drives', 'applications', 'departments']).default('applications'),
  driveId: z.string().uuid().optional(),
  department: z.string().trim().optional(),
});
