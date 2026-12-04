import { z } from 'zod';

export const CLUB_CATEGORIES = [
  'technical',
  'cultural',
  'sports',
  'literary',
  'social_service',
  'professional',
  'other',
] as const;
export type ClubCategory = (typeof CLUB_CATEGORIES)[number];

export const JOIN_POLICIES = ['open', 'approval'] as const;
export type JoinPolicy = (typeof JOIN_POLICIES)[number];

export const CLUB_STATUSES = ['active', 'archived'] as const;
export type ClubStatus = (typeof CLUB_STATUSES)[number];

export const MEMBERSHIP_STATUSES = ['pending', 'active', 'rejected', 'left', 'removed'] as const;
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];

export const MEMBER_ROLES = ['member', 'lead'] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

export const CLUB_ACTIVITY_TYPES = [
  'meeting',
  'workshop',
  'competition',
  'event',
  'outreach',
  'other',
] as const;
export type ClubActivityType = (typeof CLUB_ACTIVITY_TYPES)[number];

export const LOG_CATEGORIES = [
  'club',
  'competition',
  'volunteering',
  'sports',
  'cultural',
  'technical',
  'workshop',
  'other',
] as const;
export type LogCategory = (typeof LOG_CATEGORIES)[number];

export const LOG_STATUSES = ['pending', 'verified', 'rejected'] as const;
export type LogStatus = (typeof LOG_STATUSES)[number];

export const ASSIGNED_ACTIVITY_TYPES = [
  'workshop',
  'competition',
  'seminar',
  'volunteering',
  'sports',
  'cultural',
  'technical',
  'event',
  'other',
] as const;
export type AssignedActivityType = (typeof ASSIGNED_ACTIVITY_TYPES)[number];

export const ASSIGNED_ACTIVITY_STATUSES = ['open', 'closed', 'cancelled'] as const;
export type AssignedActivityStatus = (typeof ASSIGNED_ACTIVITY_STATUSES)[number];

export const ASSIGNEE_STATUSES = [
  'assigned',
  'submitted',
  'completed',
  'absent',
  'not_completed',
] as const;
export type AssigneeStatus = (typeof ASSIGNEE_STATUSES)[number];

export const REVIEW_OUTCOMES = ['completed', 'absent', 'not_completed'] as const;
export type ReviewOutcome = (typeof REVIEW_OUTCOMES)[number];

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function todayIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the date format YYYY-MM-DD.')
  .refine(isValidIsoDate, 'Invalid date.');

// ---------------------------------------------------------------
// Clubs & memberships
// ---------------------------------------------------------------

export const listClubsQuerySchema = z.object({
  category: z.enum([...CLUB_CATEGORIES, 'all']).optional(),
  status: z.enum([...CLUB_STATUSES, 'all']).default('active'),
  search: z.string().trim().max(80).optional(),
  mine: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});
export type ListClubsQuery = z.infer<typeof listClubsQuerySchema>;

export const createClubSchema = z.object({
  name: z.string().trim().min(2, 'Club name must be at least 2 characters.').max(80),
  category: z.enum(CLUB_CATEGORIES, { errorMap: () => ({ message: 'Choose a category.' }) }),
  description: z.string().trim().max(1000).nullable().optional(),
  coordinatorId: z.string().uuid('Invalid coordinator.').nullable().optional(),
  joinPolicy: z.enum(JOIN_POLICIES).default('approval'),
  maxMembers: z.coerce
    .number()
    .int()
    .min(1, 'At least 1 member.')
    .max(2000, 'At most 2000 members.')
    .nullable()
    .optional(),
});
export type CreateClubInput = z.infer<typeof createClubSchema>;

export const updateClubSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    category: z.enum(CLUB_CATEGORIES).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    coordinatorId: z.string().uuid().nullable().optional(),
    joinPolicy: z.enum(JOIN_POLICIES).optional(),
    maxMembers: z.coerce.number().int().min(1).max(2000).nullable().optional(),
    status: z.enum(CLUB_STATUSES).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update.');
export type UpdateClubInput = z.infer<typeof updateClubSchema>;

export const listMembersQuerySchema = z.object({
  status: z.enum([...MEMBERSHIP_STATUSES, 'all']).default('all'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});
export type ListMembersQuery = z.infer<typeof listMembersQuerySchema>;

export const optionalNoteSchema = z.object({
  note: z.string().trim().max(300, 'Note is too long (300 characters max).').optional(),
});

export const requiredDecisionNoteSchema = z.object({
  note: z
    .string()
    .trim()
    .min(3, 'Please provide a short reason (at least 3 characters).')
    .max(300, 'Note is too long (300 characters max).'),
});

export const setMemberRoleSchema = z.object({
  memberRole: z.enum(MEMBER_ROLES, { errorMap: () => ({ message: 'Choose member or lead.' }) }),
});

// ---------------------------------------------------------------
// Club activities
// ---------------------------------------------------------------

export const listClubActivitiesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const createClubActivitySchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(120),
  activityType: z.enum(CLUB_ACTIVITY_TYPES, {
    errorMap: () => ({ message: 'Choose an activity type.' }),
  }),
  activityDate: isoDate,
  description: z.string().trim().max(1000).nullable().optional(),
});
export type CreateClubActivityInput = z.infer<typeof createClubActivitySchema>;

export const updateClubActivitySchema = z
  .object({
    title: z.string().trim().min(3).max(120).optional(),
    activityType: z.enum(CLUB_ACTIVITY_TYPES).optional(),
    activityDate: isoDate.optional(),
    description: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update.');
export type UpdateClubActivityInput = z.infer<typeof updateClubActivitySchema>;

// ---------------------------------------------------------------
// Student activity log
// ---------------------------------------------------------------

export const listActivityLogQuerySchema = z.object({
  scope: z.enum(['mine', 'all', 'review', 'verified']).default('mine'),
  status: z.enum([...LOG_STATUSES, 'all']).optional(),
  category: z.enum([...LOG_CATEGORIES, 'all']).optional(),
  clubId: z.string().uuid().optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListActivityLogQuery = z.infer<typeof listActivityLogQuerySchema>;

export function createActivityLogSchema(now: Date = new Date()) {
  const today = todayIso(now);
  return z.object({
    clubId: z.string().uuid().nullable().optional(),
    title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(120),
    category: z.enum(LOG_CATEGORIES, { errorMap: () => ({ message: 'Choose a category.' }) }),
    activityDate: isoDate.refine((v) => v <= today, 'Activity date cannot be in the future.'),
    roleOrPosition: z.string().trim().max(80).nullable().optional(),
    achievement: z.string().trim().max(300).nullable().optional(),
    hours: z.coerce.number().min(0).max(500).nullable().optional(),
    description: z.string().trim().max(1000).nullable().optional(),
  });
}
export type CreateActivityLogInput = z.infer<ReturnType<typeof createActivityLogSchema>>;

export function updateActivityLogSchema(now: Date = new Date()) {
  const today = todayIso(now);
  return z
    .object({
      clubId: z.string().uuid().nullable().optional(),
      title: z.string().trim().min(3).max(120).optional(),
      category: z.enum(LOG_CATEGORIES).optional(),
      activityDate: isoDate
        .refine((v) => v <= today, 'Activity date cannot be in the future.')
        .optional(),
      roleOrPosition: z.string().trim().max(80).nullable().optional(),
      achievement: z.string().trim().max(300).nullable().optional(),
      hours: z.coerce.number().min(0).max(500).nullable().optional(),
      description: z.string().trim().max(1000).nullable().optional(),
    })
    .refine((v) => Object.keys(v).length > 0, 'Nothing to update.');
}
export type UpdateActivityLogInput = z.infer<ReturnType<typeof updateActivityLogSchema>>;

export const verifyEntrySchema = z.object({
  note: z.string().trim().max(500, 'Note is too long (500 characters max).').optional(),
});

export const rejectEntrySchema = z.object({
  note: z
    .string()
    .trim()
    .min(3, 'Tell the student why (at least 3 characters).')
    .max(500, 'Note is too long (500 characters max).'),
});

// ---------------------------------------------------------------
// Assigned activities
// ---------------------------------------------------------------

export const targetSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('students'),
    studentIds: z.array(z.string().uuid()).min(1, 'Select at least one student.'),
  }),
  z.object({
    type: z.literal('club'),
    clubId: z.string().uuid('Select a club.'),
  }),
  z.object({
    type: z.literal('all'),
  }),
]);
export type ActivityTargetInput = z.infer<typeof targetSchema>;

export const createAssignedActivitySchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(120),
    activityType: z.enum(ASSIGNED_ACTIVITY_TYPES, {
      errorMap: () => ({ message: 'Choose an activity type.' }),
    }),
    description: z.string().trim().max(1000).nullable().optional(),
    activityDate: isoDate,
    dueDate: isoDate.nullable().optional(),
    maxHours: z.coerce.number().min(0).max(500).nullable().optional(),
    clubId: z.string().uuid().nullable().optional(),
    target: targetSchema,
  })
  .superRefine((v, ctx) => {
    if (v.dueDate && v.dueDate < v.activityDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dueDate'],
        message: 'Due date cannot be before the activity date.',
      });
    }
  });
export type CreateAssignedActivityInput = z.infer<typeof createAssignedActivitySchema>;

export const updateAssignedActivitySchema = z
  .object({
    title: z.string().trim().min(3).max(120).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    activityDate: isoDate.optional(),
    dueDate: isoDate.nullable().optional(),
    maxHours: z.coerce.number().min(0).max(500).nullable().optional(),
    status: z.enum(ASSIGNED_ACTIVITY_STATUSES).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update.');
export type UpdateAssignedActivityInput = z.infer<typeof updateAssignedActivitySchema>;

export const listAssignedQuerySchema = z.object({
  scope: z.enum(['mine', 'created', 'all']).default('mine'),
  status: z.enum([...ASSIGNED_ACTIVITY_STATUSES, 'all']).default('all'),
  type: z.enum([...ASSIGNED_ACTIVITY_TYPES, 'all']).default('all'),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type ListAssignedQuery = z.infer<typeof listAssignedQuerySchema>;

export const submitAssignedSchema = z.object({
  note: z.string().trim().max(500).nullable().optional(),
  achievement: z.string().trim().max(300).nullable().optional(),
  hours: z.coerce.number().min(0).max(500).nullable().optional(),
});
export type SubmitAssignedInput = z.infer<typeof submitAssignedSchema>;

export const reviewAssignedSchema = z.object({
  outcome: z.enum(REVIEW_OUTCOMES, { errorMap: () => ({ message: 'Choose an outcome.' }) }),
  note: z.string().trim().max(500).nullable().optional(),
  hours: z.coerce.number().min(0).max(500).nullable().optional(),
});
export type ReviewAssignedInput = z.infer<typeof reviewAssignedSchema>;

export const reviewBulkSchema = z.object({
  assigneeIds: z.array(z.string().uuid()).min(1, 'Select at least one student.'),
  outcome: z.enum(REVIEW_OUTCOMES, { errorMap: () => ({ message: 'Choose an outcome.' }) }),
  note: z.string().trim().max(500).nullable().optional(),
});
export type ReviewBulkInput = z.infer<typeof reviewBulkSchema>;
