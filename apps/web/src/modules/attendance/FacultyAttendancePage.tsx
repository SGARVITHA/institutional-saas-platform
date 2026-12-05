import { useState } from 'react';
import { api } from '../../shared/api';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { DataTable } from '../../shared/components/DataTable';
import { EmptyState } from '../../shared/components/EmptyState';
import { PageHeader } from '../../shared/components/PageHeader';
import { inputClass, labelClass } from '../../shared/formStyles';
import { useApi } from '../../shared/useApi';

type Status = 'P' | 'A' | 'OD';
interface Course { id: string; className: string; subjectName: string }
interface Student { id: string; fullName: string }

export function FacultyAttendancePage() {
  const today = new Date().toLocaleDateString('en-CA');
  const courses = useApi<Course[]>('/attendance-courses');
  const [courseId, setCourseId] = useState('');
  const [date, setDate] = useState(today);
  const [period, setPeriod] = useState(1);
  const [marks, setMarks] = useState<Record<string, Status>>({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const students = useApi<Student[]>(courseId ? `/attendance-courses/${courseId}/students` : null);
  const list = students.data ?? [];
  const unmarked = list.filter((s) => !marks[s.id]).length;

  async function submit() {
    if (unmarked) return setMessage(`${unmarked} students have no status.`);
    const count = (v: Status) => list.filter((s) => marks[s.id] === v).length;
    if (!window.confirm(`Submit attendance?\nPresent ${count('P')}, Absent ${count('A')}, On Duty ${count('OD')}`)) return;
    setSaving(true);
    try {
      await api('/attendance-sessions', {
        courseId,
        date,
        period,
        records: list.map((s) => ({ studentId: s.id, status: marks[s.id] })),
      });
      setMessage('Attendance has been submitted successfully.');
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const error = courses.error ?? students.error;
  return (
    <>
      <PageHeader title="Mark Attendance" subtitle="One submission per session." />
      {error && <p role="alert" className="text-[14px] text-text mb-3">{error}</p>}
      {courses.loading && <p className="text-[14px] text-text-2">Loading…</p>}
      {courses.data?.length === 0 && (
        <EmptyState title="No classes" description="No classes have been assigned to your account yet." />
      )}
      {!!courses.data?.length && (
        <Card className="grid gap-3 sm:grid-cols-3 mb-4">
          <label className={labelClass}>
            Class and subject
            <select className={inputClass} value={courseId} onChange={(e) => { setCourseId(e.target.value); setMarks({}); setMessage(''); }}>
              <option value="">Select</option>
              {courses.data.map((c) => (
                <option key={c.id} value={c.id}>{c.className} · {c.subjectName}</option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Date
            <input type="date" className={inputClass} max={today} value={date} onChange={(e) => { setDate(e.target.value); setMessage(''); }} />
          </label>
          <label className={labelClass}>
            Period
            <input type="number" min={1} max={12} className={inputClass} value={period} onChange={(e) => { setPeriod(Number(e.target.value)); setMessage(''); }} />
          </label>
        </Card>
      )}
      {students.loading && <p className="text-[14px] text-text-2">Loading students…</p>}
      {students.data && (
        <>
          <div className="flex flex-wrap gap-2 mb-3">
            <Button variant="secondary" onClick={() => setMarks(Object.fromEntries(list.map((s) => [s.id, 'P' as Status])))}>
              Mark all present
            </Button>
            <Button variant="secondary" onClick={() => setMarks({})}>Clear</Button>
            <Button loading={saving} disabled={!list.length} onClick={submit}>Submit attendance</Button>
          </div>
          <p role="status" className="text-[14px] text-text-2 mb-2">{message || `${unmarked} unmarked`}</p>
          <DataTable
            rows={list}
            getRowKey={(s) => s.id}
            emptyMessage="No students in the selected class."
            columns={[
              { key: 'name', header: 'Student', render: (s) => s.fullName },
              {
                key: 'status',
                header: 'Status',
                render: (s) => (
                  <div className="flex gap-1" role="group" aria-label={`Status for ${s.fullName}`}>
                    {(['P', 'A', 'OD'] as const).map((v) => (
                      <Button key={v} size="sm" aria-pressed={marks[s.id] === v} variant={marks[s.id] === v ? 'primary' : 'secondary'} onClick={() => setMarks((m) => ({ ...m, [s.id]: v }))}>
                        {v}
                      </Button>
                    ))}
                  </div>
                ),
              },
            ]}
          />
        </>
      )}
    </>
  );
}
