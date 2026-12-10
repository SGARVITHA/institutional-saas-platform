import { z } from 'zod';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const uuidParamSchema = z.string().uuid();

export const createDepartmentSchema = z.object({
  name: z.string().trim().min(2).max(160),
  code: z.string().trim().min(1).max(20),
  hod_user_id: z.string().uuid().nullable().optional(),
});

export const updateDepartmentSchema = z
  .object({
    name: z.string().trim().min(2).max(160).optional(),
    code: z.string().trim().min(1).max(20).optional(),
    hod_user_id: z.string().uuid().nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update.',
  });

export const createProgramSchema = z.object({
  department_id: z.string().uuid(),
  name: z.string().trim().min(2).max(180),
  degree_type: z.string().trim().min(1).max(30),
  duration_years: z.number().int().min(1).max(10),
});

export const createBatchSchema = z.object({
  program_id: z.string().uuid(),
  name: z.string().trim().min(2).max(160),
  academic_year: z.string().trim().min(4).max(30),
  semester: z.number().int().min(1).max(12),
  section: z.string().trim().min(1).max(16),
});

export const createCourseSchema = z.object({
  department_id: z.string().uuid(),
  code: z.string().trim().min(2).max(30),
  title: z.string().trim().min(2).max(200),
  semester: z.number().int().min(1).max(12),
  credits: z.number().positive().max(20),
});

export const singleEnrollmentSchema = z.object({
  student_user_id: z.string().uuid(),
  roll_number: z.string().trim().min(2).max(50),
  cgpa: z.number().min(0).max(10).nullable().optional(),
});

export const enrollmentPayloadSchema = z.union([
  singleEnrollmentSchema,
  z.array(singleEnrollmentSchema).min(1).max(500),
  z.object({
    enrollments: z.array(singleEnrollmentSchema).min(1).max(500),
  }),
]);

export const createTermSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    start_date: z.string().regex(isoDateRegex, 'Expected YYYY-MM-DD date'),
    end_date: z.string().regex(isoDateRegex, 'Expected YYYY-MM-DD date'),
    is_active: z.boolean().optional().default(false),
  })
  .refine((data) => data.end_date >= data.start_date, {
    message: 'end_date must be on or after start_date.',
    path: ['end_date'],
  });

export const createHolidaySchema = z.object({
  term_id: z.string().uuid(),
  holiday_date: z.string().regex(isoDateRegex, 'Expected YYYY-MM-DD date'),
  title: z.string().trim().min(2).max(160),
});
