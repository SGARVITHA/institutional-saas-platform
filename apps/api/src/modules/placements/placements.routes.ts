import { Router } from 'express';
import { ApiError } from '../../core/errors.js';
import { requireRole } from '../../core/requireRole.js';
import {
  analyticsQuerySchema,
  applyDriveSchema,
  createAnnouncementSchema,
  createCompanySchema,
  createDriveSchema,
  eligibilityRuleSchema,
  exportReportQuerySchema,
  listApplicationsQuerySchema,
  listCompaniesQuerySchema,
  listDrivesQuerySchema,
  updateApplicationStatusSchema,
  updateCompanySchema,
  updateDriveSchema,
  withdrawApplicationSchema,
} from './placements.schemas.js';
import {
  applyToDrive,
  createAnnouncement,
  createCompany,
  createDrive,
  deleteAnnouncement,
  exportAnalyticsCsv,
  getApplication,
  getCatalog,
  getCompany,
  getDrive,
  getDriveEligibility,
  getOfficerDashboard,
  getPlacementAnalytics,
  getStudentPlacementOverview,
  listAnnouncements,
  listApplications,
  listCompanies,
  listDrives,
  setCompanyStatus,
  transitionDriveStatus,
  updateApplicationStatus,
  updateCompany,
  updateDrive,
  updateDriveEligibility,
  withdrawApplication,
} from './placements.service.js';

function parseOrThrow<T>(
  schema: { safeParse: (input: unknown) => { success: true; data: T } | { success: false; error: { issues: unknown[] } } },
  input: unknown,
  message: string
): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', message, {
      issues: parsed.error.issues,
    });
  }
  return parsed.data;
}

export function createPlacementsRouter() {
  const router = Router();

  // Shared read catalog (departments, programs, batches, graduation years + adapter source)
  router.get(
    '/catalog',
    requireRole('placement_officer', 'institution_admin', 'hod', 'faculty', 'student'),
    async (req, res, next) => {
      try {
        const data = await getCatalog(req.ctx!);
        res.json({ data });
      } catch (err) {
        next(err);
      }
    }
  );

  // Officer & oversight dashboard
  router.get(
    '/dashboard',
    requireRole('placement_officer', 'institution_admin', 'hod'),
    async (req, res, next) => {
      try {
        const data = await getOfficerDashboard(req.ctx!);
        res.json({ data });
      } catch (err) {
        next(err);
      }
    }
  );

  // Student placement dashboard
  router.get('/student/overview', requireRole('student'), async (req, res, next) => {
    try {
      const data = await getStudentPlacementOverview(req.ctx!);
      res.json({ data });
    } catch (err) {
      next(err);
    }
  });

  // Companies
  router.get(
    '/companies',
    requireRole('placement_officer', 'institution_admin', 'hod', 'faculty', 'student'),
    async (req, res, next) => {
      try {
        const query = parseOrThrow(listCompaniesQuerySchema, req.query, 'Invalid company query.');
        const result = await listCompanies(req.ctx!, query);
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/companies/:id',
    requireRole('placement_officer', 'institution_admin', 'hod', 'faculty', 'student'),
    async (req, res, next) => {
      try {
        const data = await getCompany(req.ctx!, String(req.params.id));
        res.json({ data });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/companies', requireRole('placement_officer'), async (req, res, next) => {
    try {
      const body = parseOrThrow(createCompanySchema, req.body, 'Invalid company payload.');
      const created = await createCompany(req.ctx!, body);
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/companies/:id', requireRole('placement_officer'), async (req, res, next) => {
    try {
      const body = parseOrThrow(updateCompanySchema, req.body, 'Invalid company update payload.');
      const updated = await updateCompany(req.ctx!, String(req.params.id), body);
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  });

  router.post('/companies/:id/archive', requireRole('placement_officer'), async (req, res, next) => {
    try {
      const updated = await setCompanyStatus(req.ctx!, String(req.params.id), 'archived');
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  });

  router.post('/companies/:id/restore', requireRole('placement_officer'), async (req, res, next) => {
    try {
      const updated = await setCompanyStatus(req.ctx!, String(req.params.id), 'active');
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  });

  // Drives
  router.get(
    '/drives',
    requireRole('placement_officer', 'institution_admin', 'hod', 'faculty', 'student'),
    async (req, res, next) => {
      try {
        const query = parseOrThrow(listDrivesQuerySchema, req.query, 'Invalid drive query.');
        const result = await listDrives(req.ctx!, query);
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/drives/:id',
    requireRole('placement_officer', 'institution_admin', 'hod', 'faculty', 'student'),
    async (req, res, next) => {
      try {
        const data = await getDrive(req.ctx!, String(req.params.id));
        res.json({ data });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/drives', requireRole('placement_officer'), async (req, res, next) => {
    try {
      const body = parseOrThrow(createDriveSchema, req.body, 'Invalid placement drive payload.');
      const created = await createDrive(req.ctx!, body);
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/drives/:id', requireRole('placement_officer'), async (req, res, next) => {
    try {
      const body = parseOrThrow(updateDriveSchema, req.body, 'Invalid drive update payload.');
      const updated = await updateDrive(req.ctx!, String(req.params.id), body);
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  });

  router.post('/drives/:id/publish', requireRole('placement_officer'), async (req, res, next) => {
    try {
      const updated = await transitionDriveStatus(req.ctx!, String(req.params.id), 'published');
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  });

  router.post('/drives/:id/unpublish', requireRole('placement_officer'), async (req, res, next) => {
    try {
      const updated = await transitionDriveStatus(req.ctx!, String(req.params.id), 'draft');
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  });

  router.post('/drives/:id/close', requireRole('placement_officer'), async (req, res, next) => {
    try {
      const updated = await transitionDriveStatus(req.ctx!, String(req.params.id), 'closed');
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  });

  router.post('/drives/:id/archive', requireRole('placement_officer'), async (req, res, next) => {
    try {
      const updated = await transitionDriveStatus(req.ctx!, String(req.params.id), 'archived');
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  });

  // Eligibility
  router.get(
    '/drives/:id/eligibility',
    requireRole('placement_officer', 'institution_admin', 'hod'),
    async (req, res, next) => {
      try {
        const data = await getDriveEligibility(req.ctx!, String(req.params.id));
        res.json({ data });
      } catch (err) {
        next(err);
      }
    }
  );

  router.put(
    '/drives/:id/eligibility',
    requireRole('placement_officer'),
    async (req, res, next) => {
      try {
        const body = parseOrThrow(eligibilityRuleSchema, req.body, 'Invalid eligibility criteria.');
        const data = await updateDriveEligibility(req.ctx!, String(req.params.id), body);
        res.json({ data });
      } catch (err) {
        next(err);
      }
    }
  );

  // Student application submission
  router.post('/drives/:id/apply', requireRole('student'), async (req, res, next) => {
    try {
      const body = parseOrThrow(applyDriveSchema, req.body ?? {}, 'Invalid application payload.');
      const created = await applyToDrive(req.ctx!, String(req.params.id), body);
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  });

  // Applications
  router.get(
    '/applications',
    requireRole('placement_officer', 'institution_admin', 'hod', 'student'),
    async (req, res, next) => {
      try {
        const query = parseOrThrow(
          listApplicationsQuerySchema,
          req.query,
          'Invalid applications query.'
        );
        const result = await listApplications(req.ctx!, query);
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/applications/:id',
    requireRole('placement_officer', 'institution_admin', 'hod', 'student'),
    async (req, res, next) => {
      try {
        const data = await getApplication(req.ctx!, String(req.params.id));
        res.json({ data });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/applications/:id/status',
    requireRole('placement_officer'),
    async (req, res, next) => {
      try {
        const body = parseOrThrow(
          updateApplicationStatusSchema,
          req.body,
          'Invalid application status payload.'
        );
        const updated = await updateApplicationStatus(req.ctx!, String(req.params.id), body);
        res.json({ data: updated });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/applications/:id/withdraw', requireRole('student'), async (req, res, next) => {
    try {
      const body = parseOrThrow(
        withdrawApplicationSchema,
        req.body ?? {},
        'Invalid withdrawal payload.'
      );
      const updated = await withdrawApplication(req.ctx!, String(req.params.id), body.reason);
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  });

  // Announcements
  router.get(
    '/announcements',
    requireRole('placement_officer', 'institution_admin', 'hod', 'faculty', 'student'),
    async (req, res, next) => {
      try {
        const data = await listAnnouncements(req.ctx!);
        res.json({ data });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/announcements', requireRole('placement_officer'), async (req, res, next) => {
    try {
      const body = parseOrThrow(createAnnouncementSchema, req.body, 'Invalid announcement.');
      const created = await createAnnouncement(req.ctx!, body);
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/announcements/:id', requireRole('placement_officer'), async (req, res, next) => {
    try {
      await deleteAnnouncement(req.ctx!, String(req.params.id));
      res.json({ data: { deleted: true } });
    } catch (err) {
      next(err);
    }
  });

  // Analytics & CSV reports
  router.get(
    '/analytics',
    requireRole('placement_officer', 'institution_admin', 'hod'),
    async (req, res, next) => {
      try {
        const query = parseOrThrow(analyticsQuerySchema, req.query, 'Invalid analytics query.');
        const data = await getPlacementAnalytics(req.ctx!, query);
        res.json({ data });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/reports/export',
    requireRole('placement_officer', 'institution_admin', 'hod'),
    async (req, res, next) => {
      try {
        const query = parseOrThrow(exportReportQuerySchema, req.query, 'Invalid export query.');
        const { filename, csv } = await exportAnalyticsCsv(req.ctx!, query);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.send(csv);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
