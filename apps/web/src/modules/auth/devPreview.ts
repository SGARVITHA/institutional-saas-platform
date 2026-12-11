import type { Session } from '@supabase/supabase-js';

export type DevPreviewRole = 'placement_officer' | 'student';

const STORAGE_KEY = 'campusops_dev_preview_role';
export const DEV_PREVIEW_EVENT = 'campusops-dev-preview-change';

export function isSupabaseConfigured(): boolean {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  return Boolean(
    url &&
      key &&
      !url.includes('placeholder.supabase.co') &&
      !url.includes('your-project.supabase.co')
  );
}

export function getDevPreviewRole(): DevPreviewRole | null {
  if (!import.meta.env.DEV || typeof window === 'undefined') {
    return null;
  }
  const value = window.localStorage.getItem(STORAGE_KEY);
  if (value === 'placement_officer' || value === 'student') {
    return value;
  }
  return null;
}

export function isDevPreviewActive(): boolean {
  return getDevPreviewRole() !== null;
}

export function setDevPreviewRole(role: DevPreviewRole | null): void {
  if (!import.meta.env.DEV || typeof window === 'undefined') {
    return;
  }
  if (role) {
    window.localStorage.setItem(STORAGE_KEY, role);
  } else {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  window.dispatchEvent(new Event(DEV_PREVIEW_EVENT));
}

export function createDevPreviewSession(role: DevPreviewRole): Session {
  const isOfficer = role === 'placement_officer';
  const userId = isOfficer
    ? '11111111-aaaa-4aaa-8aaa-111111111111'
    : '11111111-bbbb-4bbb-8bbb-111111111111';
  const email = isOfficer ? 'placement@demo.rmkec.test' : 'student@demo.rmkec.test';
  const fullName = isOfficer ? 'Placement Officer (Dev Preview)' : 'Aarav Demo (Dev Preview)';

  return {
    access_token: 'dev-preview-token',
    refresh_token: 'dev-preview-refresh',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: 'bearer',
    user: {
      id: userId,
      aud: 'authenticated',
      role: 'authenticated',
      email,
      app_metadata: {},
      user_metadata: { full_name: fullName },
      created_at: new Date().toISOString(),
    },
  } as Session;
}
