import { Router } from 'express';
import { ApiError } from '../../core/errors.js';
import { requireRole } from '../../core/requireRole.js';
import type { EmailProvider } from './emailProvider.js';
import {
  createPersonSchema,
  csvImportSchema,
  csvPreviewSchema,
  listMembersQuerySchema,
  updateMembershipSchema,
} from './people.schemas.js';
import {
  createPerson,
  getMember,
  importCsv,
  listMembers,
  previewCsv,
  setMembershipStatus,
  updateMembership,
} from './people.service.js';

export function createPeopleRouter(emailProvider?: EmailProvider) {
  const router = Router();

  router.use(requireRole('institution_admin'));

  router.post('/import/preview', async (req, res, next) => {
    try {
      const parsed = csvPreviewSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid CSV preview payload.', {
          issues: parsed.error.issues,
        });
      }
      const result = await previewCsv(req.ctx!, parsed.data.rows);
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/import', async (req, res, next) => {
    try {
      const parsed = csvImportSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid CSV import payload.', {
          issues: parsed.error.issues,
        });
      }
      const result = await importCsv(req.ctx!, parsed.data.rows, emailProvider);
      res.status(201).json({ data: result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const parsed = createPersonSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid person payload.', {
          issues: parsed.error.issues,
        });
      }
      const created = await createPerson(req.ctx!, parsed.data, emailProvider);
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  });

  router.get('/', async (req, res, next) => {
    try {
      const parsed = listMembersQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid query parameters.', {
          issues: parsed.error.issues,
        });
      }
      const result = await listMembers(req.ctx!, parsed.data);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const member = await getMember(req.ctx!, req.params.id);
      res.json({ data: member });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id', async (req, res, next) => {
    try {
      const parsed = updateMembershipSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid update payload.', {
          issues: parsed.error.issues,
        });
      }
      const updated = await updateMembership(req.ctx!, req.params.id, parsed.data);
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/deactivate', async (req, res, next) => {
    try {
      const updated = await setMembershipStatus(req.ctx!, req.params.id, 'suspended');
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/reactivate', async (req, res, next) => {
    try {
      const updated = await setMembershipStatus(req.ctx!, req.params.id, 'active');
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
