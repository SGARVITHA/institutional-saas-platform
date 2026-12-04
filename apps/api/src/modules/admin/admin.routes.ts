import { Router } from 'express';
import { ApiError } from '../../core/errors.js';
import { getAdminClient } from './adminClient.js';
import {
  createTenantSchema,
  listAccessRequestsQuerySchema,
  updateAccessRequestSchema,
  updateTenantStatusSchema,
} from './admin.schemas.js';
import {
  createTenant,
  listAccessRequests,
  listTenants,
  updateAccessRequestStatus,
  updateTenantStatus,
} from './admin.service.js';
import { requirePlatformAdmin } from './requirePlatformAdmin.js';

export function createAdminRouter(webUrl: string) {
  const router = Router();

  router.use(requirePlatformAdmin);

  router.get('/access-requests', async (req, res, next) => {
    try {
      const parsed = listAccessRequestsQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid query parameters.', {
          issues: parsed.error.issues,
        });
      }
      const result = await listAccessRequests(getAdminClient(), parsed.data);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/access-requests/:id', async (req, res, next) => {
    try {
      const parsed = updateAccessRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid status payload.', {
          issues: parsed.error.issues,
        });
      }
      const updated = await updateAccessRequestStatus(
        getAdminClient(),
        req.params.id,
        parsed.data.status
      );
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  });

  router.get('/tenants', async (_req, res, next) => {
    try {
      const tenants = await listTenants(getAdminClient());
      res.json({ data: tenants });
    } catch (err) {
      next(err);
    }
  });

  router.post('/tenants', async (req, res, next) => {
    try {
      const parsed = createTenantSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid institution payload.', {
          issues: parsed.error.issues,
        });
      }
      const created = await createTenant(
        getAdminClient(),
        req.ctx!.userId,
        parsed.data,
        webUrl
      );
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/tenants/:id', async (req, res, next) => {
    try {
      const parsed = updateTenantStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid tenant status payload.', {
          issues: parsed.error.issues,
        });
      }
      const updated = await updateTenantStatus(
        getAdminClient(),
        req.ctx!.userId,
        req.params.id,
        parsed.data.status
      );
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
