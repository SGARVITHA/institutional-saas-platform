import { describe, expect, it } from 'vitest';
import { decodeClaims, isValidUserRole } from '../authUtils';

function makeJwt(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify(payload));
  return `${header}.${body}.sig`;
}

describe('AuthProvider claim extraction & role validation', () => {
  it('extracts valid tenantId and user_role for an authenticated user', () => {
    const token = makeJwt({
      sub: 'user-1',
      tenant_id: 'tenant-123',
      user_role: 'student',
    });
    expect(decodeClaims(token)).toEqual({
      tenantId: 'tenant-123',
      role: 'student',
    });
  });

  it('returns null tenantId when tenant_id is missing', () => {
    const token = makeJwt({
      sub: 'user-1',
      user_role: 'student',
    });
    expect(decodeClaims(token)).toEqual({
      tenantId: null,
      role: 'student',
    });
  });

  it('returns null role when user_role is missing', () => {
    const token = makeJwt({
      sub: 'user-1',
      tenant_id: 'tenant-123',
    });
    expect(decodeClaims(token)).toEqual({
      tenantId: 'tenant-123',
      role: null,
    });
  });

  it('returns null role for an invalid role claim', () => {
    const token = makeJwt({
      sub: 'user-1',
      tenant_id: 'tenant-123',
      user_role: 'superuser',
    });
    expect(decodeClaims(token)).toEqual({
      tenantId: 'tenant-123',
      role: null,
    });
    expect(isValidUserRole('superuser')).toBe(false);
    expect(isValidUserRole('institution_admin')).toBe(true);
  });

  it('returns null claims for an unauthenticated / malformed token', () => {
    expect(decodeClaims('')).toEqual({ tenantId: null, role: null });
    expect(decodeClaims('not-a-jwt')).toEqual({ tenantId: null, role: null });
  });
});
