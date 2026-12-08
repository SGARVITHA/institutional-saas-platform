import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { FormField } from '../../shared/components/FormField';
import { TextInput } from '../../shared/components/TextInput';
import { Toast } from '../../shared/components/Toast';
import { ROLE_HOME_PATH } from '../../shared/navigation';
import { setPrototypeSession, type PrototypeDemoRole } from '../placements/prototypeStore';
import { useAuth } from './AuthProvider';
import { isSupabaseConfigured, supabase } from './supabase';

const DEMO_ACCOUNTS: Array<{
  role: PrototypeDemoRole;
  label: string;
  email: string;
  target: string;
}> = [
  {
    role: 'placement_officer',
    label: 'Enter as Demo Placement Officer',
    email: 'placement@demo.rmkec.test',
    target: '/prototype/placements',
  },
  {
    role: 'student',
    label: 'Enter as Demo Student',
    email: 'student@demo.rmkec.test',
    target: '/prototype/placements/student',
  },
  {
    role: 'hod',
    label: 'Enter as Demo HOD',
    email: 'hod@demo.rmkec.test',
    target: '/prototype/placements',
  },
];

export function LoginPage() {
  const navigate = useNavigate();
  const { session, role, loading: authLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  if (!authLoading && session && role && ROLE_HOME_PATH[role]) {
    return <Navigate to={ROLE_HOME_PATH[role]} replace />;
  }

  const handleDemoSignIn = (demoRole: PrototypeDemoRole, target: string) => {
    setPrototypeSession(true, demoRole);
    navigate(target, { replace: true });
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    if (!isSupabaseConfigured) {
      setError(
        'Google OAuth is not configured in this local preview environment. Use one of the synthetic Demo Prototype accounts below to explore the Placements module.'
      );
      return;
    }

    setGoogleLoading(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/`,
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

    if (!isSupabaseConfigured) {
      const normalized = email.trim().toLowerCase();
      const matched = DEMO_ACCOUNTS.find((a) => a.email === normalized);
      if (matched) {
        handleDemoSignIn(matched.role, matched.target);
        return;
      }
      setError(
        'Supabase authentication is not configured locally. Select one of the Demo Prototype accounts below (or enter placement@demo.rmkec.test / student@demo.rmkec.test / hod@demo.rmkec.test).'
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
      navigate('/', { replace: true });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg text-text flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-1">
          <h1 className="font-display text-[36px] leading-11 font-semibold text-text">
            CampusOps
          </h1>
          <p className="text-[14px] text-text-2">Sign in to your institutional account</p>
        </div>

        <Card padding="lg">
          <div className="space-y-4">
            {error && <Toast tone="danger" title="Sign-in notice" description={error} />}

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
                  placeholder="name@demo.rmkec.test"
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

              <div className="flex items-center justify-end">
                <Link
                  to="/forgot-password"
                  className="text-[13px] font-medium text-terracotta-600 hover:underline"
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

        {!isSupabaseConfigured && (
          <Card padding="md" className="space-y-3">
            <div>
              <h2 className="text-[14px] font-semibold text-text">
                Placements Prototype Demo Access
              </h2>
              <p className="text-[12px] text-text-2 mt-0.5">
                Local preview without Supabase credentials using synthetic demo accounts (separate
                from production Google OAuth).
              </p>
            </div>
            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((acct) => (
                <Button
                  key={acct.role}
                  type="button"
                  variant="secondary"
                  className="w-full justify-between"
                  onClick={() => handleDemoSignIn(acct.role, acct.target)}
                >
                  <span>{acct.label}</span>
                  <span className="text-[11px] text-text-2 font-normal">{acct.email}</span>
                </Button>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
