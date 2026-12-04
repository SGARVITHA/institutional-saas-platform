import type { UserRole } from '../../shared/types';

export const VALID_USER_ROLES: ReadonlySet<UserRole> = new Set<UserRole>([
  'platform_admin',
  'institution_admin',
  'hod',
  'faculty',
  'student',
  'placement_officer',
]);

export function isValidUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && VALID_USER_ROLES.has(value as UserRole);
}

export function decodeClaims(token: string): { tenantId: string | null; role: UserRole | null } {
  const parts = token.split('.');
  if (parts.length !== 3) return { tenantId: null, role: null };
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64);
    const payload = JSON.parse(json) as Record<string, unknown>;
    const tenantId =
      typeof payload.tenant_id === 'string' && payload.tenant_id.length > 0
        ? payload.tenant_id
        : null;
    const role = isValidUserRole(payload.user_role) ? payload.user_role : null;
    return { tenantId, role };
  } catch {
    return { tenantId: null, role: null };
  }
}
