import { Router } from 'express';
import { ApiError } from '../../core/errors.js';
import { requireRole } from '../../core/requireRole.js';
import { validateBody } from '../../core/validate.js';
import {
  applyDriveSchema,
  createCompanySchema,
  createDriveSchema,
  issueOfferSchema,
  scheduleInterviewSchema,
  updateApplicationStageSchema,
  updateCompanySchema,
  updateDriveSchema,
  updateInterviewSchema,
  updateOfferSchema,
  updateOfferStatusSchema,
  updateOwnResumeSchema,
  upsertStudentProfileSchema,
} from './placements.schemas.js';
import {
  applyToDrive,
  createCompany,
  createDrive,
  getDriveEligibilityPool,
  getOverviewAndReports,
  issueOffer,
  listApplications,
  listCompanies,
  listDrives,
  listOffers,
  listStudentProfiles,
  scheduleInterview,
  updateApplicationStage,
  updateCompany,
  updateDrive,
  updateInterview,
  updateOfferDetails,
  updateOfferStatus,
  updateOwnResume,
  upsertStudentProfile,
  withdrawApplication,
} from './placements.service.js';

const OFFICER_ROLES = ['placement_officer', 'institution_admin'] as const;

export function createPlacementsRouter() {
  const router = Router();

  // Dashboard & Analytics
  router.get('/overview', requireRole('placement_officer', 'institution_admin', 'student'), async (req, res, next) => {
    try {
      const data = await getOverviewAndReports(req.ctx!);
      res.json({ data });
    } catch (err) {
      next(err);
    }
  });

  // Companies
  router.get('/companies', requireRole('placement_officer', 'institution_admin', 'student'), async (req, res, next) => {
    try {
      const companies = await listCompanies(req.ctx!);
      res.json({ data: companies });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/companies',
    requireRole(...OFFICER_ROLES),
    validateBody(createCompanySchema),
    async (req, res, next) => {
      try {
        const company = await createCompany(req.ctx!, req.body);
        res.status(201).json({ data: company });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/companies/:id',
    requireRole(...OFFICER_ROLES),
    validateBody(updateCompanySchema),
    async (req, res, next) => {
      try {
        const company = await updateCompany(req.ctx!, String(req.params.id), req.body);
        res.json({ data: company });
      } catch (err) {
        next(err);
      }
    }
  );

  // Drives & Eligibility
  router.get('/drives', requireRole('placement_officer', 'institution_admin', 'student'), async (req, res, next) => {
    try {
      const drives = await listDrives(req.ctx!);
      res.json({ data: drives });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/drives',
    requireRole(...OFFICER_ROLES),
    validateBody(createDriveSchema),
    async (req, res, next) => {
      try {
        const drive = await createDrive(req.ctx!, req.body);
        res.status(201).json({ data: drive });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/drives/:id',
    requireRole(...OFFICER_ROLES),
    validateBody(updateDriveSchema),
    async (req, res, next) => {
      try {
        const drive = await updateDrive(req.ctx!, String(req.params.id), req.body);
        res.json({ data: drive });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/drives/:id/eligibility-pool', requireRole(...OFFICER_ROLES), async (req, res, next) => {
    try {
      const pool = await getDriveEligibilityPool(req.ctx!, String(req.params.id));
      res.json({ data: pool });
    } catch (err) {
      next(err);
    }
  });

  // Student placement academic profiles
  router.get(
    '/student-profiles',
    requireRole('placement_officer', 'institution_admin', 'student'),
    async (req, res, next) => {
      try {
        const profiles = await listStudentProfiles(req.ctx!);
        res.json({ data: profiles });
      } catch (err) {
        next(err);
      }
    }
  );

  router.put(
    '/student-profiles/:userId',
    requireRole(...OFFICER_ROLES),
    validateBody(upsertStudentProfileSchema),
    async (req, res, next) => {
      try {
        const profile = await upsertStudentProfile(req.ctx!, String(req.params.userId), req.body);
        res.json({ data: profile });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/student-profiles/me/resume',
    requireRole('student'),
    validateBody(updateOwnResumeSchema),
    async (req, res, next) => {
      try {
        const profile = await updateOwnResume(req.ctx!, req.body.resumeUrl);
        res.json({ data: profile });
      } catch (err) {
        next(err);
      }
    }
  );

  // Applications & Interviews
  router.get(
    '/applications',
    requireRole('placement_officer', 'institution_admin', 'student'),
    async (req, res, next) => {
      try {
        const applications = await listApplications(req.ctx!);
        res.json({ data: applications });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/drives/:id/apply',
    requireRole('student'),
    validateBody(applyDriveSchema),
    async (req, res, next) => {
      try {
        const app = await applyToDrive(req.ctx!, String(req.params.id), req.body);
        res.status(201).json({ data: app });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/applications/:id/withdraw', requireRole('student'), async (req, res, next) => {
    try {
      const app = await withdrawApplication(req.ctx!, String(req.params.id));
      res.json({ data: app });
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/applications/:id/stage',
    requireRole(...OFFICER_ROLES),
    validateBody(updateApplicationStageSchema),
    async (req, res, next) => {
      try {
        const app = await updateApplicationStage(req.ctx!, String(req.params.id), req.body);
        res.json({ data: app });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/applications/:id/interviews',
    requireRole(...OFFICER_ROLES),
    validateBody(scheduleInterviewSchema),
    async (req, res, next) => {
      try {
        const interview = await scheduleInterview(req.ctx!, String(req.params.id), req.body);
        res.status(201).json({ data: interview });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/interviews/:id',
    requireRole(...OFFICER_ROLES),
    validateBody(updateInterviewSchema),
    async (req, res, next) => {
      try {
        const interview = await updateInterview(req.ctx!, String(req.params.id), req.body);
        res.json({ data: interview });
      } catch (err) {
        next(err);
      }
    }
  );

  // Offers
  router.get(
    '/offers',
    requireRole('placement_officer', 'institution_admin', 'student'),
    async (req, res, next) => {
      try {
        const offers = await listOffers(req.ctx!);
        res.json({ data: offers });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/applications/:id/offer',
    requireRole(...OFFICER_ROLES),
    validateBody(issueOfferSchema),
    async (req, res, next) => {
      try {
        const offer = await issueOffer(req.ctx!, String(req.params.id), req.body);
        res.status(201).json({ data: offer });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/offers/:id',
    requireRole(...OFFICER_ROLES),
    validateBody(updateOfferSchema),
    async (req, res, next) => {
      try {
        const offer = await updateOfferDetails(req.ctx!, String(req.params.id), req.body);
        res.json({ data: offer });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/offers/:id/status',
    requireRole('placement_officer', 'institution_admin', 'student'),
    validateBody(updateOfferStatusSchema),
    async (req, res, next) => {
      try {
        const offer = await updateOfferStatus(req.ctx!, String(req.params.id), req.body);
        res.json({ data: offer });
      } catch (err) {
        next(err);
      }
    }
  );

  // Reports
  router.get('/reports', requireRole(...OFFICER_ROLES), async (req, res, next) => {
    try {
      const overview = await getOverviewAndReports(req.ctx!);
      res.json({ data: overview });
    } catch (err) {
      next(err);
    }
  });

  // Also list student members from public.people so officers can attach placement academic profiles
  router.get('/student-directory', requireRole(...OFFICER_ROLES), async (req, res, next) => {
    try {
      const { data, error } = await req.ctx!.userClient
        .from('people')
        .select('id, full_name, role')
        .eq('role', 'student')
        .order('full_name');
      if (error) throw error;
      res.json({
        data: ((data ?? []) as Array<{ id: string; full_name: string }>).map((p) => ({
          userId: p.id,
          fullName: p.full_name,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.use((_req, _res, next) => {
    next(new ApiError(404, 'NOT_FOUND', 'Placement endpoint not found.'));
  });

  return router;
}
