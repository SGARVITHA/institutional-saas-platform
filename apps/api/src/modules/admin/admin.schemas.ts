import { z } from 'zod';

export const listAccessRequestsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['new', 'approved', 'rejected']).optional(),
});

export const updateAccessRequestSchema = z.object({
  status: z.enum(['approved', 'rejected']),
});

export const createTenantSchema = z.object({
  name: z.string().trim().min(2, 'Institution name is required.').max(150),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9]+(-[a-z0-9]+)*$/,
      'Slug must use lowercase letters, numbers, and single hyphens (no leading, trailing, or consecutive hyphens).'
    )
    .min(2)
    .max(60),
  allowedEmailDomains: z
    .array(z.string().trim().toLowerCase().min(3))
    .min(1, 'At least one allowed email domain is required.'),
  adminName: z.string().trim().min(2, 'First admin name is required.').max(120),
  adminEmail: z.string().trim().toLowerCase().email('Valid admin email is required.'),
});

export const updateTenantStatusSchema = z.object({
  status: z.enum(['active', 'suspended']),
});
