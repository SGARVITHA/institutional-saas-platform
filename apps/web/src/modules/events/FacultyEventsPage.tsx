import { useState, type FormEvent } from 'react';
import { api } from '../../shared/api';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { DataTable } from '../../shared/components/DataTable';
import { EmptyState } from '../../shared/components/EmptyState';
import { PageHeader } from '../../shared/components/PageHeader';
import { inputClass, labelClass } from '../../shared/formStyles';
import { useApi } from '../../shared/useApi';
import { formatDate, type CampusEvent } from './types';

interface Registration { code: string; fullName: string; checkedInAt: string | null }

const FIELDS = [
  ['title', 'Title', 'text'],
  ['venue', 'Venue', 'text'],
  ['startsAt', 'Starts', 'datetime-local'],
  ['endsAt', 'Ends', 'datetime-local'],
  ['registrationClosesAt', 'Registration closes', 'datetime-local'],
  ['capacity', 'Capacity (optional)', 'number'],
] as const;

export function FacultyEventsPage() {
  const events = useApi<CampusEvent[]>('/events');
  const [selected, setSelected] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const regs = useApi<Registration[]>(selected ? `/events/${selected}/registrations` : null);
  const mine = events.data?.filter((e) => e.canManage) ?? [];

  async function run(action: () => Promise<unknown>, done: string) {
    try {
      await action();
      setMessage(done);
      events.reload();
      regs.reload();
      return true;
    } catch (e) {
      setMessage((e as Error).message);
      return false;
    }
  }

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const iso = (v: string) => new Date(v).toISOString();
    const ok = await run(
      () =>
        api('/events', {
          title: f.title,
          venue: f.venue,
          description: f.description,
          startsAt: iso(f.startsAt),
          endsAt: iso(f.endsAt),
          registrationClosesAt: iso(f.registrationClosesAt),
          capacity: f.capacity ? Number(f.capacity) : null,
        }),
      'Draft saved.'
    );
    if (ok) form.reset();
  }

  const checkIn = (value: string) => run(() => api(`/events/${selected}/check-ins`, { code: value }), 'Checked in.');

  return (
    <>
      <PageHeader title="Events" subtitle="Create, publish and check in participants." />
      <p role="status" className="text-[14px] text-text mb-2">{message || events.error || regs.error}</p>
      <Card className="mb-4">
        <form onSubmit={create} className="grid gap-3 sm:grid-cols-2">
          {FIELDS.map(([name, label, type]) => (
            <label key={name} className={labelClass}>
              {label}
              <input name={name} type={type} min={type === 'number' ? 1 : undefined} required={name !== 'capacity' && name !== 'venue'} className={inputClass} />
            </label>
          ))}
          <label className={`${labelClass} sm:col-span-2`}>
            Description
            <textarea name="description" rows={3} className={inputClass} />
          </label>
          <Button type="submit">Save draft</Button>
        </form>
      </Card>
      {events.loading && <p className="text-[14px] text-text-2">Loading…</p>}
      {events.data && mine.length === 0 && <EmptyState title="No events" description="You haven't created any events yet." />}
      {mine.length > 0 && (
        <DataTable
          rows={mine}
          getRowKey={(e) => e.id}
          columns={[
            { key: 't', header: 'Event', render: (e) => e.title },
            { key: 'd', header: 'Date', render: (e) => formatDate(e.startsAt) },
            { key: 's', header: 'Status', render: (e) => e.status },
            {
              key: 'a',
              header: 'Action',
              render: (e) =>
                e.status === 'draft' ? (
                  <Button size="sm" onClick={() => run(() => api(`/events/${e.id}/publish`, undefined, 'POST'), 'Event published.')}>Publish</Button>
                ) : (
                  <Button size="sm" variant="secondary" onClick={() => setSelected(e.id)}>Registrations</Button>
                ),
            },
          ]}
        />
      )}
      {selected && (
        <section className="mt-6">
          <form
            className="flex flex-wrap items-end gap-2 mb-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await checkIn(code.trim())) setCode('');
            }}
          >
            <label className={labelClass}>
              Check-in code
              <input className={inputClass} value={code} onChange={(e) => setCode(e.target.value)} required />
            </label>
            <Button type="submit">Check in</Button>
          </form>
          <DataTable
            rows={regs.data ?? []}
            getRowKey={(r) => r.code}
            emptyMessage={regs.loading ? 'Loading…' : 'No registrations yet.'}
            columns={[
              { key: 'n', header: 'Participant', render: (r) => r.fullName },
              {
                key: 'c',
                header: 'Check-in',
                render: (r) =>
                  r.checkedInAt ? formatDate(r.checkedInAt) : <Button size="sm" onClick={() => checkIn(r.code)}>Mark checked in</Button>,
              },
            ]}
          />
        </section>
      )}
    </>
  );
}
