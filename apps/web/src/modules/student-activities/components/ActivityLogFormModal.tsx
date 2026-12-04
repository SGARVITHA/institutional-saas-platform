import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../../shared/components/Button';
import { FormField } from '../../../shared/components/FormField';
import { Modal } from '../../../shared/components/Modal';
import { Select } from '../../../shared/components/Select';
import { TextInput } from '../../../shared/components/TextInput';
import { LOG_CATEGORY_OPTIONS, localTodayIso } from '../format';
import {
  ApiRequestError,
  createActivityEntry,
  updateActivityEntry,
  type ActivityLogEntry,
  type Club,
  type LogCategory,
} from '../studentActivitiesApi';
import { FormError, TextArea } from './ui';

export interface ActivityLogFormModalProps {
  open: boolean;
  editing: ActivityLogEntry | null;
  activeClubs: Club[];
  onClose: () => void;
  onSaved: (entry: ActivityLogEntry, mode: 'created' | 'updated') => void;
}

export function ActivityLogFormModal({
  open,
  editing,
  activeClubs,
  onClose,
  onSaved,
}: ActivityLogFormModalProps) {
  const today = localTodayIso();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<LogCategory>('competition');
  const [activityDate, setActivityDate] = useState(today);
  const [clubId, setClubId] = useState('');
  const [roleOrPosition, setRoleOrPosition] = useState('');
  const [achievement, setAchievement] = useState('');
  const [hours, setHours] = useState('');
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
      setCategory(editing.category);
      setActivityDate(editing.activityDate);
      setClubId(editing.clubId ?? '');
      setRoleOrPosition(editing.roleOrPosition ?? '');
      setAchievement(editing.achievement ?? '');
      setHours(editing.hours !== null ? String(editing.hours) : '');
      setDescription(editing.description ?? '');
    } else {
      setTitle('');
      setCategory('competition');
      setActivityDate(localTodayIso());
      setClubId('');
      setRoleOrPosition('');
      setAchievement('');
      setHours('');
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
    else if (activityDate > localTodayIso()) {
      errs.activityDate = 'Activity date cannot be in the future.';
    }
    if (hours.trim() !== '') {
      const h = Number(hours);
      if (Number.isNaN(h) || h < 0 || h > 500) errs.hours = 'Hours must be between 0 and 500.';
    }
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const payload = {
      title: title.trim(),
      category,
      activityDate,
      clubId: clubId || null,
      roleOrPosition: roleOrPosition.trim() || null,
      achievement: achievement.trim() || null,
      hours: hours.trim() ? Number(hours) : null,
      description: description.trim() || null,
    };

    setSubmitting(true);
    try {
      if (editing) {
        onSaved(await updateActivityEntry(editing.id, payload), 'updated');
      } else {
        onSaved(await createActivityEntry(payload), 'created');
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiRequestError && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors(err.fieldErrors);
      } else {
        setError(err instanceof Error ? err.message : 'Could not save activity entry.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit activity log entry' : 'Add activity log entry'}
      description="Club entries are verified by your club coordinator; other entries by your HOD."
      className="max-w-lg!"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {error && <FormError message={error} />}

        <FormField id="log-title" label="Activity title" required error={fieldErrors.title}>
          <TextInput
            id="log-title"
            value={title}
            hasError={Boolean(fieldErrors.title)}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="National Robotics Hackathon"
            maxLength={120}
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField id="log-category" label="Category" required error={fieldErrors.category}>
            <Select
              id="log-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as LogCategory)}
              options={LOG_CATEGORY_OPTIONS}
            />
          </FormField>
          <FormField id="log-date" label="Activity date" required error={fieldErrors.activityDate}>
            <TextInput
              id="log-date"
              type="date"
              max={today}
              value={activityDate}
              hasError={Boolean(fieldErrors.activityDate)}
              onChange={(e) => setActivityDate(e.target.value)}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField id="log-club" label="Club (optional)" error={fieldErrors.clubId}>
            <Select
              id="log-club"
              value={clubId}
              onChange={(e) => setClubId(e.target.value)}
              options={[
                { value: '', label: 'Outside clubs / none' },
                ...activeClubs.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </FormField>
          <FormField id="log-hours" label="Hours" error={fieldErrors.hours}>
            <TextInput
              id="log-hours"
              type="number"
              inputMode="decimal"
              step="0.5"
              min={0}
              max={500}
              value={hours}
              hasError={Boolean(fieldErrors.hours)}
              onChange={(e) => setHours(e.target.value)}
              placeholder="e.g. 4"
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField id="log-role" label="Role or position" error={fieldErrors.roleOrPosition}>
            <TextInput
              id="log-role"
              value={roleOrPosition}
              onChange={(e) => setRoleOrPosition(e.target.value)}
              placeholder="Team Lead, Volunteer"
              maxLength={80}
            />
          </FormField>
          <FormField id="log-achievement" label="Achievement" error={fieldErrors.achievement}>
            <TextInput
              id="log-achievement"
              value={achievement}
              onChange={(e) => setAchievement(e.target.value)}
              placeholder="2nd place, Finalist"
              maxLength={300}
            />
          </FormField>
        </div>

        <FormField id="log-desc" label="Description" error={fieldErrors.description}>
          <TextArea
            id="log-desc"
            value={description}
            maxLength={1000}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What you did or built"
          />
        </FormField>

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {editing ? 'Save changes' : 'Add entry'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
