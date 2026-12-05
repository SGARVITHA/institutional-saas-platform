import { Router } from 'express';
import { ApiError } from '../../core/errors.js';
import { requireRole } from '../../core/requireRole.js';
import { assertClubManagerScope } from '../ops/ops.scope.js';
import type { ClubCategory } from '../ops/ops.types.js';
import {
  createActivitySchema,
  createAnnouncementSchema,
  createClubSchema,
  joinClubSchema,
  updateClubSchema,
  updateMembershipSchema,
  uuidParamSchema,
} from '../ops/validation.js';
import * as clubsService from './clubsService.js';

function parseUuidParam(raw: string | string[] | undefined, label: string): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const parsed = uuidParamSchema.safeParse(value);
  if (!parsed.success) {
    throw new ApiError(400, 'INVALID_PARAM', `Invalid UUID for parameter '${label}'.`);
  }
  return parsed.data;
}

function parseBody<T>(
  schema: { safeParse: (input: unknown) => { success: true; data: T } | { success: false; error: { issues: unknown[] } } },
  body: unknown
): T {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid request payload.', {
      issues: parsed.error.issues,
    });
  }
  return parsed.data;
}

const validCategories = new Set<ClubCategory>([
  'Technical',
  'Cultural',
  'Sports',
  'Professional Societies',
]);

export function createClubsRouter() {
  const router = Router();

  // GET /api/clubs
  router.get('/', async (req, res, next) => {
    try {
      const rawCat = req.query.category;
      let category: ClubCategory | undefined;
      if (typeof rawCat === 'string' && rawCat.length > 0) {
        if (!validCategories.has(rawCat as ClubCategory)) {
          throw new ApiError(400, 'INVALID_PARAM', 'Invalid club category.');
        }
        category = rawCat as ClubCategory;
      }
      const clubs = await clubsService.listClubs(req.ctx!, category);
      res.json({ data: clubs });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/clubs
  router.post(
    '/',
    requireRole('institution_admin'),
    async (req, res, next) => {
      try {
        const body = parseBody(createClubSchema, req.body);
        const created = await clubsService.createClub(req.ctx!, body);
        res.status(201).json({ data: created });
      } catch (err) {
        next(err);
      }
    }
  );

  // GET /api/clubs/:id
  router.get('/:id', async (req, res, next) => {
    try {
      const id = parseUuidParam(req.params.id, 'id');
      const club = await clubsService.getClubById(req.ctx!, id);
      res.json({ data: club });
    } catch (err) {
      next(err);
    }
  });

  // PATCH /api/clubs/:id
  router.patch(
    '/:id',
    requireRole('institution_admin', 'faculty', 'student'),
    async (req, res, next) => {
      try {
        const id = parseUuidParam(req.params.id, 'id');
        await assertClubManagerScope(req.ctx!, id);
        const body = parseBody(updateClubSchema, req.body);
        const updated = await clubsService.updateClub(req.ctx!, id, body);
        res.json({ data: updated });
      } catch (err) {
        next(err);
      }
    }
  );

  // POST /api/clubs/:id/join
  router.post(
    '/:id/join',
    requireRole('institution_admin', 'hod', 'faculty', 'student', 'placement_officer'),
    async (req, res, next) => {
      try {
        const clubId = parseUuidParam(req.params.id, 'id');
        const body = parseBody(joinClubSchema, req.body ?? {});
        const ctx = req.ctx!;
        const targetStudentId =
          ctx.role === 'institution_admin' && body.student_user_id
            ? body.student_user_id
            : ctx.userId;

        const membership = await clubsService.joinClub(ctx, clubId, targetStudentId);
        res.status(201).json({ data: membership });
      } catch (err) {
        next(err);
      }
    }
  );

  // PATCH /api/clubs/:id/members/:membershipId
  router.patch(
    '/:id/members/:membershipId',
    requireRole('institution_admin', 'faculty', 'student'),
    async (req, res, next) => {
      try {
        const clubId = parseUuidParam(req.params.id, 'id');
        const membershipId = parseUuidParam(req.params.membershipId, 'membershipId');
        await assertClubManagerScope(req.ctx!, clubId);
        const body = parseBody(updateMembershipSchema, req.body);
        const updated = await clubsService.updateClubMembership(
          req.ctx!,
          clubId,
          membershipId,
          body
        );
        res.json({ data: updated });
      } catch (err) {
        next(err);
      }
    }
  );

  // GET /api/clubs/:id/activities
  router.get('/:id/activities', async (req, res, next) => {
    try {
      const clubId = parseUuidParam(req.params.id, 'id');
      const activities = await clubsService.listClubActivities(req.ctx!, clubId);
      res.json({ data: activities });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/clubs/:id/activities
  router.post(
    '/:id/activities',
    requireRole('institution_admin', 'faculty', 'student'),
    async (req, res, next) => {
      try {
        const clubId = parseUuidParam(req.params.id, 'id');
        await assertClubManagerScope(req.ctx!, clubId);
        const body = parseBody(createActivitySchema, req.body);
        const created = await clubsService.createClubActivity(req.ctx!, clubId, body);
        res.status(201).json({ data: created });
      } catch (err) {
        next(err);
      }
    }
  );

  // GET /api/clubs/:id/announcements
  router.get('/:id/announcements', async (req, res, next) => {
    try {
      const clubId = parseUuidParam(req.params.id, 'id');
      const items = await clubsService.listClubAnnouncements(req.ctx!, clubId);
      res.json({ data: items });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/clubs/:id/announcements
  router.post(
    '/:id/announcements',
    requireRole('institution_admin', 'faculty', 'student'),
    async (req, res, next) => {
      try {
        const clubId = parseUuidParam(req.params.id, 'id');
        await assertClubManagerScope(req.ctx!, clubId);
        const body = parseBody(createAnnouncementSchema, req.body);
        const created = await clubsService.createClubAnnouncement(req.ctx!, clubId, body);
        res.status(201).json({ data: created });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
