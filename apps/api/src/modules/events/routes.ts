import { Router } from 'express';
import type { z } from 'zod';
import { audit } from '../../core/audit.js';
import { unwrap } from '../../core/db.js';
import { ApiError } from '../../core/errors.js';
import { requireRole } from '../../core/requireRole.js';
import { validateBody } from '../../core/validate.js';
import { checkInSchema, createEventSchema, idSchema } from './schemas.js';

export const eventsRouter = Router();
const organiser = requireRole('faculty', 'hod', 'institution_admin');

interface EventRow {
  id: string;
  title: string;
  description: string;
  venue: string;
  starts_at: string;
  ends_at: string;
  registration_closes_at: string;
  capacity: number | null;
  status: 'draft' | 'published';
  created_by: string;
}

function parseId(value: unknown): string {
  const parsed = idSchema.safeParse(value);
  if (!parsed.success) throw new ApiError(404, 'NOT_FOUND', 'Event not found.');
  return parsed.data;
}

// Row-level security returns drafts only to their organiser or an admin.
const member = requireRole('institution_admin', 'hod', 'faculty', 'student', 'placement_officer');

eventsRouter.get('/events', member, async (req, res) => {
  const { userClient, userId, role } = req.ctx!;
  const events = unwrap<EventRow[]>(await userClient.from('events').select('*').order('starts_at'));
  const mine = unwrap<{ id: string; event_id: string; checked_in_at: string | null }[]>(
    await userClient.from('event_registrations').select('id, event_id, checked_in_at').eq('student_id', userId)
  );
  res.json({
    data: events.map((e) => {
      const reg = mine.find((r) => r.event_id === e.id);
      return {
        id: e.id,
        title: e.title,
        description: e.description,
        venue: e.venue,
        startsAt: e.starts_at,
        endsAt: e.ends_at,
        registrationClosesAt: e.registration_closes_at,
        capacity: e.capacity,
        status: e.status,
        canManage: role === 'institution_admin' || e.created_by === userId,
        registration: reg ? { code: reg.id, checkedInAt: reg.checked_in_at } : null,
      };
    }),
  });
});

eventsRouter.post('/events', organiser, validateBody(createEventSchema), async (req, res) => {
  const { userClient, userId, tenantId } = req.ctx!;
  const body = req.body as z.infer<typeof createEventSchema>;
  const row = unwrap<{ id: string }>(
    await userClient
      .from('events')
      .insert({
        tenant_id: tenantId,
        created_by: userId,
        title: body.title,
        description: body.description,
        venue: body.venue,
        starts_at: body.startsAt,
        ends_at: body.endsAt,
        registration_closes_at: body.registrationClosesAt,
        capacity: body.capacity,
      })
      .select('id')
      .single()
  );
  res.status(201).json({ data: { id: row.id } });
});

eventsRouter.post('/events/:eventId/publish', organiser, async (req, res) => {
  const id = parseId(req.params.eventId);
  const rows = unwrap<{ id: string }[]>(
    await req.ctx!.userClient.from('events').update({ status: 'published' }).eq('id', id).eq('status', 'draft').select('id')
  );
  if (rows.length === 0) throw new ApiError(404, 'NOT_FOUND', 'No draft event that you can publish.');
  await audit(req.ctx!, 'event.publish', 'event', id);
  res.json({ data: { id } });
});

eventsRouter.post('/events/:eventId/registrations', requireRole('student'), async (req, res) => {
  const code = unwrap<string>(
    await req.ctx!.userClient.rpc('register_for_event', { p_event: parseId(req.params.eventId) })
  );
  res.status(201).json({ data: { code } });
});

eventsRouter.get('/events/:eventId/registrations', organiser, async (req, res) => {
  const rows = unwrap<{ code: string; full_name: string; checked_in_at: string | null }[]>(
    await req.ctx!.userClient.rpc('event_registrants', { p_event: parseId(req.params.eventId) })
  );
  res.json({ data: rows.map((r) => ({ code: r.code, fullName: r.full_name, checkedInAt: r.checked_in_at })) });
});

eventsRouter.post('/events/:eventId/check-ins', organiser, validateBody(checkInSchema), async (req, res) => {
  const { code } = req.body as z.infer<typeof checkInSchema>;
  unwrap(await req.ctx!.userClient.rpc('check_in', { p_event: parseId(req.params.eventId), p_registration: code }));
  res.json({ data: { code } });
});
