import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { FormField } from '../../shared/components/FormField';
import { TextInput } from '../../shared/components/TextInput';
import { Toast } from '../../shared/components/Toast';
import { isSupabaseConfigured } from './devPreview';
import { supabase } from './supabase';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isSupabaseConfigured()) {
      setError('Supabase environment variables are not configured in apps/web/.env.');
      return;
    }
    setLoading(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetError) {
        setError(resetError.message);
        return;
      }
      setSent(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg text-text flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-1">
          <h1 className="font-display text-[36px] leading-11 font-semibold text-text">
            Reset Password
          </h1>
          <p className="text-[14px] text-text-2">
            Enter your email to receive a password reset link
          </p>
        </div>

        <Card padding="lg" className="space-y-4">
          {error && <Toast tone="danger" title="Request failed" description={error} />}
          {sent && (
            <Toast
              tone="success"
              title="Reset link sent"
              description="Check your email for instructions to reset your password."
            />
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField id="forgot-email" label="Email" required>
              <TextInput
                id="forgot-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@demo.rmkec.test"
              />
            </FormField>

            <Button type="submit" variant="primary" className="w-full" loading={loading}>
              Send Reset Link
            </Button>
          </form>

          <div className="text-center">
            <Link to="/login" className="text-[13px] font-medium text-terracotta-600 hover:underline">
              Back to Sign In
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
