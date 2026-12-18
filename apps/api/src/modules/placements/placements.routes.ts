import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { ApiError } from '../../core/errors.js';
import { requireRole } from '../../core/requireRole.js';
import { validateBody, validateQuery } from '../../core/validate.js';
import {
  applicationsQuerySchema,
  applyDriveSchema,
  companiesQuerySchema,
  createCompanySchema,
  createDriveSchema,
  drivesQuerySchema,
  eligibilityPoolQuerySchema,
  interviewsQuerySchema,
  issueOfferSchema,
  offersQuerySchema,
  reportsQuerySchema,
  scheduleInterviewSchema,
  studentDirectoryQuerySchema,
  studentProfilesQuerySchema,
  updateApplicationStageSchema,
  updateCompanySchema,
  updateDriveSchema,
  updateInterviewSchema,
  updateOfferSchema,
  updateOfferStatusSchema,
  updateOwnProfileSchema,
  upsertStudentProfileSchema,
} from './placements.schemas.js';
import {
  applyToDrive,
  createCompany,
  createDrive,
  getAcademicCatalog,
  getCompanyDetail,
  getDriveEligibilityPool,
  getOverviewAndReports,
  issueOffer,
  listApplications,
  listCompanies,
  listDrives,
  listInterviews,
  listOffers,
  listStudentDirectory,
  listStudentProfiles,
  scheduleInterview,
  updateApplicationStage,
  updateCompany,
  updateDrive,
  updateInterview,
  updateOfferDetails,
  updateOfferStatus,
  updateOwnProfile,
  upsertStudentProfile,
  withdrawApplication,
} from './placements.service.js';

const OFFICER_ROLES = ['placement_officer', 'institution_admin'] as const;
const ANALYTICS_ROLES = ['placement_officer', 'institution_admin', 'hod'] as const;
const READ_CATALOG_ROLES = [
  'placement_officer',
  'institution_admin',
  'hod',
  'faculty',
  'student',
] as const;

const UUID_SCHEMA = z.string().uuid();

function validateUuidParam(paramName: string) {
  return function uuidValidator(req: Request, _res: Response, next: NextFunction): void {
    const parsed = UUID_SCHEMA.safeParse(req.params[paramName]);
    if (!parsed.success) {
      next(
        new ApiError(400, 'VALIDATION_ERROR', `Invalid ${paramName} parameter.`, {
          param: paramName,
        })
      );
      return;
    }
    next();
  };
}

function paginateList<T>(req: Request, rows: T[]) {
  const rawPage = Number(req.query.page);
  const rawPageSize = Number(req.query.pageSize);
  const hasExplicitPaging =
    Number.isInteger(rawPage) && rawPage > 0 ||
    (Number.isInteger(rawPageSize) && rawPageSize > 0);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const pageSize = hasExplicitPaging
    ? Number.isInteger(rawPageSize) && rawPageSize > 0 && rawPageSize <= 500
      ? rawPageSize
      : 50
    : Math.max(rows.length, 1);
  const start = (page - 1) * pageSize;
  return {
    data: rows.slice(start, start + pageSize),
    meta: {
      page,
      pageSize: hasExplicitPaging ? pageSize : rows.length,
      total: rows.length,
    },
  };
}

export function createPlacementsRouter() {
  const router = Router();

  // Academic catalog (Institutional Ops departments/programs/batches or fallback profile values)
  router.get('/catalog', requireRole(...READ_CATALOG_ROLES), async (req, res, next) => {
    try {
      const catalog = await getAcademicCatalog(req.ctx!);
      res.json({ data: catalog });
    } catch (err) {
      next(err);
    }
  });

  // Dashboard Overview & Analytics
  router.get(
    '/overview',
    requireRole(...ANALYTICS_ROLES),
    validateQuery(reportsQuerySchema),
    async (req, res, next) => {
      try {
        const filters = reportsQuerySchema.parse(req.query);
        const data = await getOverviewAndReports(req.ctx!, filters);
        res.json({ data });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/reports',
    requireRole(...ANALYTICS_ROLES),
    validateQuery(reportsQuerySchema),
    async (req, res, next) => {
      try {
        const filters = reportsQuerySchema.parse(req.query);
        const overview = await getOverviewAndReports(req.ctx!, filters);
        res.json({ data: overview });
      } catch (err) {
        next(err);
      }
    }
  );

  // Companies
  router.get(
    '/companies',
    requireRole(...READ_CATALOG_ROLES),
    validateQuery(companiesQuerySchema),
    async (req, res, next) => {
      try {
        const filters = companiesQuerySchema.parse(req.query);
        const companies = await listCompanies(req.ctx!, filters);
        res.json(paginateList(req, companies));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/companies/:id',
    requireRole(...READ_CATALOG_ROLES),
    validateUuidParam('id'),
    async (req, res, next) => {
      try {
        const company = await getCompanyDetail(req.ctx!, String(req.params.id));
        res.json({ data: company });
      } catch (err) {
        next(err);
      }
    }
  );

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
    validateUuidParam('id'),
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
  router.get(
    '/drives',
    requireRole(...READ_CATALOG_ROLES),
    validateQuery(drivesQuerySchema),
    async (req, res, next) => {
      try {
        const filters = drivesQuerySchema.parse(req.query);
        const drives = await listDrives(req.ctx!, filters);
        res.json(paginateList(req, drives));
      } catch (err) {
        next(err);
      }
    }
  );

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
    validateUuidParam('id'),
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

  router.get(
    '/drives/:id/eligibility-pool',
    requireRole(...ANALYTICS_ROLES),
    validateUuidParam('id'),
    validateQuery(eligibilityPoolQuerySchema),
    async (req, res, next) => {
      try {
        const filters = eligibilityPoolQuerySchema.parse(req.query);
        const pool = await getDriveEligibilityPool(req.ctx!, String(req.params.id), filters);
        res.json(paginateList(req, pool));
      } catch (err) {
        next(err);
      }
    }
  );

  // Student Placement Profiles
  router.get(
    '/student-profiles',
    requireRole('placement_officer', 'institution_admin', 'hod', 'student'),
    validateQuery(studentProfilesQuerySchema),
    async (req, res, next) => {
      try {
        const filters = studentProfilesQuerySchema.parse(req.query);
        const profiles = await listStudentProfiles(req.ctx!, filters);
        res.json(paginateList(req, profiles));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/student-directory',
    requireRole(...OFFICER_ROLES),
    validateQuery(studentDirectoryQuerySchema),
    async (req, res, next) => {
      try {
        const filters = studentDirectoryQuerySchema.parse(req.query);
        const directory = await listStudentDirectory(req.ctx!, filters);
        res.json(paginateList(req, directory));
      } catch (err) {
        next(err);
      }
    }
  );

  router.put(
    '/student-profiles/:userId',
    requireRole(...OFFICER_ROLES),
    validateUuidParam('userId'),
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
    '/student-profiles/me',
    requireRole('student'),
    validateBody(updateOwnProfileSchema),
    async (req, res, next) => {
      try {
        const profile = await updateOwnProfile(req.ctx!, req.body);
        res.json({ data: profile });
      } catch (err) {
        next(err);
      }
    }
  );

  // Applications & Interviews
  router.get(
    '/applications',
    requireRole('placement_officer', 'institution_admin', 'hod', 'student'),
    validateQuery(applicationsQuerySchema),
    async (req, res, next) => {
      try {
        const filters = applicationsQuerySchema.parse(req.query);
        const applications = await listApplications(req.ctx!, filters);
        res.json(paginateList(req, applications));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/drives/:id/apply',
    requireRole('student'),
    validateUuidParam('id'),
    validateBody(applyDriveSchema),
    async (req, res, next) => {
      try {
        const application = await applyToDrive(req.ctx!, String(req.params.id), req.body);
        res.status(201).json({ data: application });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/applications/:id/withdraw',
    requireRole('student'),
    validateUuidParam('id'),
    async (req, res, next) => {
      try {
        const application = await withdrawApplication(req.ctx!, String(req.params.id));
        res.json({ data: application });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/applications/:id/stage',
    requireRole(...OFFICER_ROLES),
    validateUuidParam('id'),
    validateBody(updateApplicationStageSchema),
    async (req, res, next) => {
      try {
        const application = await updateApplicationStage(
          req.ctx!,
          String(req.params.id),
          req.body
        );
        res.json({ data: application });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/interviews',
    requireRole('placement_officer', 'institution_admin', 'hod', 'student'),
    validateQuery(interviewsQuerySchema),
    async (req, res, next) => {
      try {
        const filters = interviewsQuerySchema.parse(req.query);
        const interviews = await listInterviews(req.ctx!, filters);
        res.json(paginateList(req, interviews));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/applications/:id/interviews',
    requireRole(...OFFICER_ROLES),
    validateUuidParam('id'),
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
    validateUuidParam('id'),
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
    requireRole('placement_officer', 'institution_admin', 'hod', 'student'),
    validateQuery(offersQuerySchema),
    async (req, res, next) => {
      try {
        const filters = offersQuerySchema.parse(req.query);
        const offers = await listOffers(req.ctx!, filters);
        res.json(paginateList(req, offers));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/applications/:id/offer',
    requireRole(...OFFICER_ROLES),
    validateUuidParam('id'),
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
    validateUuidParam('id'),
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
    validateUuidParam('id'),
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

  router.use((_req, _res, next) => {
    next(new ApiError(404, 'NOT_FOUND', 'Placement endpoint not found.'));
  });

  return router;
}
