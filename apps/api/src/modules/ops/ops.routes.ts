import { Router } from 'express';
import { ApiError } from '../../core/errors.js';
import { requireRole } from '../../core/requireRole.js';
import * as clubsService from '../clubs/clubsService.js';
import {
  assertBatchWriteScope,
  assertDepartmentWriteScope,
  assertProgramWriteScope,
} from './ops.scope.js';
import * as opsService from './opsService.js';
import {
  createBatchSchema,
  createCourseSchema,
  createDepartmentSchema,
  createHolidaySchema,
  createProgramSchema,
  createTermSchema,
  enrollmentPayloadSchema,
  updateDepartmentSchema,
  uuidParamSchema,
} from './validation.js';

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

export function createOpsRouter() {
  const router = Router();

  // GET /api/ops/overview
  router.get('/overview', async (req, res, next) => {
    try {
      const overview = await opsService.getOverview(req.ctx!);
      res.json({ data: overview });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/ops/departments
  router.get('/departments', async (req, res, next) => {
    try {
      const departments = await opsService.listDepartments(req.ctx!);
      res.json({ data: departments });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/ops/departments
  router.post(
    '/departments',
    requireRole('institution_admin'),
    async (req, res, next) => {
      try {
        const body = parseBody(createDepartmentSchema, req.body);
        const created = await opsService.createDepartment(req.ctx!, body);
        res.status(201).json({ data: created });
      } catch (err) {
        next(err);
      }
    }
  );

  // GET /api/ops/departments/:id
  router.get('/departments/:id', async (req, res, next) => {
    try {
      const id = parseUuidParam(req.params.id, 'id');
      const dept = await opsService.getDepartmentById(req.ctx!, id);
      res.json({ data: dept });
    } catch (err) {
      next(err);
    }
  });

  // PATCH /api/ops/departments/:id
  router.patch(
    '/departments/:id',
    requireRole('institution_admin'),
    async (req, res, next) => {
      try {
        const id = parseUuidParam(req.params.id, 'id');
        const body = parseBody(updateDepartmentSchema, req.body);
        const updated = await opsService.updateDepartment(req.ctx!, id, body);
        res.json({ data: updated });
      } catch (err) {
        next(err);
      }
    }
  );

  // GET /api/ops/programs
  router.get('/programs', async (req, res, next) => {
    try {
      const deptFilter =
        typeof req.query.department_id === 'string'
          ? parseUuidParam(req.query.department_id, 'department_id')
          : undefined;
      const programs = await opsService.listPrograms(req.ctx!, deptFilter);
      res.json({ data: programs });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/ops/programs
  router.post(
    '/programs',
    requireRole('institution_admin'),
    async (req, res, next) => {
      try {
        const body = parseBody(createProgramSchema, req.body);
        const created = await opsService.createProgram(req.ctx!, body);
        res.status(201).json({ data: created });
      } catch (err) {
        next(err);
      }
    }
  );

  // GET /api/ops/batches
  router.get('/batches', async (req, res, next) => {
    try {
      const programFilter =
        typeof req.query.program_id === 'string'
          ? parseUuidParam(req.query.program_id, 'program_id')
          : undefined;
      const batches = await opsService.listBatches(req.ctx!, programFilter);
      res.json({ data: batches });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/ops/batches
  router.post(
    '/batches',
    requireRole('institution_admin', 'hod'),
    async (req, res, next) => {
      try {
        const body = parseBody(createBatchSchema, req.body);
        await assertProgramWriteScope(req.ctx!, body.program_id);
        const created = await opsService.createBatch(req.ctx!, body);
        res.status(201).json({ data: created });
      } catch (err) {
        next(err);
      }
    }
  );

  // GET /api/ops/courses
  router.get('/courses', async (req, res, next) => {
    try {
      const deptFilter =
        typeof req.query.department_id === 'string'
          ? parseUuidParam(req.query.department_id, 'department_id')
          : undefined;
      const courses = await opsService.listCourses(req.ctx!, deptFilter);
      res.json({ data: courses });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/ops/courses
  router.post(
    '/courses',
    requireRole('institution_admin', 'hod'),
    async (req, res, next) => {
      try {
        const body = parseBody(createCourseSchema, req.body);
        await assertDepartmentWriteScope(req.ctx!, body.department_id);
        const created = await opsService.createCourse(req.ctx!, body);
        res.status(201).json({ data: created });
      } catch (err) {
        next(err);
      }
    }
  );

  // GET /api/ops/batches/:batchId/enrollments
  router.get('/batches/:batchId/enrollments', async (req, res, next) => {
    try {
      const batchId = parseUuidParam(req.params.batchId, 'batchId');
      const enrollments = await opsService.listBatchEnrollments(req.ctx!, batchId);
      res.json({ data: enrollments });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/ops/batches/:batchId/enrollments
  router.post(
    '/batches/:batchId/enrollments',
    requireRole('institution_admin', 'hod'),
    async (req, res, next) => {
      try {
        const batchId = parseUuidParam(req.params.batchId, 'batchId');
        await assertBatchWriteScope(req.ctx!, batchId);

        const parsed = parseBody(enrollmentPayloadSchema, req.body);
        const items = Array.isArray(parsed)
          ? parsed
          : 'enrollments' in parsed
            ? parsed.enrollments
            : [parsed];

        const created = await opsService.createBatchEnrollments(req.ctx!, batchId, items);
        res.status(201).json({ data: created, count: created.length });
      } catch (err) {
        next(err);
      }
    }
  );

  // GET /api/ops/terms
  router.get('/terms', async (req, res, next) => {
    try {
      const result = await opsService.listTerms(req.ctx!);
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/ops/terms
  router.post(
    '/terms',
    requireRole('institution_admin'),
    async (req, res, next) => {
      try {
        const body = parseBody(createTermSchema, req.body);
        const created = await opsService.createTerm(req.ctx!, body);
        res.status(201).json({ data: created });
      } catch (err) {
        next(err);
      }
    }
  );

  // PATCH /api/ops/terms/:id/activate
  router.patch(
    '/terms/:id/activate',
    requireRole('institution_admin'),
    async (req, res, next) => {
      try {
        const id = parseUuidParam(req.params.id, 'id');
        const updated = await opsService.activateTerm(req.ctx!, id);
        res.json({ data: updated });
      } catch (err) {
        next(err);
      }
    }
  );

  // GET /api/ops/holidays
  router.get('/holidays', async (req, res, next) => {
    try {
      const termFilter =
        typeof req.query.term_id === 'string'
          ? parseUuidParam(req.query.term_id, 'term_id')
          : undefined;
      const holidays = await opsService.listHolidays(req.ctx!, termFilter);
      res.json({ data: holidays });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/ops/holidays
  router.post(
    '/holidays',
    requireRole('institution_admin'),
    async (req, res, next) => {
      try {
        const body = parseBody(createHolidaySchema, req.body);
        const created = await opsService.createHoliday(req.ctx!, body);
        res.status(201).json({ data: created });
      } catch (err) {
        next(err);
      }
    }
  );

  // DELETE /api/ops/holidays/:id and DELETE /api/ops/holidays?id=...
  router.delete(
    '/holidays/:id',
    requireRole('institution_admin'),
    async (req, res, next) => {
      try {
        const id = parseUuidParam(req.params.id, 'id');
        await opsService.deleteHoliday(req.ctx!, id);
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/holidays',
    requireRole('institution_admin'),
    async (req, res, next) => {
      try {
        const rawId =
          typeof req.query.id === 'string'
            ? req.query.id
            : typeof (req.body as Record<string, unknown> | undefined)?.id === 'string'
              ? String((req.body as Record<string, unknown>).id)
              : undefined;
        const id = parseUuidParam(rawId, 'id');
        await opsService.deleteHoliday(req.ctx!, id);
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    }
  );

  // GET /api/ops/students/:studentId/activities
  router.get('/students/:studentId/activities', async (req, res, next) => {
    try {
      const studentId = parseUuidParam(req.params.studentId, 'studentId');
      const activities = await clubsService.listStudentActivities(req.ctx!, studentId);
      res.json({ data: activities });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
