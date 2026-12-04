import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { ApiError } from '../core/errors.js';
import { mapDbError } from '../modules/student-activities/dbErrors.js';
import {
  createActivityLogSchema,
  createAssignedActivitySchema,
} from '../modules/student-activities/studentActivities.schemas.js';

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
const STUDENT_ID = '00000000-0000-4000-8000-000000000002';
const CLUB_ID = '00000000-0000-4000-8000-0000000000aa';
const ENTRY_ID = '00000000-0000-4000-8000-0000000000bb';
const ASSIGNEE_ID = '00000000-0000-4000-8000-0000000000cc';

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

describe('Student activities API: role guards (403 matrix)', () => {
  const app = createApp(TEST_ENV);
  beforeEach(() => vi.clearAllMocks());

  const studentBlocked: Array<[string, string]> = [
    ['post', '/api/clubs'],
    ['patch', `/api/clubs/${CLUB_ID}`],
    ['get', `/api/clubs/${CLUB_ID}/members`],
    ['post', `/api/clubs/${CLUB_ID}/activities`],
    ['post', `/api/club-memberships/${ENTRY_ID}/approve`],
    ['get', '/api/activity-log?scope=all'],
    ['get', '/api/activity-log?scope=review'],
    ['get', '/api/activity-log?scope=verified'],
    ['get', '/api/activity-log/stats'],
    ['post', `/api/activity-log/${ENTRY_ID}/verify`],
    ['get', '/api/assigned-activities?scope=all'],
    ['get', '/api/assigned-activities/students'],
    ['post', '/api/assigned-activities'],
    ['post', `/api/assigned-activities/assignees/${ASSIGNEE_ID}/review`],
  ];

  it.each(studentBlocked)('student gets 403 on %s %s', async (method, path) => {
    const token = loginAs('student');
    const agent = request(app) as unknown as Record<string, (p: string) => request.Test>;
    const res = await agent[method](path).set('Authorization', `Bearer ${token}`).send({});
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  const placementBlocked: Array<[string, string]> = [
    ['post', '/api/clubs'],
    ['post', `/api/clubs/${CLUB_ID}/join`],
    ['get', '/api/activity-log?scope=mine'],
    ['get', '/api/activity-log?scope=all'],
    ['get', '/api/activity-log/stats'],
    ['post', '/api/activity-log'],
    ['get', '/api/assigned-activities?scope=mine'],
    ['get', '/api/assigned-activities?scope=all'],
    ['post', '/api/assigned-activities'],
  ];

  it.each(placementBlocked)('placement officer gets 403 on %s %s', async (method, path) => {
    const token = loginAs('placement_officer');
    const agent = request(app) as unknown as Record<string, (p: string) => request.Test>;
    const res = await agent[method](path).set('Authorization', `Bearer ${token}`).send({});
    expect(res.status).toBe(403);
  });

  it('faculty cannot create clubs, join clubs, or read verified placement scope', async () => {
    const token = loginAs('faculty');
    const r1 = await request(app)
      .post('/api/clubs')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    const r2 = await request(app)
      .post(`/api/clubs/${CLUB_ID}/join`)
      .set('Authorization', `Bearer ${token}`);
    const r3 = await request(app)
      .get('/api/activity-log?scope=verified')
      .set('Authorization', `Bearer ${token}`);
    const r4 = await request(app)
      .get('/api/assigned-activities?scope=mine')
      .set('Authorization', `Bearer ${token}`);
    expect([r1.status, r2.status, r3.status, r4.status]).toEqual([403, 403, 403, 403]);
  });

  it('HOD cannot create clubs or submit student log entries', async () => {
    const token = loginAs('hod');
    const r1 = await request(app)
      .post('/api/clubs')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    const r2 = await request(app)
      .post('/api/activity-log')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(r1.status).toBe(403);
    expect(r2.status).toBe(403);
  });

  it('institution admin cannot join clubs or apply for student log', async () => {
    const token = loginAs('institution_admin');
    const r1 = await request(app)
      .post(`/api/clubs/${CLUB_ID}/join`)
      .set('Authorization', `Bearer ${token}`);
    const r2 = await request(app)
      .get('/api/activity-log?scope=mine')
      .set('Authorization', `Bearer ${token}`);
    expect(r1.status).toBe(403);
    expect(r2.status).toBe(403);
  });
});

describe('Student activities API: clubs, log, and assigned activities', () => {
  const app = createApp(TEST_ENV);
  beforeEach(() => vi.clearAllMocks());

  it('calls join_club RPC and returns membership with student name from people', async () => {
    const token = loginAs('student', {
      people: { data: [{ id: USER_ID, full_name: 'Demo Student' }], error: null },
    });
    mockRpc.mockResolvedValue({
      data: [
        {
          id: 'm1',
          tenant_id: 'tenant-1',
          club_id: CLUB_ID,
          student_id: USER_ID,
          member_role: 'member',
          status: 'pending',
          requested_at: '2026-12-01T00:00:00Z',
          decided_at: null,
          decided_by: null,
          decision_note: null,
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
        },
      ],
      error: null,
    });

    const res = await request(app)
      .post(`/api/clubs/${CLUB_ID}/join`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(mockRpc).toHaveBeenCalledWith('join_club', { p_club_id: CLUB_ID });
    expect(res.body.data).toMatchObject({
      clubId: CLUB_ID,
      studentName: 'Demo Student',
      status: 'pending',
    });
  });

  it('sets tenant_id from token when admin creates a club and reads coordinator from people', async () => {
    const calls: string[] = [];
    const token = loginAs(
      'institution_admin',
      {
        clubs: {
          data: {
            id: CLUB_ID,
            tenant_id: 'tenant-1',
            name: 'Coding Club',
            category: 'technical',
            description: 'Algorithms',
            coordinator_id: STUDENT_ID,
            join_policy: 'approval',
            max_members: 100,
            status: 'active',
            created_at: '2026-12-01T00:00:00Z',
            updated_at: '2026-12-01T00:00:00Z',
          },
          error: null,
        },
        people: { data: [{ id: STUDENT_ID, full_name: 'Demo Faculty' }], error: null },
      },
      calls
    );
    mockRpc.mockResolvedValue({ data: [], error: null });

    const res = await request(app).post('/api/clubs').set('Authorization', `Bearer ${token}`).send({
      tenantId: 'evil-tenant',
      name: 'Coding Club',
      category: 'technical',
      description: 'Algorithms',
      coordinatorId: STUDENT_ID,
      joinPolicy: 'approval',
      maxMembers: 100,
    });

    expect(res.status).toBe(201);
    expect(res.body.data.coordinatorName).toBe('Demo Faculty');
    const insertCall = calls.find((c) => c.startsWith('insert('));
    expect(insertCall).toContain('"tenant_id":"tenant-1"');
    expect(insertCall).not.toContain('evil-tenant');
  });

  it('sets tenant_id from token when student creates an activity log entry', async () => {
    const calls: string[] = [];
    const token = loginAs(
      'student',
      {
        student_activity_log: {
          data: {
            id: ENTRY_ID,
            tenant_id: 'tenant-1',
            student_id: USER_ID,
            club_id: null,
            title: 'Hackathon',
            category: 'competition',
            activity_date: '2026-11-20',
            role_or_position: null,
            achievement: '2nd place',
            hours: 5,
            description: null,
            status: 'pending',
            verified_by: null,
            verified_at: null,
            verifier_note: null,
            source: 'self',
            assignee_id: null,
            created_at: '2026-12-01T00:00:00Z',
            updated_at: '2026-12-01T00:00:00Z',
          },
          error: null,
        },
        people: { data: [{ id: USER_ID, full_name: 'Demo Student' }], error: null },
      },
      calls
    );

    const res = await request(app)
      .post('/api/activity-log')
      .set('Authorization', `Bearer ${token}`)
      .send({
        tenantId: 'other-tenant',
        title: 'Hackathon',
        category: 'competition',
        activityDate: '2026-11-20',
        achievement: '2nd place',
        hours: 5,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.studentName).toBe('Demo Student');
    const insertCall = calls.find((c) => c.startsWith('insert('));
    expect(insertCall).toContain('"tenant_id":"tenant-1"');
    expect(insertCall).toContain(`"student_id":"${USER_ID}"`);
  });

  it('rejects invalid input and missing rejection notes with 400', async () => {
    const token = loginAs('hod');
    const r1 = await request(app)
      .post(`/api/activity-log/${ENTRY_ID}/reject`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    const r2 = await request(app)
      .post(`/api/club-memberships/${ENTRY_ID}/reject`)
      .set('Authorization', `Bearer ${token}`)
      .send({ note: 'no' });
    expect(r1.status).toBe(400);
    expect(r2.status).toBe(400);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('returns 404 for malformed UUIDs without hitting the database', async () => {
    const token = loginAs('faculty');
    const r1 = await request(app)
      .get('/api/clubs/not-a-uuid')
      .set('Authorization', `Bearer ${token}`);
    const r2 = await request(app)
      .get('/api/assigned-activities/bad-id')
      .set('Authorization', `Bearer ${token}`);
    expect(r1.status).toBe(404);
    expect(r2.status).toBe(404);
    expect(mockFrom).toHaveBeenCalledTimes(2); // auth middleware membership checks only
    expect(mockFrom).toHaveBeenCalledWith('memberships');
  });

  it('creates assigned activities with exact RPC arguments for students, club, and all targets', async () => {
    const token = loginAs('faculty');
    mockRpc.mockResolvedValue({
      data: [{ activity_id: ENTRY_ID, assigned_count: 2 }],
      error: null,
    });

    const rStudents = await request(app)
      .post('/api/assigned-activities')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Coding Sprint',
        activityType: 'competition',
        activityDate: '2026-12-10',
        dueDate: '2026-12-12',
        maxHours: 4,
        clubId: CLUB_ID,
        target: { type: 'students', studentIds: [STUDENT_ID] },
      });

    expect(rStudents.status).toBe(201);
    expect(mockRpc).toHaveBeenCalledWith('create_assigned_activity', {
      p_title: 'Coding Sprint',
      p_activity_type: 'competition',
      p_description: null,
      p_activity_date: '2026-12-10',
      p_due_date: '2026-12-12',
      p_max_hours: 4,
      p_club_id: CLUB_ID,
      p_target: 'students',
      p_student_ids: [STUDENT_ID],
    });

    await request(app)
      .post('/api/assigned-activities')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Club Meet',
        activityType: 'workshop',
        activityDate: '2026-12-10',
        target: { type: 'club', clubId: CLUB_ID },
      });

    expect(mockRpc).toHaveBeenLastCalledWith('create_assigned_activity', {
      p_title: 'Club Meet',
      p_activity_type: 'workshop',
      p_description: null,
      p_activity_date: '2026-12-10',
      p_due_date: null,
      p_max_hours: null,
      p_club_id: CLUB_ID,
      p_target: 'club',
      p_student_ids: [],
    });

    await request(app)
      .post('/api/assigned-activities')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Campus Drive',
        activityType: 'volunteering',
        activityDate: '2026-12-10',
        target: { type: 'all' },
      });

    expect(mockRpc).toHaveBeenLastCalledWith('create_assigned_activity', {
      p_title: 'Campus Drive',
      p_activity_type: 'volunteering',
      p_description: null,
      p_activity_date: '2026-12-10',
      p_due_date: null,
      p_max_hours: null,
      p_club_id: null,
      p_target: 'all',
      p_student_ids: [],
    });
  });

  it('maps CLUB_NOT_COORDINATED, DEADLINE_PASSED, and ALREADY_REVIEWED accurately', async () => {
    const facToken = loginAs('faculty');
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: 'P0001', message: 'CLUB_NOT_COORDINATED' },
    });
    const rCoord = await request(app)
      .post('/api/assigned-activities')
      .set('Authorization', `Bearer ${facToken}`)
      .send({
        title: 'Club Meet',
        activityType: 'workshop',
        activityDate: '2026-12-10',
        target: { type: 'club', clubId: CLUB_ID },
      });
    expect(rCoord.status).toBe(403);
    expect(rCoord.body.error.code).toBe('CLUB_NOT_COORDINATED');

    const stuToken = loginAs('student');
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: 'P0001', message: 'DEADLINE_PASSED' },
    });
    const rDeadline = await request(app)
      .post(`/api/assigned-activities/assignees/${ASSIGNEE_ID}/submit`)
      .set('Authorization', `Bearer ${stuToken}`)
      .send({ note: 'Done' });
    expect(rDeadline.status).toBe(422);
    expect(rDeadline.body.error.code).toBe('DEADLINE_PASSED');

    const facToken2 = loginAs('faculty');
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: 'P0001', message: 'ALREADY_REVIEWED' },
    });
    const rRev = await request(app)
      .post(`/api/assigned-activities/assignees/${ASSIGNEE_ID}/review`)
      .set('Authorization', `Bearer ${facToken2}`)
      .send({ outcome: 'completed' });
    expect(rRev.status).toBe(409);
    expect(rRev.body.error.code).toBe('ALREADY_REVIEWED');
  });
});

describe('Student activities helpers & error mapping', () => {
  it('maps every Postgres error code to the expected HTTP status and code', () => {
    const expected: Array<[string, number]> = [
      ['NOT_AUTHORIZED', 403],
      ['CLUB_NOT_COORDINATED', 403],
      ['CLUB_NOT_FOUND', 404],
      ['MEMBERSHIP_NOT_FOUND', 404],
      ['ACTIVITY_NOT_FOUND', 404],
      ['ASSIGNMENT_NOT_FOUND', 404],
      ['ALREADY_MEMBER', 409],
      ['MEMBERSHIP_NOT_PENDING', 409],
      ['ENTRY_NOT_PENDING', 409],
      ['ALREADY_REVIEWED', 409],
      ['ALREADY_SUBMITTED', 409],
      ['CLUB_FULL', 422],
      ['NOT_A_CLUB_MEMBER', 422],
      ['COORDINATOR_NOT_FOUND', 422],
      ['SELF_REVIEW_NOT_ALLOWED', 422],
      ['STUDENT_NOT_FOUND', 422],
      ['NO_STUDENTS', 422],
      ['ACTIVITY_CLOSED', 422],
      ['DEADLINE_PASSED', 422],
      ['INVALID_DECISION', 400],
      ['INVALID_OUTCOME', 400],
    ];
    for (const [msg, status] of expected) {
      const mapped = mapDbError({ code: 'P0001', message: msg });
      expect(mapped).toBeInstanceOf(ApiError);
      expect((mapped as ApiError).status).toBe(status);
      expect((mapped as ApiError).code).toBe(msg);
    }
    expect((mapDbError({ code: '23505', message: 'dup' }) as ApiError).status).toBe(409);
    expect((mapDbError({ code: '23514', message: 'chk' }) as ApiError).status).toBe(400);
    const passthrough = { code: '42P01', message: 'missing' };
    expect(mapDbError(passthrough)).toBe(passthrough);
  });

  it('validates dates and due dates in schemas', () => {
    const logSchema = createActivityLogSchema(new Date('2026-12-04T10:00:00Z'));
    expect(
      logSchema.safeParse({
        title: 'Event',
        category: 'club',
        activityDate: '2026-02-30',
      }).success
    ).toBe(false);
    expect(
      logSchema.safeParse({
        title: 'Event',
        category: 'club',
        activityDate: '2026-12-05',
      }).success
    ).toBe(false);
    expect(
      logSchema.safeParse({
        title: 'Event',
        category: 'club',
        activityDate: '2026-12-04',
      }).success
    ).toBe(true);

    expect(
      createAssignedActivitySchema.safeParse({
        title: 'Workshop',
        activityType: 'workshop',
        activityDate: '2026-12-10',
        dueDate: '2026-12-09',
        target: { type: 'all' },
      }).success
    ).toBe(false);
  });
});
