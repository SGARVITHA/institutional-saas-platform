import type { NextFunction, Request, Response } from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTenant, listAccessRequests, updateTenantStatus } from '../modules/admin/admin.service.js';
import { requirePlatformAdmin } from '../modules/admin/requirePlatformAdmin.js';
import { accessRequestSchema } from '../modules/public/public.schemas.js';

const mockFrom = vi.fn();

// Mock the bare package specifier (matching auth.test.ts) so Windows c:\ vs C:\
// module-cache case splits cannot bypass the mock when requirePlatformAdmin loads adminClient.
vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => ({
    from: mockFrom,
  })),
}));

describe('Platform Admin & Public Access Request', () => {
  const prevUrl = process.env.SUPABASE_URL;
  const prevServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  beforeEach(() => {
    mockFrom.mockReset();
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';
  });

  afterEach(() => {
    if (prevUrl === undefined) {
      delete process.env.SUPABASE_URL;
    } else {
      process.env.SUPABASE_URL = prevUrl;
    }
    if (prevServiceRoleKey === undefined) {
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    } else {
      process.env.SUPABASE_SERVICE_ROLE_KEY = prevServiceRoleKey;
    }
  });
  it('rejects non-platform_admin in requirePlatformAdmin', async () => {
    const req = {
      ctx: { userId: 'u1', tenantId: 't1', role: 'institution_admin' },
    } as unknown as Request;
    const res = {} as Response;
    const next = vi.fn() as unknown as NextFunction;

    await requirePlatformAdmin(req, res, next);
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ status: 403, code: 'FORBIDDEN' })
    );
  });

  it('rejects platform_admin JWT when user has no platform_admins record', async () => {
    mockFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: null, error: null }),
        }),
      }),
    });

    const req = {
      ctx: { userId: 'u-no-record', tenantId: '', role: 'platform_admin' },
    } as unknown as Request;
    const res = {} as Response;
    const next = vi.fn() as unknown as NextFunction;

    await requirePlatformAdmin(req, res, next);
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ status: 403, code: 'FORBIDDEN' })
    );
  });

  it('authorizes platform_admin JWT when user has a platform_admins record', async () => {
    mockFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: { user_id: 'plat-1' }, error: null }),
        }),
      }),
    });

    const req = {
      ctx: { userId: 'plat-1', tenantId: '', role: 'platform_admin' },
    } as unknown as Request;
    const res = {} as Response;
    const next = vi.fn() as unknown as NextFunction;

    await requirePlatformAdmin(req, res, next);
    expect(next).toHaveBeenCalledWith();
  });

  it('creates tenant + first admin invite atomically via RPC and returns claim link', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [{ tenant_id: 'ten-1', invite_id: 'inv-1', slug: 'rmkec' }],
      error: null,
    });
    const mockAdmin = { rpc } as unknown as Parameters<typeof createTenant>[0];

    const res = await createTenant(
      mockAdmin,
      'plat-1',
      {
        name: 'RMK Engineering College',
        slug: 'rmkec',
        allowedEmailDomains: ['rmkec.ac.in'],
        adminName: 'Demo Principal',
        adminEmail: 'principal@rmkec.ac.in',
      },
      'https://campusops.edu/'
    );

    expect(rpc).toHaveBeenCalledWith(
      'create_tenant_with_admin_invite',
      expect.objectContaining({
        p_actor_id: 'plat-1',
        p_slug: 'rmkec',
        p_admin_email: 'principal@rmkec.ac.in',
      })
    );
    expect(res.tenantId).toBe('ten-1');
    expect(res.inviteLink).toMatch(/^https:\/\/campusops\.edu\/claim#token=/);
  });

  it('suspends and reactivates tenant atomically via RPC', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [{ id: 'ten-1', name: 'Test', slug: 'test', status: 'suspended' }],
      error: null,
    });
    const mockAdmin = { rpc } as unknown as Parameters<typeof updateTenantStatus>[0];

    const updated = await updateTenantStatus(mockAdmin, 'plat-1', 'ten-1', 'suspended');
    expect(updated.status).toBe('suspended');
    expect(rpc).toHaveBeenCalledWith('update_tenant_status_with_audit', {
      p_actor_id: 'plat-1',
      p_tenant_id: 'ten-1',
      p_status: 'suspended',
    });
  });

  it('maps NOT_FOUND, FORBIDDEN, and audit/RPC errors in updateTenantStatus', async () => {
    const notFoundAdmin = {
      rpc: vi.fn().mockResolvedValue({ data: null, error: { message: 'NOT_FOUND' } }),
    } as unknown as Parameters<typeof updateTenantStatus>[0];
    await expect(updateTenantStatus(notFoundAdmin, 'plat-1', 'missing', 'suspended')).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    });

    const forbiddenAdmin = {
      rpc: vi.fn().mockResolvedValue({ data: null, error: { message: 'FORBIDDEN' } }),
    } as unknown as Parameters<typeof updateTenantStatus>[0];
    await expect(updateTenantStatus(forbiddenAdmin, 'bad-actor', 'ten-1', 'suspended')).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    });

    const rollbackAdmin = {
      rpc: vi.fn().mockResolvedValue({ data: null, error: { message: 'audit_log insert failed' } }),
    } as unknown as Parameters<typeof updateTenantStatus>[0];
    await expect(updateTenantStatus(rollbackAdmin, 'plat-1', 'ten-1', 'active')).rejects.toMatchObject({
      message: 'audit_log insert failed',
    });
  });

  it('validates public accessRequestSchema strictly', () => {
    const bad = accessRequestSchema.safeParse({
      institutionName: 'A',
      yourName: 'B',
      workEmail: 'not-an-email',
      role: 'admin',
      studentCount: '1000-3000',
      consent: false,
    });
    expect(bad.success).toBe(false);

    const good = accessRequestSchema.safeParse({
      institutionName: 'RMK Engineering College',
      yourName: 'Demo Principal',
      workEmail: 'principal@rmkec.ac.in',
      role: 'principal',
      studentCount: '3000-7500',
      consent: true,
      website: '',
    });
    expect(good.success).toBe(true);
  });

  it('maps access_requests DB columns (contact_email, contact_role, approx_size) to API fields', async () => {
    const mockAdmin = {
      from: () => ({
        select: () => ({
          order: () => ({
            range: async () => ({
              data: [
                {
                  id: 'req-1',
                  institution_name: 'RMK Engineering College',
                  contact_name: 'Dr. Principal',
                  contact_email: 'principal@rmkec.ac.in',
                  contact_role: 'principal',
                  approx_size: '3000-7500',
                  message: 'Hello',
                  status: 'new',
                  created_at: '2026-12-04T00:00:00Z',
                },
              ],
              error: null,
              count: 1,
            }),
          }),
        }),
      }),
    } as unknown as Parameters<typeof listAccessRequests>[0];

    const res = await listAccessRequests(mockAdmin, { page: 1, pageSize: 20 });
    expect(res.data[0]).toEqual({
      id: 'req-1',
      institutionName: 'RMK Engineering College',
      contactName: 'Dr. Principal',
      workEmail: 'principal@rmkec.ac.in',
      role: 'principal',
      studentCountRange: '3000-7500',
      message: 'Hello',
      status: 'new',
      createdAt: '2026-12-04T00:00:00Z',
    });
    expect(res.meta).toEqual({ page: 1, pageSize: 20, total: 1 });
  });
});
