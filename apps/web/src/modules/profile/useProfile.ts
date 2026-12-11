import { useCallback, useEffect, useState } from 'react';
import type { UserRole } from '../../shared/types';
import { useAuth } from '../auth/AuthProvider';
import { isDevPreviewActive } from '../auth/devPreview';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

export interface MeResponse {
  id: string;
  fullName: string;
  role: UserRole;
  tenantName: string;
}

export interface ProfileData {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  initials: string;
  role: UserRole;
  roleLabel: string;
  tenantName: string | null;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  platform_admin: 'Platform Admin',
  institution_admin: 'Institution Admin',
  hod: 'Head of Department',
  faculty: 'Faculty',
  student: 'Student',
  placement_officer: 'Placement Officer',
};

function computeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function useProfile() {
  const { session, role, tenantId } = useAuth();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMe = useCallback(async () => {
    const token = session?.access_token;
    if (!token) {
      setLoading(false);
      return;
    }

    if (import.meta.env.DEV && isDevPreviewActive()) {
      setMe(null);
      setError(null);
      setLoading(false);
      return;
    }

    // Platform Admin without a tenantId may not have a tenant-scoped people row.
    if (role === 'platform_admin' && !tenantId) {
      setMe(null);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        throw new Error(json.error?.message ?? 'Unable to load profile details.');
      }
      const json = (await res.json()) as { data: MeResponse };
      setMe(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load profile details.');
    } finally {
      setLoading(false);
    }
  }, [session?.access_token, role, tenantId]);

  useEffect(() => {
    void fetchMe();
  }, [fetchMe]);

  const user = session?.user;
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const metaName = typeof meta.full_name === 'string' ? meta.full_name : typeof meta.name === 'string' ? meta.name : null;
  const avatarUrl = typeof meta.avatar_url === 'string' ? meta.avatar_url : typeof meta.picture === 'string' ? meta.picture : null;

  const effectiveRole: UserRole = me?.role ?? role ?? 'student';
  const fullName = me?.fullName ?? metaName ?? user?.email ?? 'CampusOps User';
  const email = user?.email ?? '';

  const profile: ProfileData = {
    id: me?.id ?? user?.id ?? '',
    fullName,
    email,
    avatarUrl,
    initials: computeInitials(fullName),
    role: effectiveRole,
    roleLabel: ROLE_LABELS[effectiveRole],
    tenantName: effectiveRole === 'platform_admin' ? null : (me?.tenantName ?? null),
  };

  return {
    profile,
    loading,
    error,
    retry: fetchMe,
  };
}
