import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { mapDbError } from '../modules/faculty-workflow/dbErrors.js';
import { loadStatusFor } from '../modules/faculty-workflow/courseAssignments.service.js';
import { createLeaveRequestSchema } from '../modules/faculty-workflow/facultyWorkflow.schemas.js';
import {
  toLeaveDto,
  type LeaveRequestRow,
} from '../modules/faculty-workflow/leaveRequests.service.js';
import { ApiError } from '../core/errors.js';

const mockGetUser = vi.fn();
const mockFrom = vi.fn();
const mockRpc = vi.fn();

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(
    (_url: string, _key: string, options?: { global?: { headers?: Record<string, string> } }) => {
      if (options?.global?.headers?.Authorization) {
        return { from: mockFrom, rpc: mockRpc };
      }
      return { auth: { getUser: mockGetUser } };
    }
  ),
}));

/** A chainable, awaitable stand-in for the Supabase query builder. */
function chain(result: unknown, calls: string[] = []) {
  const builder: unknown = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === 'then') {
          return (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
            Promise.resolve(result).then(res, rej);
        }
        return (...args: unknown[]) => {
          calls.push(`${String(prop)}(${args.map((a) => JSON.stringify(a)).join(',')})`);
          return builder;
        };
      },
    }
  );
  return builder;
}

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

const USER_ID = '00000000-0000-4000-8000-000000000001';
const OTHER_ID = '00000000-0000-4000-8000-000000000002';
const LEAVE_ID = '00000000-0000-4000-8000-0000000000aa';

type Tables = Record<string, unknown>;

function loginAs(role: string, tables: Tables = {}, calls: string[] = []): string {
  mockGetUser.mockResolvedValue({ data: { user: { id: USER_ID, app_metadata: {} } }, error: null });
  mockFrom.mockImplementation((table: string) => {
    if (table === 'memberships') {
      return chain({ data: { status: 'active', role }, error: null });
    }
    if (table in tables) return chain(tables[table], calls);
    throw new Error(`Unexpected table ${table}`);
  });
  return makeJwt({ sub: USER_ID, tenant_id: 'tenant-1', user_role: role });
}

function isoPlus(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function leaveRow(over: Partial<LeaveRequestRow> = {}): LeaveRequestRow {
  return {
    id: LEAVE_ID,
    tenant_id: 'tenant-1',
    faculty_id: USER_ID,
    leave_type: 'casual',
    start_date: isoPlus(3),
    end_date: isoPlus(4),
    reason: 'Family function',
    status: 'pending',
    reviewer_id: null,
    reviewer_note: null,
    reviewed_at: null,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    ...over,
  };
}

describe('Faculty workflow API: role guards', () => {
  const app = createApp(TEST_ENV);
  beforeEach(() => vi.clearAllMocks());

  const studentBlocked: Array<[string, string]> = [
    ['get', '/api/leave-requests'],
    ['get', '/api/leave-requests/summary'],
    ['post', '/api/leave-requests'],
    ['post', `/api/leave-requests/${LEAVE_ID}/approve`],
    ['get', '/api/course-assignments'],
    ['post', '/api/course-assignments'],
  ];

  it.each(studentBlocked)('student gets 403 on %s %s', async (method, path) => {
    const token = loginAs('student');
    const agent = request(app) as unknown as Record<string, (p: string) => request.Test>;
    const res = await agent[method](path).set('Authorization', `Bearer ${token}`).send({});
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('placement officer cannot read course assignments', async () => {
    const token = loginAs('placement_officer');
    const res = await request(app)
      .get('/api/course-assignments')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('faculty cannot open the review queue', async () => {
    const token = loginAs('faculty');
    const res = await request(app)
      .get('/api/leave-requests?scope=review')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('faculty cannot approve leave', async () => {
    const token = loginAs('faculty');
    const res = await request(app)
      .post(`/api/leave-requests/${LEAVE_ID}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(res.status).toBe(403);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('faculty cannot create course assignments', async () => {
    const token = loginAs('faculty');
    const res = await request(app)
      .post('/api/course-assignments')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(res.status).toBe(403);
  });

  it('institution admin cannot apply for faculty leave', async () => {
    const token = loginAs('institution_admin');
    const res = await request(app)
      .post('/api/leave-requests')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(res.status).toBe(403);
  });
});

describe('Faculty workflow API: leave requests', () => {
  const app = createApp(TEST_ENV);
  beforeEach(() => vi.clearAllMocks());

  it('lists my leave with names from public.people and pagination meta', async () => {
    const calls: string[] = [];
    const token = loginAs(
      'faculty',
      {
        faculty_leave_requests: { data: [leaveRow()], error: null, count: 1 },
        people: { data: [{ id: USER_ID, full_name: 'Demo Faculty' }], error: null },
      },
      calls
    );

    const res = await request(app)
      .get('/api/leave-requests')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.meta).toEqual({ page: 1, pageSize: 20, total: 1 });
    expect(res.body.data[0]).toMatchObject({
      facultyName: 'Demo Faculty',
      days: 2,
      status: 'pending',
      canCancel: true,
    });
    expect(calls).toContain(`eq("faculty_id","${USER_ID}")`);
  });

  it('rejects an end date before the start date with 400', async () => {
    const token = loginAs('faculty');
    const res = await request(app)
      .post('/api/leave-requests')
      .set('Authorization', `Bearer ${token}`)
      .send({ leaveType: 'casual', startDate: isoPlus(5), endDate: isoPlus(4), reason: 'Trip' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('maps an overlapping request to 409 LEAVE_OVERLAP', async () => {
    const token = loginAs('faculty', {
      faculty_leave_requests: {
        data: null,
        error: { code: '23P01', message: 'conflicting key value violates exclusion constraint' },
      },
    });
    const res = await request(app)
      .post('/api/leave-requests')
      .set('Authorization', `Bearer ${token}`)
      .send({ leaveType: 'casual', startDate: isoPlus(3), endDate: isoPlus(3), reason: 'Trip' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('LEAVE_OVERLAP');
  });

  it('HOD approves through the review function', async () => {
    const token = loginAs('hod', {
      people: {
        data: [
          { id: OTHER_ID, full_name: 'Demo Faculty' },
          { id: USER_ID, full_name: 'Demo HOD' },
        ],
        error: null,
      },
    });
    mockRpc.mockResolvedValue({
      data: [leaveRow({ faculty_id: OTHER_ID, status: 'approved', reviewer_id: USER_ID })],
      error: null,
    });

    const res = await request(app)
      .post(`/api/leave-requests/${LEAVE_ID}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ note: 'Approved' });

    expect(res.status).toBe(200);
    expect(mockRpc).toHaveBeenCalledWith('review_faculty_leave', {
      p_request_id: LEAVE_ID,
      p_decision: 'approved',
      p_note: 'Approved',
    });
    expect(res.body.data).toMatchObject({
      status: 'approved',
      facultyName: 'Demo Faculty',
      reviewerName: 'Demo HOD',
      canCancel: false,
    });
  });

  it('rejecting requires a note', async () => {
    const token = loginAs('hod');
    const res = await request(app)
      .post(`/api/leave-requests/${LEAVE_ID}/reject`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(res.status).toBe(400);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('maps SELF_REVIEW_NOT_ALLOWED from the database to 422', async () => {
    const token = loginAs('hod');
    mockRpc.mockResolvedValue({
      data: null,
      error: { code: 'P0001', message: 'SELF_REVIEW_NOT_ALLOWED' },
    });
    const res = await request(app)
      .post(`/api/leave-requests/${LEAVE_ID}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('SELF_REVIEW_NOT_ALLOWED');
  });

  it('returns 404 for a malformed id without touching the database', async () => {
    const token = loginAs('faculty');
    const res = await request(app)
      .post('/api/leave-requests/not-a-uuid/cancel')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
    expect(mockRpc).not.toHaveBeenCalled();
  });
});

describe('Faculty workflow API: course assignments', () => {
  const app = createApp(TEST_ENV);
  beforeEach(() => vi.clearAllMocks());

  it('validates and upper-cases the course code before saving', async () => {
    const calls: string[] = [];
    const token = loginAs(
      'hod',
      {
        course_assignments: {
          data: {
            id: 'a1',
            tenant_id: 'tenant-1',
            faculty_id: OTHER_ID,
            course_code: 'CS301',
            course_title: 'Data Structures',
            section: 'A',
            academic_term: '2026-27 Odd',
            semester: 5,
            weekly_hours: 4,
            notes: null,
            created_at: '2026-12-01T00:00:00Z',
            updated_at: '2026-12-01T00:00:00Z',
          },
          error: null,
        },
        people: { data: [{ id: OTHER_ID, full_name: 'Demo Faculty' }], error: null },
      },
      calls
    );

    const res = await request(app)
      .post('/api/course-assignments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        facultyId: OTHER_ID,
        courseCode: 'cs301',
        courseTitle: 'Data Structures',
        section: 'a',
        academicTerm: '2026-27 Odd',
        semester: 5,
        weeklyHours: 4,
      });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ courseCode: 'CS301', facultyName: 'Demo Faculty' });
    const insert = calls.find((c) => c.startsWith('insert('));
    expect(insert).toContain('"course_code":"CS301"');
    expect(insert).toContain('"section":"A"');
    expect(insert).toContain('"tenant_id":"tenant-1"');
  });

  it('maps a duplicate section to 409 ASSIGNMENT_CONFLICT', async () => {
    const token = loginAs('hod', {
      course_assignments: { data: null, error: { code: '23505', message: 'duplicate key' } },
    });
    const res = await request(app)
      .post('/api/course-assignments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        facultyId: OTHER_ID,
        courseCode: 'CS301',
        courseTitle: 'Data Structures',
        academicTerm: '2026-27 Odd',
        weeklyHours: 4,
      });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ASSIGNMENT_CONFLICT');
  });

  it('returns 404 when updating an assignment RLS hides', async () => {
    const token = loginAs('hod', { course_assignments: { data: null, error: null } });
    const res = await request(app)
      .patch(`/api/course-assignments/${LEAVE_ID}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ weeklyHours: 5 });
    expect(res.status).toBe(404);
  });

  it('builds the teaching staff roster with load and leave status', async () => {
    const token = loginAs('hod', {
      people: {
        data: [
          { id: OTHER_ID, full_name: 'Demo Faculty', role: 'faculty' },
          { id: USER_ID, full_name: 'Demo HOD', role: 'hod' },
        ],
        error: null,
      },
      course_assignments: {
        data: [
          { faculty_id: OTHER_ID, weekly_hours: 10 },
          { faculty_id: OTHER_ID, weekly_hours: 6 },
        ],
        error: null,
      },
      faculty_leave_requests: { data: [{ faculty_id: USER_ID }], error: null },
    });

    const res = await request(app)
      .get('/api/course-assignments/teaching-staff')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      expect.objectContaining({
        id: OTHER_ID,
        courseCount: 2,
        weeklyHours: 16,
        loadStatus: 'full',
        onLeaveToday: false,
      }),
      expect.objectContaining({
        id: USER_ID,
        courseCount: 0,
        weeklyHours: 0,
        loadStatus: 'none',
        onLeaveToday: true,
      }),
    ]);
  });
});

describe('Faculty workflow helpers', () => {
  it('only the owner can cancel, and approved leave only before it starts', () => {
    const names = new Map<string, string>();
    const me = { userId: USER_ID };
    const today = '2026-12-04';
    expect(toLeaveDto(leaveRow({ status: 'pending' }), names, me, today).canCancel).toBe(true);
    expect(
      toLeaveDto(leaveRow({ status: 'approved', start_date: '2026-12-10' }), names, me, today)
        .canCancel
    ).toBe(true);
    expect(
      toLeaveDto(leaveRow({ status: 'approved', start_date: '2026-12-04' }), names, me, today)
        .canCancel
    ).toBe(false);
    expect(toLeaveDto(leaveRow({ status: 'rejected' }), names, me, today).canCancel).toBe(false);
    expect(toLeaveDto(leaveRow({ faculty_id: OTHER_ID }), names, me, today).canCancel).toBe(false);
  });

  it('limits backdating and span', () => {
    const now = new Date('2026-12-04T10:00:00Z');
    const schema = createLeaveRequestSchema(now);
    const base = { leaveType: 'medical', reason: 'Fever' };
    expect(
      schema.safeParse({ ...base, startDate: '2026-11-20', endDate: '2026-11-21' }).success
    ).toBe(true);
    expect(
      schema.safeParse({ ...base, startDate: '2026-10-01', endDate: '2026-10-02' }).success
    ).toBe(false);
    expect(
      schema.safeParse({ ...base, startDate: '2026-12-10', endDate: '2027-03-01' }).success
    ).toBe(false);
    expect(
      schema.safeParse({ ...base, startDate: '2026-02-30', endDate: '2026-03-01' }).success
    ).toBe(false);
  });

  it('maps unknown errors through unchanged', () => {
    const err = { code: '42P01', message: 'relation missing' };
    expect(mapDbError(err)).toBe(err);
    expect(mapDbError({ code: 'P0001', message: 'LEAVE_NOT_PENDING' })).toBeInstanceOf(ApiError);
  });

  it('computes load status', () => {
    expect(loadStatusFor(0)).toBe('none');
    expect(loadStatusFor(12)).toBe('balanced');
    expect(loadStatusFor(16)).toBe('full');
  });
});
