import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { FormField } from '../../shared/components/FormField';
import { TextInput } from '../../shared/components/TextInput';
import { Toast } from '../../shared/components/Toast';
import { ROLE_HOME_PATH } from '../../shared/navigation';
import { useAuth } from './AuthProvider';
import { supabase } from './supabase';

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

  const handleGoogleSignIn = async () => {
    setError(null);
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
      </div>
    </div>
  );
}
