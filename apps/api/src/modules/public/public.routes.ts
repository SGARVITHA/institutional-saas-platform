import { Router } from 'express';
import { ApiError } from '../../core/errors.js';
import { getAdminClient } from '../admin/adminClient.js';
import { accessRequestSchema } from './public.schemas.js';
import type { RateLimiter } from './rateLimiter.js';

export function createPublicRouter(rateLimiter: RateLimiter) {
  const router = Router();

  router.post('/access-requests', async (req, res, next) => {
    try {
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const allowed = await rateLimiter.consume(`access_requests:${ip}`, 5, 900);
      if (!allowed) {
        throw new ApiError(
          429,
          'RATE_LIMITED',
          'Too many requests. Please try again later.'
        );
      }

      const parsed = accessRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid access request.', {
          issues: parsed.error.issues,
        });
      }

      // Honeypot check: if filled, do not insert into database
      if (parsed.data.website && parsed.data.website.trim().length > 0) {
        res.status(201).json({ data: { accepted: true } });
        return;
      }

      const admin = getAdminClient();
      const { error } = await admin.from('access_requests').insert({
        institution_name: parsed.data.institutionName,
        contact_name: parsed.data.yourName,
        contact_email: parsed.data.workEmail,
        contact_role: parsed.data.role,
        approx_size: parsed.data.studentCount,
        message: parsed.data.message ?? null,
        status: 'new',
      });

      if (error) {
        throw error;
      }

      res.status(201).json({ data: { accepted: true } });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
