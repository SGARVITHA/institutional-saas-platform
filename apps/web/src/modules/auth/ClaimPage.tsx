import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { FormField } from '../../shared/components/FormField';
import { TextInput } from '../../shared/components/TextInput';
import { Toast } from '../../shared/components/Toast';
import { useAuth } from './AuthProvider';
import { supabase } from './supabase';

const CLAIM_ERROR_MESSAGES: Record<string, string> = {
  INVITE_INVALID: 'This invite link is invalid or has expired. Ask your administrator for a new one.',
  INVITE_EMAIL_MISMATCH: 'Log in with the email address the invite was sent to.',
  EMAIL_DOMAIN_NOT_ALLOWED: "This email is not from your institution's domain.",
  EMAIL_NOT_VERIFIED: 'Verify your email first.',
  ALREADY_MEMBER: 'This account already belongs to an institution.',
  TENANT_UNAVAILABLE: 'Your institution is currently unavailable.',
};

function mapClaimError(message: string): string {
  for (const [code, friendly] of Object.entries(CLAIM_ERROR_MESSAGES)) {
    if (message.includes(code)) {
      return friendly;
    }
  }
  return message;
}

function readTokenFromHash(): string {
  const hash = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const params = new URLSearchParams(hash);
  return params.get('token') ?? '';
}

export function ClaimPage() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const [token] = useState<string>(() => readTokenFromHash());
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signup' | 'verify' | 'claim'>('signup');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (session?.user?.email_confirmed_at) {
      setMode('claim');
    }
  }, [session]);

  const handleSignUp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim() },
        },
      });
      if (signUpError) {
        setError(signUpError.message);
        return;
      }
      if (data.session && data.user?.email_confirmed_at) {
        setMode('claim');
      } else {
        setMode('verify');
        setInfo('Check your inbox and verify your email address, then sign in below to claim your invite.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignInAndClaim = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!token) {
      setError(CLAIM_ERROR_MESSAGES.INVITE_INVALID);
      return;
    }
    setLoading(true);
    try {
      let activeSession = session;
      if (!activeSession) {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) {
          setError(signInError.message);
          return;
        }
        activeSession = data.session;
      }

      if (!activeSession?.user?.email_confirmed_at) {
        setError(CLAIM_ERROR_MESSAGES.EMAIL_NOT_VERIFIED);
        return;
      }

      const { error: claimError } = await supabase.rpc('claim_invite', {
        p_token: token,
        p_full_name: fullName.trim() || null,
      });
      if (claimError) {
        setError(mapClaimError(claimError.message));
        return;
      }

      await supabase.auth.refreshSession();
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
            Claim Your Account
          </h1>
          <p className="text-[14px] text-text-2">
            Complete your institutional registration
          </p>
        </div>

        <Card padding="lg" className="space-y-4">
          {!token && (
            <Toast
              tone="danger"
              title="Invalid invite"
              description={CLAIM_ERROR_MESSAGES.INVITE_INVALID}
            />
          )}
          {error && <Toast tone="danger" title="Unable to claim invite" description={error} />}
          {info && <Toast tone="info" title="Email verification required" description={info} />}

          {mode === 'signup' ? (
            <form onSubmit={handleSignUp} className="space-y-4">
              <FormField id="claim-name" label="Full Name" required>
                <TextInput
                  id="claim-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Demo Student"
                />
              </FormField>

              <FormField id="claim-email" label="Invited Email" required>
                <TextInput
                  id="claim-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="newstudent@demo.rmkec.test"
                />
              </FormField>

              <FormField id="claim-password" label="Password" required>
                <TextInput
                  id="claim-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                />
              </FormField>

              <Button type="submit" variant="primary" className="w-full" loading={loading} disabled={!token}>
                Create Account
              </Button>
            </form>
          ) : (
            <form onSubmit={handleSignInAndClaim} className="space-y-4">
              {!session && (
                <>
                  <FormField id="verify-email" label="Email" required>
                    <TextInput
                      id="verify-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </FormField>

                  <FormField id="verify-password" label="Password" required>
                    <TextInput
                      id="verify-password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </FormField>
                </>
              )}

              <FormField id="claim-fullname" label="Full Name">
                <TextInput
                  id="claim-fullname"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Demo Student"
                />
              </FormField>

              <Button type="submit" variant="primary" className="w-full" loading={loading} disabled={!token}>
                Verify &amp; Claim Invite
              </Button>
            </form>
          )}

          <div className="pt-2 text-center">
            <Link to="/login" className="text-[13px] font-medium text-terracotta-600 hover:underline">
              Already have an account? Sign in
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
