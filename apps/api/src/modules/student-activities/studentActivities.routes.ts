import { Router, type NextFunction, type Request, type Response } from 'express';
import { z, type ZodTypeAny } from 'zod';
import { ApiError } from '../../core/errors.js';
import { requireRole } from '../../core/requireRole.js';
import {
  createActivityEntry,
  getActivityStats,
  getStudentLogSummary,
  listActivityLog,
  removeActivityEntry,
  updateActivityEntry,
  verifyActivityEntry,
} from './activityLog.service.js';
import {
  addActivityAssignees,
  createAssignedActivity,
  getAssignedActivityDetail,
  getAssignedSummary,
  listAssignableStudents,
  listMyAssignedActivities,
  listStaffAssignedActivities,
  removeActivityAssignee,
  reviewAssignedActivity,
  reviewAssignedActivityBulk,
  submitAssignedActivity,
  updateAssignedActivity,
} from './assignedActivities.service.js';
import {
  createClub,
  createClubActivity,
  decideMembership,
  getClub,
  joinClub,
  leaveClub,
  listClubActivities,
  listClubMembers,
  listClubs,
  listCoordinatedClubs,
  removeClubActivity,
  removeClubMember,
  setClubMemberRole,
  updateClub,
  updateClubActivity,
} from './clubs.service.js';
import {
  createActivityLogSchema,
  createAssignedActivitySchema,
  createClubActivitySchema,
  createClubSchema,
  listActivityLogQuerySchema,
  listAssignedQuerySchema,
  listClubActivitiesQuerySchema,
  listClubsQuerySchema,
  listMembersQuerySchema,
  optionalNoteSchema,
  rejectEntrySchema,
  requiredDecisionNoteSchema,
  reviewAssignedSchema,
  reviewBulkSchema,
  setMemberRoleSchema,
  submitAssignedSchema,
  targetSchema,
  updateActivityLogSchema,
  updateAssignedActivitySchema,
  updateClubActivitySchema,
  updateClubSchema,
  verifyEntrySchema,
} from './studentActivities.schemas.js';

const uuidSchema = z.string().uuid();

function parse<T extends ZodTypeAny>(schema: T, value: unknown, what: string): z.infer<T> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', `Invalid ${what}.`, {
      issues: parsed.error.issues,
    });
  }
  return parsed.data;
}

function parseUuid(raw: unknown, code: string, label: string): string {
  const parsed = uuidSchema.safeParse(raw);
  if (!parsed.success) throw new ApiError(404, code, `${label} not found.`);
  return parsed.data;
}

type Handler = (req: Request, res: Response) => Promise<void>;

function handle(fn: Handler) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };
}

const ALL_TENANT_ROLES = requireRole(
  'student',
  'faculty',
  'hod',
  'institution_admin',
  'placement_officer'
);
const STAFF_ROLES = requireRole('faculty', 'hod', 'institution_admin');
const STUDENT_ONLY = requireRole('student');
const ADMIN_ONLY = requireRole('institution_admin');

/**
 * /api/clubs
 */
export function createClubsRouter() {
  const router = Router();

  router.get(
    '/',
    ALL_TENANT_ROLES,
    handle(async (req, res) => {
      const query = parse(listClubsQuerySchema, req.query, 'query parameters');
      res.json(await listClubs(req.ctx!, query));
    })
  );

  router.get(
    '/coordinated',
    requireRole('faculty', 'hod'),
    handle(async (req, res) => {
      res.json({ data: await listCoordinatedClubs(req.ctx!) });
    })
  );

  router.get(
    '/:id',
    ALL_TENANT_ROLES,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'CLUB_NOT_FOUND', 'Club');
      res.json({ data: await getClub(req.ctx!, id) });
    })
  );

  router.post(
    '/',
    ADMIN_ONLY,
    handle(async (req, res) => {
      const input = parse(createClubSchema, req.body, 'club');
      res.status(201).json({ data: await createClub(req.ctx!, input) });
    })
  );

  router.patch(
    '/:id',
    ADMIN_ONLY,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'CLUB_NOT_FOUND', 'Club');
      const input = parse(updateClubSchema, req.body, 'club update');
      res.json({ data: await updateClub(req.ctx!, id, input) });
    })
  );

  router.post(
    '/:id/join',
    STUDENT_ONLY,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'CLUB_NOT_FOUND', 'Club');
      res.json({ data: await joinClub(req.ctx!, id) });
    })
  );

  router.post(
    '/:id/leave',
    STUDENT_ONLY,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'CLUB_NOT_FOUND', 'Club');
      res.json({ data: await leaveClub(req.ctx!, id) });
    })
  );

  router.get(
    '/:id/members',
    STAFF_ROLES,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'CLUB_NOT_FOUND', 'Club');
      const query = parse(listMembersQuerySchema, req.query, 'query parameters');
      res.json(await listClubMembers(req.ctx!, id, query));
    })
  );

  router.get(
    '/:id/activities',
    ALL_TENANT_ROLES,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'CLUB_NOT_FOUND', 'Club');
      const query = parse(listClubActivitiesQuerySchema, req.query, 'query parameters');
      res.json(await listClubActivities(req.ctx!, id, query));
    })
  );

  router.post(
    '/:id/activities',
    STAFF_ROLES,
    handle(async (req, res) => {
      if (req.ctx!.role === 'hod') {
        // HODs can only post if they coordinate the club; RLS enforces coordinator_id = auth.uid().
      }
      const id = parseUuid(req.params.id, 'CLUB_NOT_FOUND', 'Club');
      const input = parse(createClubActivitySchema, req.body, 'club activity');
      res.status(201).json({ data: await createClubActivity(req.ctx!, id, input) });
    })
  );

  router.patch(
    '/:id/activities/:activityId',
    STAFF_ROLES,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'CLUB_NOT_FOUND', 'Club');
      const activityId = parseUuid(req.params.activityId, 'ACTIVITY_NOT_FOUND', 'Activity');
      const input = parse(updateClubActivitySchema, req.body, 'club activity update');
      res.json({ data: await updateClubActivity(req.ctx!, id, activityId, input) });
    })
  );

  router.delete(
    '/:id/activities/:activityId',
    STAFF_ROLES,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'CLUB_NOT_FOUND', 'Club');
      const activityId = parseUuid(req.params.activityId, 'ACTIVITY_NOT_FOUND', 'Activity');
      res.json({ data: await removeClubActivity(req.ctx!, id, activityId) });
    })
  );

  return router;
}

/**
 * /api/club-memberships
 */
export function createClubMembershipsRouter() {
  const router = Router();

  router.post(
    '/:id/approve',
    STAFF_ROLES,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'MEMBERSHIP_NOT_FOUND', 'Club membership');
      const { note } = parse(optionalNoteSchema, req.body ?? {}, 'decision');
      res.json({ data: await decideMembership(req.ctx!, id, 'approved', note) });
    })
  );

  router.post(
    '/:id/reject',
    STAFF_ROLES,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'MEMBERSHIP_NOT_FOUND', 'Club membership');
      const { note } = parse(requiredDecisionNoteSchema, req.body ?? {}, 'decision');
      res.json({ data: await decideMembership(req.ctx!, id, 'rejected', note) });
    })
  );

  router.post(
    '/:id/remove',
    STAFF_ROLES,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'MEMBERSHIP_NOT_FOUND', 'Club membership');
      const { note } = parse(requiredDecisionNoteSchema, req.body ?? {}, 'removal reason');
      res.json({ data: await removeClubMember(req.ctx!, id, note) });
    })
  );

  router.post(
    '/:id/role',
    STAFF_ROLES,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'MEMBERSHIP_NOT_FOUND', 'Club membership');
      const { memberRole } = parse(setMemberRoleSchema, req.body ?? {}, 'member role');
      res.json({ data: await setClubMemberRole(req.ctx!, id, memberRole) });
    })
  );

  return router;
}

/**
 * /api/activity-log
 */
export function createActivityLogRouter() {
  const router = Router();

  router.get(
    '/stats',
    STAFF_ROLES,
    handle(async (req, res) => {
      res.json({ data: await getActivityStats(req.ctx!) });
    })
  );

  router.get(
    '/summary',
    STUDENT_ONLY,
    handle(async (req, res) => {
      res.json({ data: await getStudentLogSummary(req.ctx!) });
    })
  );

  router.get(
    '/',
    ALL_TENANT_ROLES,
    handle(async (req, res) => {
      const query = parse(listActivityLogQuerySchema, req.query, 'query parameters');
      const role = req.ctx!.role;

      if (query.scope === 'mine' && role !== 'student') {
        throw new ApiError(403, 'FORBIDDEN', 'Only students have a personal activity log.');
      }
      if (
        (query.scope === 'all' || query.scope === 'review') &&
        !['faculty', 'hod', 'institution_admin'].includes(role)
      ) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to view student logs.');
      }
      if (
        query.scope === 'verified' &&
        !['placement_officer', 'institution_admin', 'hod'].includes(role)
      ) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to view verified logs.');
      }

      res.json(await listActivityLog(req.ctx!, query));
    })
  );

  router.post(
    '/',
    STUDENT_ONLY,
    handle(async (req, res) => {
      const input = parse(createActivityLogSchema(), req.body, 'activity log entry');
      res.status(201).json({ data: await createActivityEntry(req.ctx!, input) });
    })
  );

  router.patch(
    '/:id',
    STUDENT_ONLY,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'ENTRY_NOT_FOUND', 'Activity log entry');
      const input = parse(updateActivityLogSchema(), req.body, 'activity log update');
      res.json({ data: await updateActivityEntry(req.ctx!, id, input) });
    })
  );

  router.delete(
    '/:id',
    STUDENT_ONLY,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'ENTRY_NOT_FOUND', 'Activity log entry');
      res.json({ data: await removeActivityEntry(req.ctx!, id) });
    })
  );

  router.post(
    '/:id/verify',
    STAFF_ROLES,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'ENTRY_NOT_FOUND', 'Activity log entry');
      const { note } = parse(verifyEntrySchema, req.body ?? {}, 'verification');
      res.json({ data: await verifyActivityEntry(req.ctx!, id, 'verified', note) });
    })
  );

  router.post(
    '/:id/reject',
    STAFF_ROLES,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'ENTRY_NOT_FOUND', 'Activity log entry');
      const { note } = parse(rejectEntrySchema, req.body ?? {}, 'rejection');
      res.json({ data: await verifyActivityEntry(req.ctx!, id, 'rejected', note) });
    })
  );

  return router;
}

/**
 * /api/assigned-activities
 */
export function createAssignedActivitiesRouter() {
  const router = Router();
  const nonPlacement = requireRole('student', 'faculty', 'hod', 'institution_admin');

  router.get(
    '/students',
    STAFF_ROLES,
    handle(async (req, res) => {
      const { search } = parse(
        z.object({ search: z.string().trim().max(100).optional() }),
        req.query,
        'query parameters'
      );
      res.json({ data: await listAssignableStudents(req.ctx!, search || undefined) });
    })
  );

  router.get(
    '/summary',
    STUDENT_ONLY,
    handle(async (req, res) => {
      res.json({ data: await getAssignedSummary(req.ctx!) });
    })
  );

  router.delete(
    '/assignees/:assigneeId',
    STAFF_ROLES,
    handle(async (req, res) => {
      const assigneeId = parseUuid(req.params.assigneeId, 'ASSIGNMENT_NOT_FOUND', 'Assignee');
      res.json({ data: await removeActivityAssignee(req.ctx!, assigneeId) });
    })
  );

  router.post(
    '/assignees/:assigneeId/submit',
    STUDENT_ONLY,
    handle(async (req, res) => {
      const assigneeId = parseUuid(req.params.assigneeId, 'ASSIGNMENT_NOT_FOUND', 'Assignment');
      const input = parse(submitAssignedSchema, req.body ?? {}, 'submission');
      res.json({ data: await submitAssignedActivity(req.ctx!, assigneeId, input) });
    })
  );

  router.post(
    '/assignees/:assigneeId/review',
    STAFF_ROLES,
    handle(async (req, res) => {
      const assigneeId = parseUuid(req.params.assigneeId, 'ASSIGNMENT_NOT_FOUND', 'Assignment');
      const input = parse(reviewAssignedSchema, req.body ?? {}, 'review');
      res.json({ data: await reviewAssignedActivity(req.ctx!, assigneeId, input) });
    })
  );

  router.get(
    '/',
    nonPlacement,
    handle(async (req, res) => {
      const query = parse(listAssignedQuerySchema, req.query, 'query parameters');
      const role = req.ctx!.role;

      if (query.scope === 'mine') {
        if (role !== 'student') {
          throw new ApiError(403, 'FORBIDDEN', 'Only students have assigned activities.');
        }
        res.json(await listMyAssignedActivities(req.ctx!, query));
        return;
      }

      if (role === 'student') {
        throw new ApiError(403, 'FORBIDDEN', 'Students can only view their own assignments.');
      }
      res.json(await listStaffAssignedActivities(req.ctx!, query));
    })
  );

  router.get(
    '/:id',
    nonPlacement,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'ACTIVITY_NOT_FOUND', 'Assigned activity');
      res.json({ data: await getAssignedActivityDetail(req.ctx!, id) });
    })
  );

  router.post(
    '/',
    STAFF_ROLES,
    handle(async (req, res) => {
      const input = parse(createAssignedActivitySchema, req.body, 'assigned activity');
      res.status(201).json({ data: await createAssignedActivity(req.ctx!, input) });
    })
  );

  router.patch(
    '/:id',
    STAFF_ROLES,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'ACTIVITY_NOT_FOUND', 'Assigned activity');
      const input = parse(updateAssignedActivitySchema, req.body, 'assigned activity update');
      res.json({ data: await updateAssignedActivity(req.ctx!, id, input) });
    })
  );

  router.post(
    '/:id/assignees',
    STAFF_ROLES,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'ACTIVITY_NOT_FOUND', 'Assigned activity');
      const { target } = parse(z.object({ target: targetSchema }), req.body, 'assignee target');
      res.json({ data: await addActivityAssignees(req.ctx!, id, target) });
    })
  );

  router.post(
    '/:id/review-bulk',
    STAFF_ROLES,
    handle(async (req, res) => {
      const id = parseUuid(req.params.id, 'ACTIVITY_NOT_FOUND', 'Assigned activity');
      const input = parse(reviewBulkSchema, req.body, 'bulk review');
      res.json({ data: await reviewAssignedActivityBulk(req.ctx!, id, input) });
    })
  );

  return router;
}
