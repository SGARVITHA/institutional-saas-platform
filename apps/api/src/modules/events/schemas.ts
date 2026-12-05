import { z } from 'zod';

const dateTime = z.string().datetime({ offset: true });

export const createEventSchema = z
  .object({
    title: z.string().trim().min(1).max(150),
    description: z.string().max(5000).default(''),
    venue: z.string().max(200).default(''),
    startsAt: dateTime,
    endsAt: dateTime,
    registrationClosesAt: dateTime,
    capacity: z.number().int().positive().nullable().default(null),
  })
  .refine((e) => Date.parse(e.endsAt) >= Date.parse(e.startsAt), { message: 'End must be after start.' })
  .refine((e) => Date.parse(e.registrationClosesAt) <= Date.parse(e.startsAt), {
    message: 'Registration must close before the event starts.',
  });

export const checkInSchema = z.object({ code: z.string().uuid() });
export const idSchema = z.string().uuid();
