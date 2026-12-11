import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { FormField } from '../../shared/components/FormField';
import { TextInput } from '../../shared/components/TextInput';
import { Toast } from '../../shared/components/Toast';
import { ROLE_HOME_PATH } from '../../shared/navigation';
import type { UserRole } from '../../shared/types';
import { useAuth } from './AuthProvider';
import { isSupabaseConfigured } from './devPreview';
import { supabase } from './supabase';

function resolvePostLoginTarget(
  actualRole: UserRole,
  portal: string | null,
  intendedRole: string | null
): string {
  if (portal === 'placements') {
    if (intendedRole === 'placement_officer') {
      return '/placements';
    }
    if (intendedRole === 'student') {
      return '/student/placements';
    }
    if (actualRole === 'student') {
      return '/student/placements';
    }
  }
  return ROLE_HOME_PATH[actualRole];
}

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { session, role, loading: authLoading, sessionExpired } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const supabaseReady = isSupabaseConfigured();

  const portal = searchParams.get('portal');
  const intendedRole = searchParams.get('role');
  const isPlacementsLogin = portal === 'placements';
  const intendedLabel =
    intendedRole === 'placement_officer'
      ? 'Placement Officer'
      : intendedRole === 'student'
        ? 'Student'
        : null;

  if (!authLoading && session && role && ROLE_HOME_PATH[role]) {
    return (
      <Navigate
        to={resolvePostLoginTarget(role, portal, intendedRole)}
        replace
      />
    );
  }

  const handleGoogleSignIn = async () => {
    setError(null);
    if (!supabaseReady) {
      setError(
        'Supabase environment variables (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY) are not configured in apps/web/.env.'
      );
      return;
    }
    setGoogleLoading(true);
    try {
      const redirectQuery = isPlacementsLogin && intendedRole
        ? `/login?portal=placements&role=${encodeURIComponent(intendedRole)}`
        : '/';
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}${redirectQuery}`,
        },
      });
      if (oauthError) {
        setError(oauthError.message);
        setGoogleLoading(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start Google sign-in.');
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!supabaseReady) {
      setError(
        'Supabase environment variables (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY) are not configured in apps/web/.env.'
      );
      return;
    }
    setLoading(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) {
        setError(signInError.message);
        return;
      }
      if (isPlacementsLogin && intendedRole === 'placement_officer') {
        navigate('/placements', { replace: true });
      } else if (isPlacementsLogin && intendedRole === 'student') {
        navigate('/student/placements', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Network error while connecting to Supabase authentication.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg text-text flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-1">
          <h1 className="font-display text-[36px] leading-11 font-semibold text-text">
            {isPlacementsLogin ? 'EduVista Placements' : 'CampusOps'}
          </h1>
          <p className="text-[14px] text-text-2">
            {intendedLabel
              ? `${intendedLabel} Sign In — Institutional Authentication`
              : 'Sign in to your institutional account'}
          </p>
        </div>

        <Card padding="lg">
          <div className="space-y-4">
            {sessionExpired && (
              <Toast
                tone="warning"
                title="Session Expired"
                description="Your session has expired. Please sign in again."
              />
            )}
            {!supabaseReady && (
              <Toast
                tone="warning"
                title="Supabase Not Configured"
                description="Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in apps/web/.env to enable real institutional authentication."
              />
            )}
            {error && <Toast tone="danger" title="Sign-in failed" description={error} />}

            <Button
              type="button"
              variant="secondary"
              className="w-full"
              loading={googleLoading}
              disabled={loading}
              onClick={() => void handleGoogleSignIn()}
            >
              Continue with Google
            </Button>

            <div className="relative flex items-center py-1">
              <div className="grow border-t border-border" />
              <span className="mx-3 text-[12px] text-text-2">or</span>
              <div className="grow border-t border-border" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <FormField id="login-email" label="Email" required>
                <TextInput
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@institution.edu"
                />
              </FormField>

              <FormField id="login-password" label="Password" required>
                <TextInput
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                />
              </FormField>

              <div className="flex items-center justify-between text-[13px]">
                {isPlacementsLogin ? (
                  <Link
                    to="/placements-portal"
                    className="font-medium text-text-2 hover:text-text"
                  >
                    ← Switch Role
                  </Link>
                ) : (
                  <span />
                )}
                <Link
                  to="/forgot-password"
                  className="font-medium text-terracotta-600 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>

              <Button
                type="submit"
                variant="primary"
                className="w-full"
                loading={loading}
                disabled={googleLoading}
              >
                Sign In
              </Button>
            </form>
          </div>
        </Card>
      </div>
    </div>
  );
}
