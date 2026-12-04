import { Router, type NextFunction, type Request, type Response } from 'express';
import { z, type ZodTypeAny } from 'zod';
import { ApiError } from '../../core/errors.js';
import { requireRole } from '../../core/requireRole.js';
import {
  createCourseAssignment,
  listCourseAssignments,
  listTeachingStaff,
  removeCourseAssignment,
  updateCourseAssignment,
} from './courseAssignments.service.js';
import {
  createCourseAssignmentSchema,
  createLeaveRequestSchema,
  listAssignmentsQuerySchema,
  listLeaveQuerySchema,
  rejectLeaveSchema,
  reviewLeaveSchema,
  updateCourseAssignmentSchema,
} from './facultyWorkflow.schemas.js';
import {
  cancelLeaveRequest,
  createLeaveRequest,
  getLeaveSummary,
  listLeaveRequests,
  reviewLeaveRequest,
} from './leaveRequests.service.js';

const idSchema = z.string().uuid();

function parse<T extends ZodTypeAny>(schema: T, value: unknown, what: string): z.infer<T> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', `Invalid ${what}.`, {
      issues: parsed.error.issues,
    });
  }
  return parsed.data;
}

function parseId(req: Request, notFoundCode: string, label: string): string {
  const parsed = idSchema.safeParse(req.params.id);
  if (!parsed.success) throw new ApiError(404, notFoundCode, `${label} not found.`);
  return parsed.data;
}

type Handler = (req: Request, res: Response) => Promise<void>;

function handle(fn: Handler) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };
}

/**
 * /api/leave-requests
 * Faculty and HODs apply for leave. HODs and institution admins review it.
 */
export function createLeaveRequestsRouter() {
  const router = Router();
  const applicants = requireRole('faculty', 'hod');
  const reviewers = requireRole('hod', 'institution_admin');

  router.get(
    '/',
    requireRole('faculty', 'hod', 'institution_admin'),
    handle(async (req, res) => {
      const query = parse(listLeaveQuerySchema, req.query, 'query parameters');
      const role = req.ctx!.role;
      if (query.scope === 'review' && role === 'faculty') {
        throw new ApiError(403, 'FORBIDDEN', 'Only HODs and admins can review leave.');
      }
      if (query.scope === 'mine' && role === 'institution_admin') {
        throw new ApiError(403, 'FORBIDDEN', 'Institution admins do not apply for faculty leave.');
      }
      res.json(await listLeaveRequests(req.ctx!, query));
    })
  );

  router.get(
    '/summary',
    requireRole('faculty', 'hod', 'institution_admin'),
    handle(async (req, res) => {
      res.json({ data: await getLeaveSummary(req.ctx!) });
    })
  );

  router.post(
    '/',
    applicants,
    handle(async (req, res) => {
      const input = parse(createLeaveRequestSchema(), req.body, 'leave request');
      res.status(201).json({ data: await createLeaveRequest(req.ctx!, input) });
    })
  );

  router.post(
    '/:id/cancel',
    applicants,
    handle(async (req, res) => {
      const id = parseId(req, 'LEAVE_NOT_FOUND', 'Leave request');
      res.json({ data: await cancelLeaveRequest(req.ctx!, id) });
    })
  );

  router.post(
    '/:id/approve',
    reviewers,
    handle(async (req, res) => {
      const id = parseId(req, 'LEAVE_NOT_FOUND', 'Leave request');
      const { note } = parse(reviewLeaveSchema, req.body ?? {}, 'review');
      res.json({ data: await reviewLeaveRequest(req.ctx!, id, 'approved', note) });
    })
  );

  router.post(
    '/:id/reject',
    reviewers,
    handle(async (req, res) => {
      const id = parseId(req, 'LEAVE_NOT_FOUND', 'Leave request');
      const { note } = parse(rejectLeaveSchema, req.body ?? {}, 'review');
      res.json({ data: await reviewLeaveRequest(req.ctx!, id, 'rejected', note) });
    })
  );

  return router;
}

/**
 * /api/course-assignments
 * HODs and institution admins assign courses. Faculty and HODs read their own.
 */
export function createCourseAssignmentsRouter() {
  const router = Router();
  const managers = requireRole('hod', 'institution_admin');

  router.get(
    '/',
    requireRole('faculty', 'hod', 'institution_admin'),
    handle(async (req, res) => {
      const query = parse(listAssignmentsQuerySchema, req.query, 'query parameters');
      const role = req.ctx!.role;
      if (query.scope === 'all' && role === 'faculty') {
        throw new ApiError(403, 'FORBIDDEN', 'Only HODs and admins can see all assignments.');
      }
      if (query.scope === 'mine' && role === 'institution_admin') {
        query.scope = 'all';
      }
      res.json(await listCourseAssignments(req.ctx!, query));
    })
  );

  router.get(
    '/teaching-staff',
    managers,
    handle(async (req, res) => {
      const { academicTerm } = parse(
        z.object({ academicTerm: z.string().trim().max(30).optional() }),
        req.query,
        'query parameters'
      );
      res.json({ data: await listTeachingStaff(req.ctx!, academicTerm || undefined) });
    })
  );

  router.post(
    '/',
    managers,
    handle(async (req, res) => {
      const input = parse(createCourseAssignmentSchema, req.body, 'course assignment');
      res.status(201).json({ data: await createCourseAssignment(req.ctx!, input) });
    })
  );

  router.patch(
    '/:id',
    managers,
    handle(async (req, res) => {
      const id = parseId(req, 'NOT_FOUND', 'Course assignment');
      const input = parse(updateCourseAssignmentSchema, req.body, 'course assignment');
      res.json({ data: await updateCourseAssignment(req.ctx!, id, input) });
    })
  );

  router.delete(
    '/:id',
    managers,
    handle(async (req, res) => {
      const id = parseId(req, 'NOT_FOUND', 'Course assignment');
      res.json({ data: await removeCourseAssignment(req.ctx!, id) });
    })
  );

  return router;
}
