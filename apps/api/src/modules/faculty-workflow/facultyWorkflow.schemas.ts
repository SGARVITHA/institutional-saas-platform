import { z } from 'zod';

export const LEAVE_TYPES = ['casual', 'medical', 'earned', 'on_duty', 'other'] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

export const LEAVE_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

/** Longest single request, in days after the start date (inclusive span 61 days). */
export const MAX_LEAVE_SPAN_DAYS = 60;
/** How far back a request may start (for example medical leave filed on return). */
export const MAX_BACKDATE_DAYS = 30;

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the date format YYYY-MM-DD.')
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'Invalid date.');

export function daysBetween(start: string, end: string): number {
  const ms = Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

export function todayIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function createLeaveRequestSchema(now: Date = new Date()) {
  return z
    .object({
      leaveType: z.enum(LEAVE_TYPES, { errorMap: () => ({ message: 'Choose a leave type.' }) }),
      startDate: isoDate,
      endDate: isoDate,
      reason: z
        .string()
        .trim()
        .min(3, 'Give a short reason (at least 3 characters).')
        .max(500, 'Reason is too long (500 characters max).'),
    })
    .superRefine((v, ctx) => {
      const span = daysBetween(v.startDate, v.endDate);
      if (span < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['endDate'],
          message: 'End date cannot be before the start date.',
        });
      } else if (span > MAX_LEAVE_SPAN_DAYS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['endDate'],
          message: `A single request can cover at most ${MAX_LEAVE_SPAN_DAYS + 1} days.`,
        });
      }
      if (daysBetween(v.startDate, todayIso(now)) > MAX_BACKDATE_DAYS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['startDate'],
          message: `Leave can be backdated by at most ${MAX_BACKDATE_DAYS} days.`,
        });
      }
    });
}

export type CreateLeaveRequestInput = z.infer<ReturnType<typeof createLeaveRequestSchema>>;

export const listLeaveQuerySchema = z.object({
  scope: z.enum(['mine', 'review']).default('mine'),
  status: z.enum([...LEAVE_STATUSES, 'all']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListLeaveQuery = z.infer<typeof listLeaveQuerySchema>;

export const reviewLeaveSchema = z.object({
  note: z.string().trim().max(500, 'Note is too long (500 characters max).').optional(),
});

export const rejectLeaveSchema = z.object({
  note: z
    .string()
    .trim()
    .min(3, 'Tell the applicant why (at least 3 characters).')
    .max(500, 'Note is too long (500 characters max).'),
});

// ---------------------------------------------------------------
// Course assignments
// ---------------------------------------------------------------

const courseCode = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .pipe(
    z
      .string()
      .regex(
        /^[A-Z0-9][A-Z0-9 -]{1,19}$/,
        'Course code: 2 to 20 letters, digits, spaces or hyphens.'
      )
  );

const section = z
  .string()
  .trim()
  .min(1, 'Section is required.')
  .max(20, 'Section is too long.')
  .transform((v) => v.toUpperCase());

const academicTerm = z
  .string()
  .trim()
  .min(4, 'Academic term is required, for example "2026-27 Odd".')
  .max(30, 'Academic term is too long.');

export const createCourseAssignmentSchema = z.object({
  facultyId: z.string().uuid('Choose a faculty member.'),
  courseCode,
  courseTitle: z.string().trim().min(2, 'Course title is required.').max(120),
  section: section.default('A'),
  academicTerm,
  semester: z.coerce.number().int().min(1).max(10).nullable().optional(),
  weeklyHours: z.coerce.number().int().min(1, 'At least 1 hour.').max(30, 'At most 30 hours.'),
  notes: z.string().trim().max(500).nullable().optional(),
});

export type CreateCourseAssignmentInput = z.infer<typeof createCourseAssignmentSchema>;

export const updateCourseAssignmentSchema = z
  .object({
    facultyId: z.string().uuid('Choose a faculty member.').optional(),
    courseTitle: z.string().trim().min(2).max(120).optional(),
    section: section.optional(),
    academicTerm: academicTerm.optional(),
    semester: z.coerce.number().int().min(1).max(10).nullable().optional(),
    weeklyHours: z.coerce.number().int().min(1).max(30).optional(),
    notes: z.string().trim().max(500).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update.');

export type UpdateCourseAssignmentInput = z.infer<typeof updateCourseAssignmentSchema>;

export const listAssignmentsQuerySchema = z.object({
  scope: z.enum(['mine', 'all']).default('mine'),
  facultyId: z.string().uuid().optional(),
  academicTerm: z.string().trim().max(30).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

export type ListAssignmentsQuery = z.infer<typeof listAssignmentsQuerySchema>;
