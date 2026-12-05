import crypto from 'node:crypto';
import cors from 'cors';
import express from 'express';
import { createAuthMiddleware } from './core/auth.js';
import type { ApiEnv } from './core/env.js';
import { ApiError, errorHandler } from './core/errors.js';
import { requireRole } from './core/requireRole.js';
import { attendanceRouter } from './modules/attendance/routes.js';
import { eventsRouter } from './modules/events/routes.js';
import { getAdminClient } from './modules/admin/adminClient.js';
import { createAdminRouter } from './modules/admin/admin.routes.js';
import {
  createCourseAssignmentsRouter,
  createLeaveRequestsRouter,
} from './modules/faculty-workflow/facultyWorkflow.routes.js';
import { ConsoleEmailProvider } from './modules/people/emailProvider.js';
import { createPeopleRouter } from './modules/people/people.routes.js';
import { createPublicRouter } from './modules/public/public.routes.js';
import { SupabaseRateLimiter } from './modules/public/rateLimiter.js';

export function createApp(env: ApiEnv) {
  const app = express();
  app.set('trust proxy', 1);
  const requireAuth = createAuthMiddleware(env.SUPABASE_URL, env.SUPABASE_ANON_KEY);

  app.use(cors({ origin: env.WEB_URL, credentials: true }));
  app.use(express.json());

  app.use((req, _res, next) => {
    req.requestId = crypto.randomUUID();
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ data: { status: 'ok' } });
  });

  app.get('/api/me', requireAuth, async (req, res, next) => {
    try {
      const ctx = req.ctx!;
      const [personRes, tenantRes] = await Promise.all([
        ctx.userClient
          .from('people')
          .select('id, full_name, role')
          .eq('id', ctx.userId)
          .single(),
        ctx.userClient
          .from('tenants')
          .select('id, name')
          .eq('id', ctx.tenantId)
          .single(),
      ]);

      if (personRes.error) throw personRes.error;
      if (tenantRes.error) throw tenantRes.error;
      if (!personRes.data || !tenantRes.data) {
        throw new ApiError(404, 'NOT_FOUND', 'User profile or tenant not found.');
      }

      res.json({
        data: {
          id: personRes.data.id,
          fullName: personRes.data.full_name,
          role: ctx.role,
          tenantName: tenantRes.data.name,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.get(
    '/api/admin/ping',
    requireAuth,
    requireRole('institution_admin'),
    (_req, res) => {
      res.json({ data: { ok: true } });
    }
  );

  app.use('/api/public', createPublicRouter(new SupabaseRateLimiter(getAdminClient)));
  app.use('/api/admin', requireAuth, createAdminRouter(env.WEB_URL));
  app.use('/api/people', requireAuth, createPeopleRouter(new ConsoleEmailProvider()));
  app.use('/api/leave-requests', requireAuth, createLeaveRequestsRouter());
  app.use('/api/course-assignments', requireAuth, createCourseAssignmentsRouter());

  // requireAuth runs only for these paths, so unknown URLs still return 404.
  app.use(
    ['/api/attendance-courses', '/api/attendance-sessions', '/api/my-attendance', '/api/events'],
    requireAuth
  );
  app.use('/api', attendanceRouter, eventsRouter);

  app.use((_req, _res, next) => {
    next(new ApiError(404, 'NOT_FOUND', 'Endpoint not found.'));
  });

  app.use(errorHandler);

  return app;
}
