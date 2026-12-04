import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { Checkbox } from '../../shared/components/Checkbox';
import { FormField } from '../../shared/components/FormField';
import { Select } from '../../shared/components/Select';
import { TextInput } from '../../shared/components/TextInput';
import { Toast } from '../../shared/components/Toast';

type RequestRole = 'principal' | 'admin' | 'placement' | 'faculty' | 'student' | 'other';
type StudentCount = 'under-1000' | '1000-3000' | '3000-7500' | '7500-plus';

interface FormValues {
  institutionName: string;
  yourName: string;
  workEmail: string;
  role: RequestRole;
  studentCount: StudentCount;
  message: string;
  consent: boolean;
  website: string; // hidden honeypot
}

const INITIAL_VALUES: FormValues = {
  institutionName: '',
  yourName: '',
  workEmail: '',
  role: 'admin',
  studentCount: '1000-3000',
  message: '',
  consent: false,
  website: '',
};

const ROLE_OPTIONS: Array<{ value: RequestRole; label: string }> = [
  { value: 'principal', label: 'Principal or Dean' },
  { value: 'admin', label: 'Administrator' },
  { value: 'placement', label: 'Placement officer' },
  { value: 'faculty', label: 'Faculty' },
  { value: 'student', label: 'Student' },
  { value: 'other', label: 'Other' },
];

const STUDENT_COUNT_OPTIONS: Array<{ value: StudentCount; label: string }> = [
  { value: 'under-1000', label: 'Under 1,000 students' },
  { value: '1000-3000', label: '1,000 – 3,000 students' },
  { value: '3000-7500', label: '3,000 – 7,500 students' },
  { value: '7500-plus', label: '7,500+ students' },
];

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RequestAccessPage() {
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  function validate(): string | null {
    if (values.institutionName.trim().length < 2 || values.institutionName.trim().length > 150) {
      return 'Institution name must be between 2 and 150 characters.';
    }
    if (values.yourName.trim().length < 2 || values.yourName.trim().length > 120) {
      return 'Your name must be between 2 and 120 characters.';
    }
    if (!EMAIL_REGEX.test(values.workEmail.trim())) {
      return 'Enter a valid work email address.';
    }
    if (values.message.trim().length > 500) {
      return 'Message must be 500 characters or fewer.';
    }
    if (!values.consent) {
      return 'Please confirm consent to process your request details.';
    }
    return null;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;

    setError(null);
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/public/access-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          institutionName: values.institutionName.trim(),
          yourName: values.yourName.trim(),
          workEmail: values.workEmail.trim().toLowerCase(),
          role: values.role,
          studentCount: values.studentCount,
          message: values.message.trim() || undefined,
          consent: true,
          website: values.website,
        }),
      });

      if (res.status === 429) {
        setError('Too many requests. Please wait a few minutes and try again.');
        return;
      }

      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setError(json.error?.message ?? 'Unable to submit your request. Please try again.');
        return;
      }

      setSubmitted(true);
      setValues(INITIAL_VALUES);
    } catch {
      setError('Network error while submitting your request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-bg text-text flex items-center justify-center p-4 py-12">
      <div className="w-full max-w-xl space-y-6">
        <div className="text-center space-y-1">
          <h1 className="font-display text-[36px] leading-11 font-semibold text-text">
            Request Institutional Access
          </h1>
          <p className="text-[14px] text-text-2">
            Share your institution details and we will follow up at the email you provide.
          </p>
        </div>

        <Card padding="lg">
          {submitted ? (
            <div className="space-y-4">
              <Toast
                tone="success"
                title="Request received"
                description="Thanks. We will contact you at the email you gave."
              />
              <div className="flex items-center justify-between pt-2">
                <Button type="button" variant="secondary" onClick={() => setSubmitted(false)}>
                  Submit another request
                </Button>
                <Link to="/login" className="text-[14px] font-medium text-terracotta-600 hover:underline">
                  Log in
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {error && <Toast tone="danger" title="Submission failed" description={error} />}

              {/* Hidden honeypot field */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="ra-website">Website</label>
                <input
                  id="ra-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={values.website}
                  onChange={(e) => setValues((prev) => ({ ...prev, website: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField id="ra-institution" label="Institution name" required>
                  <TextInput
                    id="ra-institution"
                    required
                    value={values.institutionName}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, institutionName: e.target.value }))
                    }
                    placeholder="Your college or university"
                  />
                </FormField>

                <FormField id="ra-name" label="Your name" required>
                  <TextInput
                    id="ra-name"
                    required
                    value={values.yourName}
                    onChange={(e) => setValues((prev) => ({ ...prev, yourName: e.target.value }))}
                    placeholder="Full name"
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField id="ra-email" label="Work email" required>
                  <TextInput
                    id="ra-email"
                    type="email"
                    required
                    value={values.workEmail}
                    onChange={(e) => setValues((prev) => ({ ...prev, workEmail: e.target.value }))}
                    placeholder="name@institution.edu"
                  />
                </FormField>

                <FormField id="ra-role" label="Your role" required>
                  <Select
                    id="ra-role"
                    value={values.role}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, role: e.target.value as RequestRole }))
                    }
                    options={ROLE_OPTIONS}
                  />
                </FormField>
              </div>

              <FormField id="ra-students" label="Approximate number of students" required>
                <Select
                  id="ra-students"
                  value={values.studentCount}
                  onChange={(e) =>
                    setValues((prev) => ({
                      ...prev,
                      studentCount: e.target.value as StudentCount,
                    }))
                  }
                  options={STUDENT_COUNT_OPTIONS}
                />
              </FormField>

              <FormField id="ra-message" label="Optional message (max 500 characters)">
                <textarea
                  id="ra-message"
                  rows={3}
                  maxLength={500}
                  value={values.message}
                  onChange={(e) => setValues((prev) => ({ ...prev, message: e.target.value }))}
                  placeholder="Departments or timeline you want to prioritize"
                  className="w-full rounded-[8px] border border-input-border bg-surface px-3 py-2 text-[14px] text-text placeholder:text-text-2 focus:border-terracotta-600 focus:outline-none"
                />
              </FormField>

              <Checkbox
                id="ra-consent"
                checked={values.consent}
                onChange={(e) => setValues((prev) => ({ ...prev, consent: e.target.checked }))}
                label="I consent to CampusOps processing these submitted details to respond to this access request."
              />

              <div className="flex items-center justify-between pt-2">
                <Link to="/login" className="text-[13px] font-medium text-text-2 hover:text-text">
                  Back to log in
                </Link>
                <Button type="submit" variant="primary" loading={submitting}>
                  Request access
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
