import { useState, type FormEvent } from 'react';
import { CheckCircle2, Copy } from 'lucide-react';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { FormField } from '../../shared/components/FormField';
import { TextInput } from '../../shared/components/TextInput';
import { Toast } from '../../shared/components/Toast';
import { createTenant, type CreateTenantResult } from './adminApi';

const SLUG_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function CreateInstitutionTab() {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [domainsInput, setDomainsInput] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<CreateTenantResult | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setCopied(false);

    const normName = name.trim();
    const normSlug = slug.trim().toLowerCase();
    const domains = domainsInput
      .split(',')
      .map((d) => d.trim().toLowerCase())
      .filter((d) => d.length > 0);
    const normAdminName = adminName.trim();
    const normAdminEmail = adminEmail.trim().toLowerCase();

    if (normName.length < 2) {
      setError('Institution name must be at least 2 characters.');
      return;
    }
    if (normSlug.length < 2 || normSlug.length > 60 || !SLUG_REGEX.test(normSlug)) {
      setError(
        'Slug must be 2–60 lowercase letters, numbers, and single hyphens (no leading, trailing, or consecutive hyphens).'
      );
      return;
    }
    if (domains.length === 0) {
      setError('Enter at least one allowed email domain (e.g., rmkec.ac.in).');
      return;
    }
    if (normAdminName.length < 2) {
      setError('First Institution Admin name must be at least 2 characters.');
      return;
    }
    if (!normAdminEmail || !normAdminEmail.includes('@')) {
      setError('Enter a valid first Institution Admin email address.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await createTenant({
        name: normName,
        slug: normSlug,
        allowedEmailDomains: domains,
        adminName: normAdminName,
        adminEmail: normAdminEmail,
      });
      setCreated(result);
      setName('');
      setSlug('');
      setDomainsInput('');
      setAdminName('');
      setAdminEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create institution.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyLink() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.inviteLink);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      {error && <Toast tone="danger" title="Validation or server error" description={error} />}

      {created && (
        <Card padding="lg">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2 text-[#444A29]">
              <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
              <h2 className="text-[16px] font-semibold">
                Institution created ({created.slug})
              </h2>
            </div>

            <p className="text-[14px] text-text-2">
              Share this invitation link privately with the intended Institution Admin (for example,
              via WhatsApp or Gmail). The invitation is valid for <strong>7 days</strong>.
            </p>

            <div className="flex flex-col sm:flex-row gap-2">
              <TextInput
                readOnly
                value={created.inviteLink}
                aria-label="Generated invitation link"
                onFocus={(e) => e.target.select()}
              />
              <Button type="button" variant="primary" onClick={() => void handleCopyLink()}>
                <Copy className="w-4 h-4 mr-2" aria-hidden="true" />
                Copy Invitation Link
              </Button>
            </div>

            {copied && (
              <p className="text-[13px] font-medium text-[#444A29]" role="status">
                Invitation link copied to clipboard.
              </p>
            )}
          </div>
        </Card>
      )}

      <Card padding="lg">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <h2 className="text-[16px] font-semibold text-text">Create Institution</h2>

          <FormField id="inst-name" label="Institution name" required>
            <TextInput
              id="inst-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="RMK Engineering College"
              required
            />
          </FormField>

          <FormField id="inst-slug" label="Unique institution slug" required>
            <TextInput
              id="inst-slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
              placeholder="rmkec"
              required
            />
          </FormField>

          <FormField id="inst-domains" label="Allowed email domains (comma-separated)" required>
            <TextInput
              id="inst-domains"
              value={domainsInput}
              onChange={(e) => setDomainsInput(e.target.value)}
              placeholder="rmkec.ac.in"
              required
            />
          </FormField>

          <FormField id="inst-admin-name" label="First Institution Admin full name" required>
            <TextInput
              id="inst-admin-name"
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              placeholder="Dr. Principal"
              required
            />
          </FormField>

          <FormField id="inst-admin-email" label="First Institution Admin email" required>
            <TextInput
              id="inst-admin-email"
              type="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="principal@rmkec.ac.in"
              required
            />
          </FormField>

          <div className="pt-2">
            <Button type="submit" variant="primary" loading={submitting}>
              Create institution
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
