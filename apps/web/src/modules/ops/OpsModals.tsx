import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { Button } from '../../shared/components/Button';
import { Modal } from '../../shared/components/Modal';
import { opsApi } from './opsApi';
import {
  COORDINATOR_OPTIONS,
  HOD_OPTIONS,
  STUDENT_OPTIONS,
  type Batch,
  type ClubCategory,
  type Department,
  type Program,
} from './opsTypes';

export function CreateDepartmentModal({
  open,
  onClose,
  accessToken,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  accessToken: string;
  onCreated: () => void;
}) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [hodUserId, setHodUserId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await opsApi.createDepartment(accessToken, {
        name: name.trim(),
        code: code.trim().toUpperCase(),
        hod_user_id: hodUserId || null,
      });
      setName('');
      setCode('');
      setHodUserId('');
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create department');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Department"
      description="Add an academic department to your institution."
      className="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-(--radius-control) border border-danger/40 bg-champagne-100 px-3 py-2 text-[12px] text-danger">
            {error}
          </div>
        )}
        <div>
          <label className="mb-1 block text-[12px] font-medium text-text-2">
            Department Name
          </label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Robotics and Automation"
            className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-text-2">
              Department Code
            </label>
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. R&A"
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] uppercase text-text focus:border-terracotta-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-text-2">
              Assigned HOD (optional)
            </label>
            <select
              value={hodUserId}
              onChange={(e) => setHodUserId(e.target.value)}
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
            >
              <option value="">Unassigned</option>
              {HOD_OPTIONS.map(([id, info]) => (
                <option key={id} value={id}>
                  {info.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving...' : 'Create Department'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function CreateBatchModal({
  open,
  onClose,
  accessToken,
  programs,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  accessToken: string;
  programs: Program[];
  onCreated: () => void;
}) {
  const [programId, setProgramId] = useState(programs[0]?.id ?? '');
  const [name, setName] = useState('');
  const [academicYear, setAcademicYear] = useState('2024-2028');
  const [semester, setSemester] = useState(6);
  const [section, setSection] = useState('C');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await opsApi.createBatch(accessToken, {
        program_id: programId || programs[0]?.id,
        name: name.trim(),
        academic_year: academicYear.trim(),
        semester: Number(semester),
        section: section.trim().toUpperCase(),
      });
      setName('');
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create batch');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Batch"
      description="Define a cohort section under an academic program."
      className="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-(--radius-control) border border-danger/40 bg-champagne-100 px-3 py-2 text-[12px] text-danger">
            {error}
          </div>
        )}
        <div>
          <label className="mb-1 block text-[12px] font-medium text-text-2">Program</label>
          <select
            required
            value={programId || programs[0]?.id || ''}
            onChange={(e) => setProgramId(e.target.value)}
            className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
          >
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[12px] font-medium text-text-2">Batch Name</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. CSE 2024-2028 Sem 6 - Section C"
            className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-text-2">
              Academic Year
            </label>
            <input
              required
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="num w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-text-2">Semester</label>
            <input
              required
              type="number"
              min={1}
              max={12}
              value={semester}
              onChange={(e) => setSemester(Number(e.target.value))}
              className="num w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-text-2">Section</label>
            <input
              required
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] uppercase text-text focus:border-terracotta-600 focus:outline-none"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving...' : 'Create Batch'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function CreateCourseModal({
  open,
  onClose,
  accessToken,
  departments,
  scopedDepartmentId,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  accessToken: string;
  departments: Department[];
  scopedDepartmentId?: string;
  onCreated: () => void;
}) {
  const defaultDept = scopedDepartmentId ?? departments[0]?.id ?? '';
  const [departmentId, setDepartmentId] = useState(defaultDept);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [semester, setSemester] = useState(6);
  const [credits, setCredits] = useState(3);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await opsApi.createCourse(accessToken, {
        department_id: departmentId || defaultDept,
        code: code.trim().toUpperCase(),
        title: title.trim(),
        semester: Number(semester),
        credits: Number(credits),
      });
      setCode('');
      setTitle('');
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create course');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Course"
      description="Register a curriculum course under a department."
      className="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-(--radius-control) border border-danger/40 bg-champagne-100 px-3 py-2 text-[12px] text-danger">
            {error}
          </div>
        )}
        <div>
          <label className="mb-1 block text-[12px] font-medium text-text-2">Department</label>
          <select
            required
            value={departmentId || defaultDept}
            onChange={(e) => setDepartmentId(e.target.value)}
            className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
          >
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code} — {d.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-text-2">Course Code</label>
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="CS3605"
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] uppercase text-text focus:border-terracotta-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-text-2">Semester</label>
            <input
              required
              type="number"
              min={1}
              max={12}
              value={semester}
              onChange={(e) => setSemester(Number(e.target.value))}
              className="num w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-text-2">Credits</label>
            <input
              required
              type="number"
              step="0.5"
              min={0.5}
              max={10}
              value={credits}
              onChange={(e) => setCredits(Number(e.target.value))}
              className="num w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-[12px] font-medium text-text-2">Course Title</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Principles of Programming Languages"
            className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving...' : 'Create Course'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function AssignStudentsDrawer({
  open,
  onClose,
  accessToken,
  batches,
  selectedBatchId,
  onAssigned,
}: {
  open: boolean;
  onClose: () => void;
  accessToken: string;
  batches: Batch[];
  selectedBatchId: string;
  onAssigned: () => void;
}) {
  const [batchId, setBatchId] = useState(selectedBatchId || batches[0]?.id || '');
  const [studentUserId, setStudentUserId] = useState(STUDENT_OPTIONS[0]?.[0] ?? '');
  const [rollNumber, setRollNumber] = useState('');
  const [cgpa, setCgpa] = useState('8.75');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const targetBatch = batchId || selectedBatchId || batches[0]?.id;
      await opsApi.assignBatchEnrollments(accessToken, targetBatch, [
        {
          student_user_id: studentUserId,
          roll_number: rollNumber.trim(),
          cgpa: cgpa ? Number(cgpa) : null,
        },
      ]);
      setRollNumber('');
      onAssigned();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign student');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink-900/45"
      role="dialog"
      aria-modal="true"
      aria-label="Assign Students to Batch"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-border bg-surface shadow-(--shadow-card)">
        <div className="flex items-start justify-between border-b border-divider px-6 py-5">
          <div>
            <h2 className="font-display text-2xl font-semibold text-text">
              Assign Students to Batch
            </h2>
            <p className="mt-0.5 text-[13px] text-text-2">
              Map enrolled students into a target semester section.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-(--radius-control) p-1.5 text-text-2 hover:bg-ivory hover:text-text"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-(--radius-control) border border-danger/40 bg-champagne-100 px-3 py-2 text-[12px] text-danger">
                {error}
              </div>
            )}
            <div>
              <label className="mb-1 block text-[12px] font-medium text-text-2">
                Target Batch
              </label>
              <select
                required
                value={batchId || selectedBatchId || batches[0]?.id || ''}
                onChange={(e) => setBatchId(e.target.value)}
                className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
              >
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium text-text-2">Student</label>
              <select
                required
                value={studentUserId}
                onChange={(e) => setStudentUserId(e.target.value)}
                className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
              >
                {STUDENT_OPTIONS.map(([id, info]) => (
                  <option key={id} value={id}>
                    {info.name} ({info.title})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[12px] font-medium text-text-2">
                  Roll Number
                </label>
                <input
                  required
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="111724104099"
                  className="num w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-text-2">CGPA</label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  max={10}
                  value={cgpa}
                  onChange={(e) => setCgpa(e.target.value)}
                  className="num w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Assigning...' : 'Assign Student'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export function CreateClubModal({
  open,
  onClose,
  accessToken,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  accessToken: string;
  onCreated: () => void;
}) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ClubCategory>('Technical');
  const [description, setDescription] = useState('');
  const [coordinatorId, setCoordinatorId] = useState(COORDINATOR_OPTIONS[0]?.[0] ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await opsApi.createClub(accessToken, {
        name: name.trim(),
        category,
        description: description.trim() || null,
        faculty_coordinator_id: coordinatorId || null,
      });
      setName('');
      setDescription('');
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create club');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Student Club"
      description="Establish a new campus society or student organization."
      className="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-(--radius-control) border border-danger/40 bg-champagne-100 px-3 py-2 text-[12px] text-danger">
            {error}
          </div>
        )}
        <div>
          <label className="mb-1 block text-[12px] font-medium text-text-2">Club Name</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. RMKEC Design & Architecture Guild"
            className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-text-2">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ClubCategory)}
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
            >
              <option value="Technical">Technical</option>
              <option value="Cultural">Cultural</option>
              <option value="Sports">Sports</option>
              <option value="Professional Societies">Professional Societies</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-text-2">
              Faculty Coordinator
            </label>
            <select
              value={coordinatorId}
              onChange={(e) => setCoordinatorId(e.target.value)}
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
            >
              {COORDINATOR_OPTIONS.map(([id, info]) => (
                <option key={id} value={id}>
                  {info.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-[12px] font-medium text-text-2">Description</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Club charter, weekly activities, and mentorship focus..."
            className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Creating...' : 'Create Club'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
