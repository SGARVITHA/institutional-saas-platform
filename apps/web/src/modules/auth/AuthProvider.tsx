import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { UserRole } from '../../shared/types';
import { decodeClaims } from './authUtils';
import {
  createDevPreviewSession,
  DEV_PREVIEW_EVENT,
  getDevPreviewRole,
  setDevPreviewRole,
  type DevPreviewRole,
} from './devPreview';
import { supabase } from './supabase';

export interface AuthContextValue {
  session: Session | null;
  tenantId: string | null;
  role: UserRole | null;
  loading: boolean;
  sessionExpired: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isSessionExpired(session: Session | null): boolean {
  if (!session?.expires_at) return false;
  return session.expires_at * 1000 <= Date.now();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [devRole, setDevRole] = useState<DevPreviewRole | null>(() => getDevPreviewRole());

  useEffect(() => {
    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) {
          setSession(null);
          setSessionExpired(true);
          setLoading(false);
          return;
        }
        const current = data.session ?? null;
        if (current && isSessionExpired(current)) {
          void supabase.auth.signOut();
          setSession(null);
          setSessionExpired(true);
        } else {
          setSession(current);
          setSessionExpired(false);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!mounted) return;
        setSession(null);
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'SIGNED_OUT') {
        setSession(null);
      } else if (nextSession && isSessionExpired(nextSession)) {
        setSession(null);
        setSessionExpired(true);
      } else {
        setSession(nextSession);
        if (nextSession) setSessionExpired(false);
      }
      setLoading(false);
    });

    const handleDevChange = () => {
      setDevRole(getDevPreviewRole());
    };
    if (import.meta.env.DEV) {
      window.addEventListener(DEV_PREVIEW_EVENT, handleDevChange);
    }

    return () => {
      mounted = false;
      subscription.unsubscribe();
      if (import.meta.env.DEV) {
        window.removeEventListener(DEV_PREVIEW_EVENT, handleDevChange);
      }
    };
  }, []);

  const devSession = import.meta.env.DEV && devRole ? createDevPreviewSession(devRole) : null;
  const activeSession = devSession ?? session;

  const claims = devSession
    ? { tenantId: '11111111-1111-4111-8111-111111111111', role: devRole as UserRole }
    : activeSession?.access_token
      ? decodeClaims(activeSession.access_token)
      : { tenantId: null, role: null };

  const signOut = async () => {
    setSessionExpired(false);
    if (import.meta.env.DEV && devRole) {
      setDevPreviewRole(null);
      return;
    }
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider
      value={{
        session: activeSession,
        tenantId: claims.tenantId,
        role: claims.role,
        loading,
        sessionExpired,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
