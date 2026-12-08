import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import type { RequestContext } from '../core/auth.js';
import {
  canTransitionApplicationStatus,
  evaluateStudentEligibility,
  type StudentAcademicRecord,
} from '../modules/placements/eligibility.js';
import { applyToDrive, exportAnalyticsCsv } from '../modules/placements/placements.service.js';

const mockGetUser = vi.fn();
const mockFrom = vi.fn();
const mockRpc = vi.fn();

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(
    (_url: string, _key: string, options?: { global?: { headers?: Record<string, string> } }) => {
      if (options?.global?.headers?.Authorization) {
        return {
          from: mockFrom,
          rpc: mockRpc,
        };
      }
      return {
        auth: {
          getUser: mockGetUser,
        },
      };
    }
  ),
}));

function makeJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.sig`;
}

const TEST_ENV = {
  PORT: 3001,
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_ANON_KEY: 'test-anon-key',
  SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
  WEB_URL: 'http://localhost:5173',
};

function setupAuthRole(userId: string, tenantId: string, role: string) {
  mockGetUser.mockResolvedValue({
    data: { user: { id: userId, app_metadata: {} } },
    error: null,
  });
  mockRpc.mockResolvedValue({ data: null, error: null });
  mockFrom.mockImplementation((table: string) => {
    if (table === 'memberships') {
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              is: () => ({
                maybeSingle: async () => ({
                  data: { status: 'active', role },
                  error: null,
                }),
              }),
            }),
          }),
        }),
      };
    }
    if (table === 'placement_companies') {
      const result = { data: [], error: null, count: 0 };
      const isResult = Object.assign(Promise.resolve(result), {
        order: () => ({
          range: async () => result,
        }),
      });
      return {
        insert: (row: Record<string, unknown>) => ({
          select: () => ({
            single: async () => ({
              data: {
                id: 'co-1',
                ...row,
                created_at: '2026-12-07T00:00:00Z',
                updated_at: '2026-12-07T00:00:00Z',
              },
              error: null,
            }),
          }),
        }),
        select: () => ({
          eq: () => ({
            is: () => isResult,
          }),
        }),
      };
    }
    if (
      table === 'placement_drives' ||
      table === 'placement_applications' ||
      table === 'placement_announcements'
    ) {
      const emptyRows = { data: [], error: null };
      const ordered = Object.assign(Promise.resolve(emptyRows), {
        limit: async () => emptyRows,
      });
      return {
        select: () => ({
          eq: () => ({
            is: () => ({
              order: () => ordered,
            }),
            order: () => ordered,
          }),
        }),
      };
    }
    if (table === 'people') {
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              order: async () => ({ data: [], error: null }),
            }),
          }),
        }),
      };
    }
    if (table === 'student_academic_profiles') {
      return {
        select: () => ({
          eq: async () => ({ data: null, error: { code: '42P01', message: 'does not exist' } }),
        }),
      };
    }
    return {
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: null, error: null }),
        }),
      }),
    };
  });
  return makeJwt({ sub: userId, tenant_id: tenantId, user_role: role });
}

describe('Placements eligibility & transitions', () => {
  const sampleStudent: StudentAcademicRecord = {
    studentId: 'stu-1',
    fullName: 'Demo Student',
    regNo: '22CSE101',
    department: 'CSE',
    program: 'B.E.',
    batch: '2022-2026',
    graduationYear: 2026,
    cgpa: 7.4,
    activeBacklogs: 1,
    academicDataSource: 'synthetic_adapter',
  };

  it('evaluates eligibility with understandable reasons for every failing rule', () => {
    const res = evaluateStudentEligibility(sampleStudent, {
      allowedDepartments: ['IT', 'ECE'],
      allowedPrograms: ['B.Tech'],
      allowedBatches: ['2023-2027'],
      graduationYears: [2027],
      minCgpa: 8.0,
      maxBacklogs: 0,
      additionalNotes: null,
    });

    expect(res.eligible).toBe(false);
    expect(res.reasons).toHaveLength(6);
    expect(res.reasons[0]).toContain('Department CSE');
    expect(res.reasons[4]).toContain('CGPA 7.40');
    expect(res.reasons[5]).toContain('Active backlogs (1)');
  });

  it('marks student eligible when all rules match', () => {
    const res = evaluateStudentEligibility(sampleStudent, {
      allowedDepartments: ['CSE', 'IT'],
      allowedPrograms: ['B.E.'],
      allowedBatches: ['2022-2026'],
      graduationYears: [2026],
      minCgpa: 7.0,
      maxBacklogs: 1,
      additionalNotes: null,
    });

    expect(res.eligible).toBe(true);
    expect(res.reasons).toEqual([]);
  });

  it('enforces valid status transitions per role', () => {
    expect(canTransitionApplicationStatus('applied', 'shortlisted', 'placement_officer')).toBe(true);
    expect(canTransitionApplicationStatus('selected', 'rejected', 'placement_officer')).toBe(false);
    expect(canTransitionApplicationStatus('withdrawn', 'applied', 'placement_officer')).toBe(false);
    expect(canTransitionApplicationStatus('applied', 'withdrawn', 'student')).toBe(true);
    expect(canTransitionApplicationStatus('applied', 'selected', 'student')).toBe(false);
    expect(canTransitionApplicationStatus('selected', 'withdrawn', 'student')).toBe(false);
  });
});

describe('Placements API routes & RBAC', () => {
  const app = createApp(TEST_ENV);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/placements/dashboard');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('blocks student from officer endpoints (company create, dashboard, analytics) with 403', async () => {
    const token = setupAuthRole('stu-1', 'tenant-a', 'student');

    const compRes = await request(app)
      .post('/api/placements/companies')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Meridian', industry: 'Software', location: 'Chennai' });
    expect(compRes.status).toBe(403);

    const dashRes = await request(app)
      .get('/api/placements/dashboard')
      .set('Authorization', `Bearer ${token}`);
    expect(dashRes.status).toBe(403);

    const analyticsRes = await request(app)
      .get('/api/placements/analytics')
      .set('Authorization', `Bearer ${token}`);
    expect(analyticsRes.status).toBe(403);
  });

  it('blocks faculty from reading individual student applications with 403', async () => {
    const token = setupAuthRole('fac-1', 'tenant-a', 'faculty');

    const res = await request(app)
      .get('/api/placements/applications')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('allows institution_admin to read dashboard but blocks mutating companies with 403', async () => {
    const token = setupAuthRole('adm-1', 'tenant-a', 'institution_admin');

    const dashRes = await request(app)
      .get('/api/placements/dashboard')
      .set('Authorization', `Bearer ${token}`);
    expect(dashRes.status).toBe(200);

    const mutRes = await request(app)
      .post('/api/placements/companies')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Admin Corp', industry: 'Tech', location: 'Chennai' });
    expect(mutRes.status).toBe(403);
  });

  it('allows placement_officer to create company and validates drive dates', async () => {
    const token = setupAuthRole('off-1', 'tenant-a', 'placement_officer');

    const compRes = await request(app)
      .post('/api/placements/companies')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Meridian Systems', industry: 'Software', location: 'Chennai' });
    expect(compRes.status).toBe(201);
    expect(compRes.body.data.name).toBe('Meridian Systems');

    const badDriveRes = await request(app)
      .post('/api/placements/drives')
      .set('Authorization', `Bearer ${token}`)
      .send({
        companyId: '11111111-1111-4111-8111-111111111111',
        title: 'Software Engineer',
        jobDescription: 'Full stack software role with backend services.',
        jobType: 'full_time',
        workLocation: 'Chennai',
        packageCtc: '8.5 LPA',
        positionsAvailable: 5,
        applicationOpenAt: '2026-12-20T10:00:00Z',
        applicationCloseAt: '2026-12-10T10:00:00Z',
      });
    expect(badDriveRes.status).toBe(400);
    expect(badDriveRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('blocks duplicate applications with 409 ALREADY_APPLIED and protects CSV from formula injection', async () => {
    const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const past = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

    const userClient = {
      from: (table: string) => {
        if (table === 'placement_drives') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  is: () => ({
                    maybeSingle: async () => ({
                      data: {
                        id: 'drive-1',
                        company_id: 'co-1',
                        title: 'SWE',
                        job_description: 'Software engineer role',
                        job_type: 'full_time',
                        work_location: 'Chennai',
                        package_ctc: '8 LPA',
                        positions_available: 5,
                        application_open_at: past,
                        application_close_at: future,
                        status: 'published',
                        created_at: past,
                        updated_at: past,
                        placement_companies: { name: '=CMD()', industry: 'IT' },
                        placement_eligibility_rules: [],
                      },
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'placement_applications') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  eq: () => ({
                    maybeSingle: async () => ({
                      data: { id: 'existing-app', status: 'applied' },
                      error: null,
                    }),
                  }),
                }),
                order: async () => ({
                  data: [
                    {
                      id: 'app-1',
                      drive_id: 'drive-1',
                      student_id: 'stu-1',
                      status: 'applied',
                      applied_at: past,
                      status_updated_at: past,
                      placement_drives: {
                        id: 'drive-1',
                        title: 'SWE',
                        company_id: 'co-1',
                        job_type: 'full_time',
                        package_ctc: '8 LPA',
                        placement_companies: { name: '=HYPERLINK("bad")' },
                      },
                    },
                  ],
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === 'people') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  order: async () => ({
                    data: [{ id: 'stu-1', full_name: '+DangerousName', role: 'student' }],
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'student_academic_profiles') {
          return {
            select: () => ({
              eq: async () => ({ data: null, error: { code: '42P01', message: 'does not exist' } }),
            }),
          };
        }
        throw new Error(`Unexpected table: ${table}`);
      },
      rpc: async () => ({ data: null, error: null }),
    };

    const studentCtx: RequestContext = {
      userId: 'stu-1',
      tenantId: 'tenant-a',
      role: 'student',
      userClient: userClient as unknown as RequestContext['userClient'],
    };

    await expect(applyToDrive(studentCtx, 'drive-1', {})).rejects.toMatchObject({
      status: 409,
      code: 'ALREADY_APPLIED',
    });

    const officerCtx: RequestContext = {
      ...studentCtx,
      userId: 'off-1',
      role: 'placement_officer',
    };

    const { csv } = await exportAnalyticsCsv(officerCtx, { type: 'applications' });
    expect(csv).toContain("'+DangerousName");
    expect(csv).toContain("'=HYPERLINK");
  });
});
