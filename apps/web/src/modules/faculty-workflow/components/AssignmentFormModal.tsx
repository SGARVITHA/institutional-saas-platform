import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../../shared/components/Button';
import { FormField } from '../../../shared/components/FormField';
import { Modal } from '../../../shared/components/Modal';
import { Select } from '../../../shared/components/Select';
import { TextInput } from '../../../shared/components/TextInput';
import {
  ApiRequestError,
  createCourseAssignment,
  updateCourseAssignment,
  type CourseAssignment,
  type TeachingStaffMember,
} from '../facultyWorkflowApi';
import { currentAcademicTerm } from '../format';
import { FormError } from './ui';

export interface AssignmentFormModalProps {
  open: boolean;
  /** When set, the form edits this assignment. */
  editing: CourseAssignment | null;
  staff: TeachingStaffMember[];
  defaultFacultyId?: string;
  onClose: () => void;
  onSaved: (a: CourseAssignment, mode: 'created' | 'updated') => void;
}

interface FormState {
  facultyId: string;
  courseCode: string;
  courseTitle: string;
  section: string;
  academicTerm: string;
  semester: string;
  weeklyHours: string;
  notes: string;
}

function emptyForm(facultyId = ''): FormState {
  return {
    facultyId,
    courseCode: '',
    courseTitle: '',
    section: 'A',
    academicTerm: currentAcademicTerm(),
    semester: '',
    weeklyHours: '3',
    notes: '',
  };
}

const SEMESTER_OPTIONS = [
  { value: '', label: 'Not set' },
  ...Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: `Semester ${i + 1}` })),
];

export function AssignmentFormModal({
  open,
  editing,
  staff,
  defaultFacultyId,
  onClose,
  onSaved,
}: AssignmentFormModalProps) {
  const [form, setForm] = useState<FormState>(emptyForm());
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
            facultyId: editing.facultyId,
            courseCode: editing.courseCode,
            courseTitle: editing.courseTitle,
            section: editing.section,
            academicTerm: editing.academicTerm,
            semester: editing.semester ? String(editing.semester) : '',
            weeklyHours: String(editing.weeklyHours),
            notes: editing.notes ?? '',
          }
        : emptyForm(defaultFacultyId ?? '')
    );
  }, [open, editing, defaultFacultyId]);

  const set = (key: keyof FormState) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  function validate(): Record<string, string> {
    const errs: Record<string, string> = {};
    if (!form.facultyId) errs.facultyId = 'Choose a faculty member.';
    if (!editing && !/^[A-Za-z0-9][A-Za-z0-9 -]{1,19}$/.test(form.courseCode.trim())) {
      errs.courseCode = 'Course code: 2 to 20 letters, digits, spaces or hyphens.';
    }
    if (form.courseTitle.trim().length < 2) errs.courseTitle = 'Course title is required.';
    if (!form.section.trim()) errs.section = 'Section is required.';
    if (form.academicTerm.trim().length < 4) errs.academicTerm = 'Academic term is required.';
    const hours = Number(form.weeklyHours);
    if (!Number.isInteger(hours) || hours < 1 || hours > 30) {
      errs.weeklyHours = 'Enter whole hours between 1 and 30.';
    }
    return errs;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    const errs = validate();
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const payload = {
      facultyId: form.facultyId,
      courseTitle: form.courseTitle.trim(),
      section: form.section.trim(),
      academicTerm: form.academicTerm.trim(),
      semester: form.semester ? Number(form.semester) : null,
      weeklyHours: Number(form.weeklyHours),
      notes: form.notes.trim() || null,
    };

    setSubmitting(true);
    try {
      if (editing) {
        onSaved(await updateCourseAssignment(editing.id, payload), 'updated');
      } else {
        onSaved(
          await createCourseAssignment({ ...payload, courseCode: form.courseCode.trim() }),
          'created'
        );
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiRequestError && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors(err.fieldErrors);
      } else {
        setError(err instanceof Error ? err.message : 'Could not save the assignment.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  const staffOptions = [
    { value: '', label: 'Choose faculty member' },
    ...staff.map((s) => ({
      value: s.id,
      label: s.role === 'hod' ? `${s.fullName} (HOD)` : s.fullName,
    })),
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit course assignment' : 'Assign a course'}
      description={
        editing
          ? `${editing.courseCode} · Section ${editing.section}. The course code cannot be changed; remove and re-add instead.`
          : 'One faculty member per course section per term.'
      }
      className="max-w-lg!"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {error && <FormError message={error} />}

        <FormField id="ca-faculty" label="Faculty member" required error={fieldErrors.facultyId}>
          <Select
            id="ca-faculty"
            value={form.facultyId}
            hasError={Boolean(fieldErrors.facultyId)}
            onChange={(e) => set('facultyId')(e.target.value)}
            options={staffOptions}
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormField id="ca-code" label="Course code" required error={fieldErrors.courseCode}>
            <TextInput
              id="ca-code"
              value={form.courseCode}
              disabled={Boolean(editing)}
              hasError={Boolean(fieldErrors.courseCode)}
              onChange={(e) => set('courseCode')(e.target.value.toUpperCase())}
              placeholder="CS301"
              maxLength={20}
            />
          </FormField>
          <FormField
            id="ca-title"
            label="Course title"
            required
            error={fieldErrors.courseTitle}
            className="sm:col-span-2"
          >
            <TextInput
              id="ca-title"
              value={form.courseTitle}
              hasError={Boolean(fieldErrors.courseTitle)}
              onChange={(e) => set('courseTitle')(e.target.value)}
              placeholder="Data Structures"
              maxLength={120}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <FormField id="ca-section" label="Section" required error={fieldErrors.section}>
            <TextInput
              id="ca-section"
              value={form.section}
              hasError={Boolean(fieldErrors.section)}
              onChange={(e) => set('section')(e.target.value.toUpperCase())}
              maxLength={20}
            />
          </FormField>
          <FormField
            id="ca-term"
            label="Academic term"
            required
            error={fieldErrors.academicTerm}
            className="col-span-1 sm:col-span-2"
          >
            <TextInput
              id="ca-term"
              value={form.academicTerm}
              hasError={Boolean(fieldErrors.academicTerm)}
              onChange={(e) => set('academicTerm')(e.target.value)}
              placeholder="2026-27 Odd"
              maxLength={30}
            />
          </FormField>
          <FormField id="ca-hours" label="Hours / week" required error={fieldErrors.weeklyHours}>
            <TextInput
              id="ca-hours"
              type="number"
              inputMode="numeric"
              min={1}
              max={30}
              value={form.weeklyHours}
              hasError={Boolean(fieldErrors.weeklyHours)}
              onChange={(e) => set('weeklyHours')(e.target.value)}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormField id="ca-semester" label="Semester" error={fieldErrors.semester}>
            <Select
              id="ca-semester"
              value={form.semester}
              onChange={(e) => set('semester')(e.target.value)}
              options={SEMESTER_OPTIONS}
            />
          </FormField>
          <FormField
            id="ca-notes"
            label="Notes"
            error={fieldErrors.notes}
            className="sm:col-span-2"
          >
            <TextInput
              id="ca-notes"
              value={form.notes}
              onChange={(e) => set('notes')(e.target.value)}
              placeholder="Optional, e.g. shared lab with section B"
              maxLength={500}
            />
          </FormField>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {editing ? 'Save changes' : 'Assign course'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
