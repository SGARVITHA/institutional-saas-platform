import { useState } from 'react';
import { api } from '../../shared/api';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { EmptyState } from '../../shared/components/EmptyState';
import { PageHeader } from '../../shared/components/PageHeader';
import { useApi } from '../../shared/useApi';
import { formatDate, type CampusEvent } from './types';

export function StudentEventsPage() {
  const { data, error, loading, reload } = useApi<CampusEvent[]>('/events');
  const [message, setMessage] = useState('');
  const [now] = useState(() => Date.now());

  async function register(id: string) {
    try {
      await api(`/events/${id}/registrations`, undefined, 'POST');
      setMessage('Registration successful.');
      reload();
    } catch (e) {
      setMessage((e as Error).message);
    }
  }

  return (
    <>
      <PageHeader title="Events" subtitle="Discover and register." />
      {loading && <p className="text-[14px] text-text-2">Loading…</p>}
      {error && <p role="alert" className="text-[14px] text-text">{error}</p>}
      <p role="status" className="text-[14px] text-text mb-2">{message}</p>
      {data?.length === 0 && <EmptyState title="No events" description="No events have been published yet." />}
      <div className="grid gap-4 md:grid-cols-2">
        {data?.map((e) => {
          const closed = Date.parse(e.registrationClosesAt) < now;
          return (
            <Card key={e.id} className="flex flex-col gap-2">
              <h2 className="text-[16px] font-semibold text-text">{e.title}</h2>
              <p className="text-[14px] text-text-2 whitespace-pre-wrap">{e.description}</p>
              <p className="text-[14px] text-text">{formatDate(e.startsAt)} · {e.venue}</p>
              <p className="text-[12px] text-text-2">Registration closes {formatDate(e.registrationClosesAt)}</p>
              {e.registration ? (
                <p className="text-[14px] text-text break-all">
                  {e.registration.checkedInAt ? 'Checked in' : `Registered. Check-in code: ${e.registration.code}`}
                </p>
              ) : (
                <Button disabled={closed} onClick={() => register(e.id)}>
                  {closed ? 'Registration closed' : 'Register'}
                </Button>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}
