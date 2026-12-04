import { z } from 'zod';

export const INSTITUTION_ROLES = [
  'institution_admin',
  'hod',
  'faculty',
  'student',
  'placement_officer',
] as const;

export type InstitutionRole = (typeof INSTITUTION_ROLES)[number];

export const csvRowSchema = z.object({
  email: z.string().trim().email('Invalid email address.').transform((v) => v.toLowerCase()),
  fullName: z.string().trim().min(1, 'Full name is required.').max(120, 'Full name is too long.'),
  role: z.enum(INSTITUTION_ROLES, {
    errorMap: () => ({ message: 'Invalid role.' }),
  }),
});

export const csvPreviewSchema = z.object({
  rows: z.array(z.record(z.unknown())).min(1, 'At least one row is required.').max(2000),
});

export const csvImportSchema = z.object({
  rows: z.array(csvRowSchema).min(1, 'At least one valid row is required.').max(2000),
});

export const createPersonSchema = csvRowSchema;

export const listMembersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  role: z.enum(INSTITUTION_ROLES).optional(),
  status: z.enum(['active', 'suspended']).optional(),
});

export const updateMembershipSchema = z.object({
  role: z.enum(INSTITUTION_ROLES).optional(),
  fullName: z.string().trim().min(1).max(120).optional(),
});
