import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Button } from '../../../shared/components/Button';
import { Checkbox } from '../../../shared/components/Checkbox';
import { FormField } from '../../../shared/components/FormField';
import { Modal } from '../../../shared/components/Modal';
import { SearchInput } from '../../../shared/components/SearchInput';
import { Select } from '../../../shared/components/Select';
import { TextInput } from '../../../shared/components/TextInput';
import { ASSIGNED_TYPE_OPTIONS, localTodayIso } from '../format';
import {
  ApiRequestError,
  createAssignedActivity,
  listAssignableStudents,
  type ActivityTarget,
  type AssignedActivityType,
  type Club,
} from '../studentActivitiesApi';
import { FormError, ListSkeleton, TextArea } from './ui';

export interface AssignActivityModalProps {
  open: boolean;
  /** Clubs the current user is allowed to target (coordinated clubs for faculty, all active clubs for HOD/admin). */
  eligibleClubs: Club[];
  onClose: () => void;
  onCreated: (res: { activityId: string; assignedCount: number }) => void;
}

export function AssignActivityModal({
  open,
  eligibleClubs,
  onClose,
  onCreated,
}: AssignActivityModalProps) {
  const today = localTodayIso();
  const [title, setTitle] = useState('');
  const [activityType, setActivityType] = useState<AssignedActivityType>('workshop');
  const [activityDate, setActivityDate] = useState(today);
  const [dueDate, setDueDate] = useState('');
  const [maxHours, setMaxHours] = useState('');
  const [clubId, setClubId] = useState('');
  const [description, setDescription] = useState('');

  const [targetType, setTargetType] = useState<'students' | 'club' | 'all'>('students');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [targetClubId, setTargetClubId] = useState('');

  const [students, setStudents] = useState<Array<{ id: string; fullName: string }>>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    const t = localTodayIso();
    setTitle('');
    setActivityType('workshop');
    setActivityDate(t);
    setDueDate('');
    setMaxHours('');
    setClubId('');
    setDescription('');
    setTargetType('students');
    setSelectedStudentIds([]);
    setTargetClubId(eligibleClubs[0]?.id ?? '');
    setStudentSearch('');
    setError(null);
    setFieldErrors({});

    setStudentsLoading(true);
    listAssignableStudents()
      .then(setStudents)
      .catch(() => setStudents([]))
      .finally(() => setStudentsLoading(false));
  }, [open, eligibleClubs]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => s.fullName.toLowerCase().includes(q));
  }, [students, studentSearch]);

  const selectedClubObj = useMemo(
    () => eligibleClubs.find((c) => c.id === targetClubId) ?? null,
    [eligibleClubs, targetClubId]
  );

  const estimatedCount =
    targetType === 'students'
      ? selectedStudentIds.length
      : targetType === 'club'
        ? (selectedClubObj?.activeCount ?? 0)
        : students.length;

  function toggleStudent(id: string) {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const errs: Record<string, string> = {};
    if (title.trim().length < 3) errs.title = 'Title must be at least 3 characters.';
    if (!activityDate) errs.activityDate = 'Choose an activity date.';
    if (dueDate && dueDate < activityDate) {
      errs.dueDate = 'Due date cannot be before the activity date.';
    }
    if (maxHours.trim() !== '') {
      const h = Number(maxHours);
      if (Number.isNaN(h) || h < 0 || h > 500) errs.maxHours = 'Enter hours between 0 and 500.';
    }
    if (targetType === 'students' && selectedStudentIds.length === 0) {
      errs.target = 'Select at least one student.';
    }
    if (targetType === 'club' && !targetClubId) {
      errs.target = 'Choose a club.';
    }

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const target: ActivityTarget =
      targetType === 'students'
        ? { type: 'students', studentIds: selectedStudentIds }
        : targetType === 'club'
          ? { type: 'club', clubId: targetClubId }
          : { type: 'all' };

    setSubmitting(true);
    try {
      const res = await createAssignedActivity({
        title: title.trim(),
        activityType,
        description: description.trim() || null,
        activityDate,
        dueDate: dueDate || null,
        maxHours: maxHours.trim() ? Number(maxHours) : null,
        clubId: targetType === 'club' ? targetClubId : clubId || null,
        target,
      });
      onCreated(res);
      onClose();
    } catch (err) {
      if (err instanceof ApiRequestError && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors(err.fieldErrors);
      } else {
        setError(err instanceof Error ? err.message : 'Could not assign activity.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Assign activity"
      description="Create an activity for students to complete and report back on."
      className="max-w-2xl!"
    >
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 max-h-[75vh] overflow-y-auto pr-1"
        noValidate
      >
        {error && <FormError message={error} />}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormField
            id="aa-title"
            label="Title"
            required
            error={fieldErrors.title}
            className="sm:col-span-2"
          >
            <TextInput
              id="aa-title"
              value={title}
              hasError={Boolean(fieldErrors.title)}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Hackathon internal round"
              maxLength={120}
            />
          </FormField>
          <FormField id="aa-type" label="Activity type" required>
            <Select
              id="aa-type"
              value={activityType}
              onChange={(e) => setActivityType(e.target.value as AssignedActivityType)}
              options={ASSIGNED_TYPE_OPTIONS}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormField id="aa-date" label="Activity date" required error={fieldErrors.activityDate}>
            <TextInput
              id="aa-date"
              type="date"
              value={activityDate}
              hasError={Boolean(fieldErrors.activityDate)}
              onChange={(e) => {
                setActivityDate(e.target.value);
                if (dueDate && dueDate < e.target.value) setDueDate(e.target.value);
              }}
            />
          </FormField>
          <FormField id="aa-due" label="Due date (optional)" error={fieldErrors.dueDate}>
            <TextInput
              id="aa-due"
              type="date"
              min={activityDate}
              value={dueDate}
              hasError={Boolean(fieldErrors.dueDate)}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </FormField>
          <FormField id="aa-hours" label="Max hours" error={fieldErrors.maxHours}>
            <TextInput
              id="aa-hours"
              type="number"
              inputMode="decimal"
              step="0.5"
              min={0}
              max={500}
              value={maxHours}
              hasError={Boolean(fieldErrors.maxHours)}
              onChange={(e) => setMaxHours(e.target.value)}
              placeholder="e.g. 4"
            />
          </FormField>
        </div>

        {targetType !== 'club' && eligibleClubs.length > 0 && (
          <FormField id="aa-club" label="Link to club (optional)">
            <Select
              id="aa-club"
              value={clubId}
              onChange={(e) => setClubId(e.target.value)}
              options={[
                { value: '', label: 'Not linked to a club' },
                ...eligibleClubs.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </FormField>
        )}

        <FormField id="aa-desc" label="Instructions / description">
          <TextArea
            id="aa-desc"
            value={description}
            maxLength={1000}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What students should do or submit"
          />
        </FormField>

        <div className="space-y-3 rounded-(--radius-control) border border-border bg-surface-2 p-4">
          <FormField id="aa-target" label="Assign to" required error={fieldErrors.target}>
            <Select
              id="aa-target"
              value={targetType}
              onChange={(e) => setTargetType(e.target.value as 'students' | 'club' | 'all')}
              options={[
                { value: 'students', label: 'Selected students' },
                ...(eligibleClubs.length > 0
                  ? [{ value: 'club', label: 'Members of a club' }]
                  : []),
                { value: 'all', label: 'All active students' },
              ]}
            />
          </FormField>

          {targetType === 'students' && (
            <div className="space-y-2">
              <SearchInput
                aria-label="Filter students"
                placeholder="Search students by name"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                onClear={() => setStudentSearch('')}
              />
              {studentsLoading ? (
                <ListSkeleton rows={3} />
              ) : filteredStudents.length === 0 ? (
                <p className="text-[13px] text-text-2 py-2">No matching students found.</p>
              ) : (
                <div className="max-h-44 overflow-y-auto rounded-(--radius-control) border border-border bg-surface p-2 space-y-1">
                  {filteredStudents.map((s) => (
                    <div key={s.id} className="px-1 py-1 rounded hover:bg-ivory">
                      <Checkbox
                        id={`stu-pick-${s.id}`}
                        label={s.fullName}
                        checked={selectedStudentIds.includes(s.id)}
                        onChange={() => toggleStudent(s.id)}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {targetType === 'club' && (
            <FormField id="aa-target-club" label="Club" required>
              <Select
                id="aa-target-club"
                value={targetClubId}
                onChange={(e) => setTargetClubId(e.target.value)}
                options={eligibleClubs.map((c) => ({
                  value: c.id,
                  label: `${c.name} (${c.activeCount} active)`,
                }))}
              />
            </FormField>
          )}

          <p className="text-[13px] font-medium text-text num" aria-live="polite">
            Will assign to {estimatedCount} {estimatedCount === 1 ? 'student' : 'students'}.
          </p>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting} disabled={estimatedCount === 0}>
            Assign to {estimatedCount} {estimatedCount === 1 ? 'student' : 'students'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
