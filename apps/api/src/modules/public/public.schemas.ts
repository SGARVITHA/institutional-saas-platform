import { z } from 'zod';

export const accessRequestSchema = z.object({
  institutionName: z.string().trim().min(2, 'Institution name is required.').max(150),
  yourName: z.string().trim().min(2, 'Your name is required.').max(120),
  workEmail: z.string().trim().toLowerCase().email('Valid work email is required.'),
  role: z.enum(['principal', 'admin', 'placement', 'faculty', 'student', 'other']),
  studentCount: z.enum(['under-1000', '1000-3000', '3000-7500', '7500-plus']),
  message: z.string().trim().max(500, 'Message must be 500 characters or fewer.').optional(),
  consent: z.literal(true, {
    errorMap: () => ({ message: 'Consent to the privacy notice is required.' }),
  }),
  website: z.string().optional(),
});
