import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';

const mockGetUser = vi.fn();
const mockFrom = vi.fn();

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn((_url: string, _key: string, options?: { global?: { headers?: Record<string, string> } }) => {
    if (options?.global?.headers?.Authorization) {
      return {
        from: mockFrom,
      };
    }
    return {
      auth: {
        getUser: mockGetUser,
      },
    };
  }),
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

describe('API Auth & Role Guard', () => {
  const app = createApp(TEST_ENV);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('GET /api/health returns 200 without auth', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: { status: 'ok' } });
  });

  it('returns 401 when Authorization header is missing', async () => {
    const res = await request(app).get('/api/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(res.body.error.requestId).toBeTruthy();
  });

  it('returns 401 when token is invalid', async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: { message: 'Invalid JWT' } });
    const res = await request(app)
      .get('/api/me')
      .set('Authorization', 'Bearer invalid-token');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns 403 MISSING_CLAIMS when tenant_id or user_role is absent', async () => {
    const token = makeJwt({ sub: 'user-1' });
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    const res = await request(app)
      .get('/api/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('MISSING_CLAIMS');
  });

  it('returns 403 FORBIDDEN when a student token calls an institution_admin route', async () => {
    const studentToken = makeJwt({
      sub: 'student-1',
      tenant_id: 'tenant-1',
      user_role: 'student',
    });
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: 'student-1', app_metadata: {} } },
      error: null,
    });
    mockFrom.mockImplementation(() => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            is: () => ({
              maybeSingle: async () => ({
                data: { status: 'active', role: 'student' },
                error: null,
              }),
            }),
          }),
        }),
      }),
    }));

    const res = await request(app)
      .get('/api/admin/ping')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('returns 200 when an institution_admin token calls /api/admin/ping', async () => {
    const adminToken = makeJwt({
      sub: 'admin-1',
      tenant_id: 'tenant-1',
      user_role: 'institution_admin',
    });
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: 'admin-1', app_metadata: {} } },
      error: null,
    });
    mockFrom.mockImplementation(() => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            is: () => ({
              maybeSingle: async () => ({
                data: { status: 'active', role: 'institution_admin' },
                error: null,
              }),
            }),
          }),
        }),
      }),
    }));

    const res = await request(app)
      .get('/api/admin/ping')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: { ok: true } });
  });

  it('maps Postgres RLS error 42501 to 403 FORBIDDEN', async () => {
    const token = makeJwt({
      sub: 'user-1',
      tenant_id: 'tenant-1',
      user_role: 'student',
    });
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });
    mockFrom.mockImplementation((table: string) => {
      if (table === 'memberships') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                is: () => ({
                  maybeSingle: async () => ({
                    data: { status: 'active', role: 'student' },
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            single: async () => ({
              data: null,
              error: { code: '42501', message: 'permission denied' },
            }),
          }),
        }),
      };
    });

    const res = await request(app)
      .get('/api/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('accepts a valid platform_admin JWT without tenant_id in requireAuth', async () => {
    const token = makeJwt({
      sub: 'plat-1',
      user_role: 'platform_admin',
    });
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: 'plat-1', app_metadata: {} } },
      error: null,
    });

    const res = await request(app)
      .get('/api/admin/ping')
      .set('Authorization', `Bearer ${token}`);

    // requireAuth passes (sets req.ctx.role = 'platform_admin'), then requireRole('institution_admin') returns 403 FORBIDDEN (not 403 MISSING_CLAIMS)
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects an institution user with inactive membership with 403 MEMBERSHIP_INACTIVE', async () => {
    const token = makeJwt({
      sub: 'user-2',
      tenant_id: 'tenant-1',
      user_role: 'student',
    });
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: 'user-2', app_metadata: {} } },
      error: null,
    });
    mockFrom.mockImplementation(() => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            is: () => ({
              maybeSingle: async () => ({ data: { status: 'suspended' }, error: null }),
            }),
          }),
        }),
      }),
    }));

    const res = await request(app)
      .get('/api/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('MEMBERSHIP_INACTIVE');
  });
});
