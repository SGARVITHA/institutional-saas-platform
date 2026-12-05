import { z } from 'zod';

export const enrolSchema = z.object({
  studentIds: z.array(z.string().uuid()).min(1).max(200),
});

export const submitSessionSchema = z.object({
  courseId: z.string().uuid(),
  date: z.string().date(),
  period: z.number().int().min(1).max(12),
  records: z
    .array(z.object({ studentId: z.string().uuid(), status: z.enum(['P', 'A', 'OD']) }))
    .min(1)
    .max(200),
});
