import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../../shared/components/Button';
import { FormField } from '../../../shared/components/FormField';
import { Modal } from '../../../shared/components/Modal';
import { Select } from '../../../shared/components/Select';
import { TextInput } from '../../../shared/components/TextInput';
import { CLUB_CATEGORY_OPTIONS } from '../format';
import {
  ApiRequestError,
  createClub,
  updateClub,
  type Club,
  type ClubCategory,
  type JoinPolicy,
} from '../studentActivitiesApi';
import { FormError, TextArea } from './ui';

export interface ClubFormModalProps {
  open: boolean;
  editing: Club | null;
  coordinators: Array<{ id: string; fullName: string; role: 'faculty' | 'hod' }>;
  onClose: () => void;
  onSaved: (club: Club, mode: 'created' | 'updated') => void;
}

interface FormState {
  name: string;
  category: ClubCategory;
  description: string;
  coordinatorId: string;
  joinPolicy: JoinPolicy;
  maxMembers: string;
}

function emptyState(): FormState {
  return {
    name: '',
    category: 'technical',
    description: '',
    coordinatorId: '',
    joinPolicy: 'approval',
    maxMembers: '',
  };
}

export function ClubFormModal({
  open,
  editing,
  coordinators,
  onClose,
  onSaved,
}: ClubFormModalProps) {
  const [form, setForm] = useState<FormState>(emptyState());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setError(null);
    setFieldErrors({});
    setForm(
      editing
        ? {
            name: editing.name,
            category: editing.category,
            description: editing.description ?? '',
            coordinatorId: editing.coordinatorId ?? '',
            joinPolicy: editing.joinPolicy,
            maxMembers: editing.maxMembers !== null ? String(editing.maxMembers) : '',
          }
        : emptyState()
    );
  }, [open, editing]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    const errs: Record<string, string> = {};
    if (form.name.trim().length < 2) errs.name = 'Club name must be at least 2 characters.';
    if (form.maxMembers.trim() !== '') {
      const num = Number(form.maxMembers);
      if (!Number.isInteger(num) || num < 1 || num > 2000) {
        errs.maxMembers = 'Enter a whole number between 1 and 2000.';
      }
    }
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const payload = {
      name: form.name.trim(),
      category: form.category,
      description: form.description.trim() || null,
      coordinatorId: form.coordinatorId || null,
      joinPolicy: form.joinPolicy,
      maxMembers: form.maxMembers.trim() ? Number(form.maxMembers) : null,
    };

    setSubmitting(true);
    try {
      if (editing) {
        onSaved(await updateClub(editing.id, payload), 'updated');
      } else {
        onSaved(await createClub(payload), 'created');
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiRequestError && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors(err.fieldErrors);
      } else {
        setError(err instanceof Error ? err.message : 'Could not save club.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit club' : 'Create club'}
      description="Clubs are open to students across the institution."
      className="max-w-lg!"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {error && <FormError message={error} />}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField id="club-name" label="Club name" required error={fieldErrors.name}>
            <TextInput
              id="club-name"
              value={form.name}
              hasError={Boolean(fieldErrors.name)}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Coding Club"
              maxLength={80}
            />
          </FormField>
          <FormField id="club-category" label="Category" required error={fieldErrors.category}>
            <Select
              id="club-category"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as ClubCategory }))}
              options={CLUB_CATEGORY_OPTIONS}
            />
          </FormField>
        </div>

        <FormField
          id="club-coordinator"
          label="Faculty coordinator"
          error={fieldErrors.coordinatorId}
        >
          <Select
            id="club-coordinator"
            value={form.coordinatorId}
            onChange={(e) => setForm((f) => ({ ...f, coordinatorId: e.target.value }))}
            options={[
              { value: '', label: 'Unassigned' },
              ...coordinators.map((c) => ({
                value: c.id,
                label: c.role === 'hod' ? `${c.fullName} (HOD)` : c.fullName,
              })),
            ]}
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField id="club-policy" label="Join policy" required>
            <Select
              id="club-policy"
              value={form.joinPolicy}
              onChange={(e) => setForm((f) => ({ ...f, joinPolicy: e.target.value as JoinPolicy }))}
              options={[
                { value: 'approval', label: 'Coordinator approval' },
                { value: 'open', label: 'Open (auto-join)' },
              ]}
            />
          </FormField>
          <FormField id="club-max" label="Max members" error={fieldErrors.maxMembers}>
            <TextInput
              id="club-max"
              type="number"
              inputMode="numeric"
              min={1}
              max={2000}
              value={form.maxMembers}
              hasError={Boolean(fieldErrors.maxMembers)}
              onChange={(e) => setForm((f) => ({ ...f, maxMembers: e.target.value }))}
              placeholder="No limit"
            />
          </FormField>
        </div>

        <FormField id="club-desc" label="Description" error={fieldErrors.description}>
          <TextArea
            id="club-desc"
            value={form.description}
            maxLength={1000}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="What students do in this club"
          />
        </FormField>

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {editing ? 'Save changes' : 'Create club'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
