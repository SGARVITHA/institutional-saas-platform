import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../../shared/components/Button';
import { FormField } from '../../../shared/components/FormField';
import { Modal } from '../../../shared/components/Modal';
import { Select } from '../../../shared/components/Select';
import { TextInput } from '../../../shared/components/TextInput';
import { CLUB_ACTIVITY_TYPE_OPTIONS, localTodayIso } from '../format';
import {
  ApiRequestError,
  createClubActivity,
  updateClubActivity,
  type ClubActivity,
  type ClubActivityType,
} from '../studentActivitiesApi';
import { FormError, TextArea } from './ui';

export interface ClubActivityFormModalProps {
  open: boolean;
  clubId: string;
  editing: ClubActivity | null;
  onClose: () => void;
  onSaved: (activity: ClubActivity, mode: 'created' | 'updated') => void;
}

export function ClubActivityFormModal({
  open,
  clubId,
  editing,
  onClose,
  onSaved,
}: ClubActivityFormModalProps) {
  const [title, setTitle] = useState('');
  const [activityType, setActivityType] = useState<ClubActivityType>('workshop');
  const [activityDate, setActivityDate] = useState(localTodayIso());
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setError(null);
    setFieldErrors({});
    if (editing) {
      setTitle(editing.title);
      setActivityType(editing.activityType);
      setActivityDate(editing.activityDate);
      setDescription(editing.description ?? '');
    } else {
      setTitle('');
      setActivityType('workshop');
      setActivityDate(localTodayIso());
      setDescription('');
    }
  }, [open, editing]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    const errs: Record<string, string> = {};
    if (title.trim().length < 3) errs.title = 'Title must be at least 3 characters.';
    if (!activityDate) errs.activityDate = 'Choose a date.';
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const payload = {
      title: title.trim(),
      activityType,
      activityDate,
      description: description.trim() || null,
    };

    setSubmitting(true);
    try {
      if (editing) {
        onSaved(await updateClubActivity(clubId, editing.id, payload), 'updated');
      } else {
        onSaved(await createClubActivity(clubId, payload), 'created');
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiRequestError && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors(err.fieldErrors);
      } else {
        setError(err instanceof Error ? err.message : 'Could not save activity.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit club activity' : 'Post club activity'}
      description="Visible on the club feed for all institution members."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {error && <FormError message={error} />}

        <FormField id="ca-title" label="Title" required error={fieldErrors.title}>
          <TextInput
            id="ca-title"
            value={title}
            hasError={Boolean(fieldErrors.title)}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Dynamic Programming Workshop"
            maxLength={120}
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField id="ca-type" label="Activity type" required>
            <Select
              id="ca-type"
              value={activityType}
              onChange={(e) => setActivityType(e.target.value as ClubActivityType)}
              options={CLUB_ACTIVITY_TYPE_OPTIONS}
            />
          </FormField>
          <FormField id="ca-date" label="Date" required error={fieldErrors.activityDate}>
            <TextInput
              id="ca-date"
              type="date"
              value={activityDate}
              hasError={Boolean(fieldErrors.activityDate)}
              onChange={(e) => setActivityDate(e.target.value)}
            />
          </FormField>
        </div>

        <FormField id="ca-desc" label="Description" error={fieldErrors.description}>
          <TextArea
            id="ca-desc"
            value={description}
            maxLength={1000}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Agenda, venue, or highlights"
          />
        </FormField>

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {editing ? 'Save changes' : 'Post activity'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
