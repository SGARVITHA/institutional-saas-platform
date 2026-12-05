import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../shared/components/Button';
import { EmptyState } from '../../shared/components/EmptyState';
import { Modal } from '../../shared/components/Modal';
import { Skeleton } from '../../shared/components/Skeleton';
import { useAuth } from '../auth/AuthProvider';
import { opsApi } from './opsApi';
import type { AcademicTerm, Holiday, TermsListResult } from './opsTypes';

const ALL_WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function AcademicCalendarPage() {
  const { session, role } = useAuth();
  const accessToken = session?.access_token ?? '';
  const canAdmin = role === 'institution_admin';

  const [workingDays, setWorkingDays] = useState<string[]>([
    'Mon',
    'Tue',
    'Wed',
    'Thu',
    'Fri',
    'Sat',
  ]);
  const [termsData, setTermsData] = useState<TermsListResult | null>(null);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewYear, setViewYear] = useState(2027);
  const [viewMonth, setViewMonth] = useState(0);

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [holidayTitle, setHolidayTitle] = useState('');
  const [termModalOpen, setTermModalOpen] = useState(false);
  const [newTermName, setNewTermName] = useState('');
  const [newTermStart, setNewTermStart] = useState('2027-07-01');
  const [newTermEnd, setNewTermEnd] = useState('2027-11-30');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const [termsRes, holsRes] = await Promise.all([
        opsApi.listTerms(accessToken),
        opsApi.listHolidays(accessToken),
      ]);
      setTermsData(termsRes);
      setHolidays(holsRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load academic calendar.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function toggleWorkingDay(day: string) {
    if (!canAdmin) return;
    setWorkingDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  }

  async function handleSetActive(termId: string) {
    try {
      await opsApi.activateTerm(accessToken, termId);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to activate term.');
    }
  }

  async function handleCreateTerm(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await opsApi.createTerm(accessToken, {
        name: newTermName.trim(),
        start_date: newTermStart,
        end_date: newTermEnd,
        is_active: false,
      });
      setNewTermName('');
      setTermModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create term.');
    } finally {
      setSubmitting(false);
    }
  }

  const activeTerm: AcademicTerm | null =
    termsData?.active_term ?? termsData?.terms[0] ?? null;

  async function handleAddHoliday(e: FormEvent) {
    e.preventDefault();
    if (!selectedDate || !activeTerm || !holidayTitle.trim()) return;
    try {
      await opsApi.createHoliday(accessToken, {
        term_id: activeTerm.id,
        holiday_date: selectedDate,
        title: holidayTitle.trim(),
      });
      setHolidayTitle('');
      setSelectedDate(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add holiday.');
    }
  }

  async function handleRemoveHoliday(id: string) {
    try {
      await opsApi.deleteHoliday(accessToken, id);
      setSelectedDate(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove holiday.');
    }
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
    setSelectedDate(null);
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
    setSelectedDate(null);
  }

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const holidayByDate = new Map<string, Holiday>();
  for (const h of holidays) {
    holidayByDate.set(h.holiday_date, h);
  }

  const selectedHoliday = selectedDate ? holidayByDate.get(selectedDate) ?? null : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-divider pb-5">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-widest text-text-2">
            Academic Schedule &amp; Institutional Holidays
          </p>
          <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight text-text">
            Academic <span className="italic font-medium">Calendar</span>
          </h1>
        </div>
        {canAdmin && (
          <Button onClick={() => setTermModalOpen(true)}>
            <Plus className="h-4 w-4" />
            New Academic Term
          </Button>
        )}
      </div>

      {error && (
        <div className="rounded-(--radius-card) border border-danger/30 bg-champagne-100 px-4 py-3 text-[14px] text-danger">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-(--radius-card) border border-border bg-ivory px-5 py-3.5">
        <div>
          <h2 className="text-[12px] font-semibold uppercase tracking-wider text-text-2">
            Institution Working Days
          </h2>
          <p className="text-[12px] text-text-2">
            {canAdmin ? 'Toggle active instructional days.' : 'Configured weekly schedule.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {ALL_WEEKDAYS.map((day) => {
            const active = workingDays.includes(day);
            return (
              <button
                key={day}
                type="button"
                disabled={!canAdmin}
                onClick={() => toggleWorkingDay(day)}
                className={[
                  'rounded-(--radius-control) border px-3 py-1.5 text-[12px] font-medium transition-colors',
                  active
                    ? 'border-terracotta-600 bg-terracotta-600 text-nav-text'
                    : 'border-border bg-surface text-text-2',
                  !canAdmin ? 'cursor-default opacity-80' : 'cursor-pointer hover:opacity-90',
                ].join(' ')}
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-(--radius-card) border border-border bg-surface p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-divider pb-3">
            <h2 className="font-display text-2xl font-semibold text-text">Academic Terms</h2>
            <span className="text-[12px] text-text-2">
              Source:{' '}
              <span className="font-medium text-text">
                {termsData?.resolution_source === 'manual_override'
                  ? 'Manual Override'
                  : termsData?.resolution_source === 'date_range'
                    ? 'Auto Date Range'
                    : 'None'}
              </span>
            </span>
          </div>

          {loading ? (
            <div className="mt-4 space-y-3">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : (termsData?.terms ?? []).length === 0 ? (
            <EmptyState
              title="No academic terms"
              description="Create an academic term to track semesters and holidays."
            />
          ) : (
            <div className="mt-4 space-y-3">
              {(termsData?.terms ?? []).map((term) => {
                const isResolvedActive = termsData?.active_term?.id === term.id;
                return (
                  <div
                    key={term.id}
                    className={[
                      'rounded-(--radius-card) border p-4 transition-colors',
                      isResolvedActive
                        ? 'border-terracotta-600/50 bg-ivory'
                        : 'border-border bg-surface',
                    ].join(' ')}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-[14px] font-semibold text-text">{term.name}</h3>
                          {isResolvedActive && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-success/15 px-2 py-0.5 text-[12px] font-semibold text-success">
                              <CheckCircle2 className="h-3 w-3" />
                              Active
                            </span>
                          )}
                        </div>
                        <p className="num mt-1 text-[12px] text-text-2">
                          {term.start_date} → {term.end_date}
                        </p>
                      </div>

                      {canAdmin && !term.is_active && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void handleSetActive(term.id)}
                        >
                          Set Active
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-6 border-t border-divider pt-4">
            <h3 className="text-[12px] font-semibold uppercase tracking-wider text-text-2">
              Marked Holidays ({holidays.length})
            </h3>
            {holidays.length === 0 ? (
              <p className="mt-2 text-[12px] text-text-2">No holidays marked yet.</p>
            ) : (
              <div className="mt-2.5 space-y-2">
                {holidays.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between rounded-(--radius-control) border border-border bg-ivory/60 px-3 py-2 text-[12px]"
                  >
                    <div>
                      <span className="num font-semibold text-terracotta-600">
                        {h.holiday_date}
                      </span>
                      <span className="ml-2 font-medium text-text">{h.title}</span>
                    </div>
                    {canAdmin && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveHoliday(h.id)}
                        className="text-text-2 hover:text-terracotta-600 cursor-pointer"
                        aria-label={`Remove ${h.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="relative rounded-(--radius-card) border border-border bg-surface p-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-divider pb-3">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-terracotta-600" strokeWidth={1.75} />
              <h2 className="font-display text-2xl font-semibold text-text">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              <Button variant="secondary" size="sm" onClick={prevMonth} aria-label="Previous month">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="secondary" size="sm" onClick={nextMonth} aria-label="Next month">
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[12px] font-semibold uppercase tracking-wider text-text-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1.5">
                {d}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1.5">
            {Array.from({ length: firstDayOfMonth }).map((_, idx) => (
              <div key={`empty-${idx}`} className="h-20 rounded-(--radius-control) bg-ivory/35" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const dayNum = idx + 1;
              const iso = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(dayNum)}`;
              const holiday = holidayByDate.get(iso);
              const isSelected = selectedDate === iso;

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => {
                    setSelectedDate(iso);
                    setHolidayTitle(holiday?.title ?? '');
                  }}
                  className={[
                    'flex h-20 flex-col items-start justify-between rounded-(--radius-control) border p-2 text-left transition-colors cursor-pointer',
                    holiday
                      ? 'border-gold bg-champagne-100/70'
                      : 'border-border bg-surface hover:bg-ivory',
                    isSelected ? 'ring-2 ring-terracotta-600' : '',
                  ].join(' ')}
                >
                  <span className="num text-[12px] font-semibold text-text">{dayNum}</span>
                  {holiday && (
                    <span className="line-clamp-2 w-full rounded bg-terracotta-600/15 px-1.5 py-0.5 text-[12px] font-medium text-text">
                      {holiday.title}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {selectedDate && (
            <div className="mt-4 rounded-(--radius-card) border border-champagne-200 bg-ivory p-4">
              <div className="flex items-center justify-between">
                <span className="num text-[12px] font-semibold text-text">
                  Selected Date: {selectedDate}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedDate(null)}
                  className="text-[12px] text-text-2 hover:text-text cursor-pointer"
                >
                  Close
                </button>
              </div>

              {selectedHoliday ? (
                <div className="mt-3 flex items-center justify-between gap-3">
                  <div className="text-[14px] font-medium text-text">
                    Holiday: <span className="text-terracotta-600">{selectedHoliday.title}</span>
                  </div>
                  {canAdmin && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleRemoveHoliday(selectedHoliday.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Unmark Holiday
                    </Button>
                  )}
                </div>
              ) : canAdmin ? (
                <form onSubmit={handleAddHoliday} className="mt-3 flex flex-wrap gap-2">
                  <input
                    required
                    value={holidayTitle}
                    onChange={(e) => setHolidayTitle(e.target.value)}
                    placeholder="Holiday title (e.g. Founders Day)"
                    className="min-w-[200px] flex-1 rounded-(--radius-control) border border-input-border bg-surface px-3 py-1.5 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
                  />
                  <Button type="submit" size="sm">
                    Mark as Holiday
                  </Button>
                </form>
              ) : (
                <p className="mt-2 text-[12px] text-text-2">
                  No holiday scheduled on this date.
                </p>
              )}
            </div>
          )}
        </section>
      </div>

      <Modal
        open={termModalOpen}
        onClose={() => setTermModalOpen(false)}
        title="New Academic Term"
        description="Define a semester date range for automatic or manual activation."
        className="max-w-lg"
      >
        <form onSubmit={handleCreateTerm} className="space-y-4">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-text-2">Term Name</label>
            <input
              required
              value={newTermName}
              onChange={(e) => setNewTermName(e.target.value)}
              placeholder="e.g. Odd Semester 2027-28"
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[12px] font-medium text-text-2">
                Start Date
              </label>
              <input
                required
                type="date"
                value={newTermStart}
                onChange={(e) => setNewTermStart(e.target.value)}
                className="num w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium text-text-2">End Date</label>
              <input
                required
                type="date"
                value={newTermEnd}
                onChange={(e) => setNewTermEnd(e.target.value)}
                className="num w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setTermModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Term'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
