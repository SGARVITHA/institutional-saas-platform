import { useState } from 'react';
import { Button } from '../../shared/components/Button';
import { FormField } from '../../shared/components/FormField';
import { Modal } from '../../shared/components/Modal';
import { Select } from '../../shared/components/Select';
import { TextInput } from '../../shared/components/TextInput';
import { createPerson, type InstitutionRole } from './peopleApi';

interface AddPersonModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

const ROLE_OPTIONS: Array<{ value: InstitutionRole; label: string }> = [
  { value: 'student', label: 'Student' },
  { value: 'faculty', label: 'Faculty' },
  { value: 'hod', label: 'HOD' },
  { value: 'placement_officer', label: 'Placement Officer' },
  { value: 'institution_admin', label: 'Institution Admin' },
];

export function AddPersonModal({ open, onClose, onCreated }: AddPersonModalProps) {
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<InstitutionRole>('student');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !fullName.trim()) {
      setError('Email and full name are required.');
      return;
    }

    setSubmitting(true);
    try {
      await createPerson({ email: email.trim(), fullName: fullName.trim(), role });
      setEmail('');
      setFullName('');
      setRole('student');
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add person.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Add person">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && (
          <div
            role="alert"
            className="rounded-[8px] bg-[#FFEDEA] border border-[#93000A]/30 px-3 py-2 text-[13px] text-[#410002]"
          >
            {error}
          </div>
        )}

        <FormField id="add-person-name" label="Full name" required>
          <TextInput
            id="add-person-name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Aarav Sharma"
            required
          />
        </FormField>

        <FormField id="add-person-email" label="Institutional email" required>
          <TextInput
            id="add-person-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="aarav@college.edu"
            required
          />
        </FormField>

        <FormField id="add-person-role" label="Role" required>
          <Select
            id="add-person-role"
            value={role}
            onChange={(e) => setRole(e.target.value as InstitutionRole)}
            options={ROLE_OPTIONS}
          />
        </FormField>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Adding...' : 'Add person'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
