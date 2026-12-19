import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock, Pencil, Plus } from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { Breadcrumb } from '../../shared/components/Breadcrumb';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { EmptyState } from '../../shared/components/EmptyState';
import { FormField } from '../../shared/components/FormField';
import { Modal } from '../../shared/components/Modal';
import { PageHeader } from '../../shared/components/PageHeader';
import { SearchInput } from '../../shared/components/SearchInput';
import { Select } from '../../shared/components/Select';
import { Skeleton } from '../../shared/components/Skeleton';
import { Tabs } from '../../shared/components/Tabs';
import { TextInput } from '../../shared/components/TextInput';
import { Toast } from '../../shared/components/Toast';
import { formatDateTime, labelize, statusBadgeVariant, toDateTimeLocal } from './placementHelpers';
import {
  placementsApi,
  type ApplicationRecord,
  type InterviewMode,
  type InterviewRecord,
  type InterviewResult,
} from './placementsApi';

export function InterviewsPage() {
  const [interviews, setInterviews] = useState<InterviewRecord[]>([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [tab, setTab] = useState<'upcoming' | 'completed' | 'all'>('upcoming');
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'soonest' | 'latest' | 'round'>('soonest');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<InterviewRecord | null>(null);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [roundNumber, setRoundNumber] = useState(1);
  const [roundName, setRoundName] = useState('Technical Interview');
  const [mode, setMode] = useState<InterviewMode>('online');
  const [scheduledAt, setScheduledAt] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [locationOrLink, setLocationOrLink] = useState('');
  const [interviewerName, setInterviewerName] = useState('');
  const [result, setResult] = useState<InterviewResult>('scheduled');
  const [score, setScore] = useState('');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ivList, appsList] = await Promise.all([
        placementsApi.listInterviews(),
        placementsApi.listApplications(),
      ]);
      setInterviews(ivList);
      setApplications(appsList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load interviews.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const schedulableApps = useMemo(
    () => applications.filter((a) => a.stage !== 'withdrawn' && a.stage !== 'rejected'),
    [applications]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = interviews.filter((iv) => {
      const currentResult = iv.result ?? 'scheduled';
      if (tab === 'upcoming' && !['scheduled', 'rescheduled'].includes(currentResult)) return false;
      if (tab === 'completed' && ['scheduled', 'rescheduled'].includes(currentResult)) return false;
      if (modeFilter !== 'all' && iv.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        (iv.studentName ?? '').toLowerCase().includes(q) ||
        (iv.rollNumber ?? '').toLowerCase().includes(q) ||
        (iv.companyName ?? '').toLowerCase().includes(q) ||
        iv.roundName.toLowerCase().includes(q) ||
        (iv.interviewerName ?? '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'latest') return b.scheduledAt.localeCompare(a.scheduledAt);
      if (sortBy === 'round') return a.roundNumber - b.roundNumber;
      return a.scheduledAt.localeCompare(b.scheduledAt);
    });
  }, [interviews, tab, modeFilter, search, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page, totalPages]);

  const openScheduleModal = () => {
    setEditing(null);
    setSelectedAppId(schedulableApps[0]?.id ?? '');
    setRoundNumber(1);
    setRoundName('Technical Interview');
    setMode('online');
    setScheduledAt(toDateTimeLocal(new Date(Date.now() + 2 * 86400000).toISOString()));
    setDurationMinutes(45);
    setLocationOrLink('');
    setInterviewerName('');
    setResult('scheduled');
    setScore('');
    setFeedback('');
    setModalOpen(true);
  };

  const openEditModal = (iv: InterviewRecord) => {
    setEditing(iv);
    setSelectedAppId(iv.applicationId);
    setRoundNumber(iv.roundNumber);
    setRoundName(iv.roundName);
    setMode(iv.mode);
    setScheduledAt(toDateTimeLocal(iv.scheduledAt));
    setDurationMinutes(iv.durationMinutes);
    setLocationOrLink(iv.locationOrLink ?? '');
    setInterviewerName(iv.interviewerName ?? '');
    setResult(iv.result ?? 'scheduled');
    setScore(iv.score !== null ? String(iv.score) : '');
    setFeedback(iv.feedback ?? '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await placementsApi.updateInterview(editing.id, {
          roundNumber,
          roundName: roundName.trim(),
          mode,
          scheduledAt: new Date(scheduledAt).toISOString(),
          durationMinutes,
          locationOrLink: locationOrLink.trim() || null,
          interviewerName: interviewerName.trim() || null,
          result,
          score: score.trim() ? Number(score) : null,
          feedback: feedback.trim() || null,
        });
        setNotice('Interview updated.');
      } else {
        await placementsApi.scheduleInterview(selectedAppId, {
          roundNumber,
          roundName: roundName.trim(),
          mode,
          scheduledAt: new Date(scheduledAt).toISOString(),
          durationMinutes,
          locationOrLink: locationOrLink.trim(),
          interviewerName: interviewerName.trim(),
        });
        setNotice('Interview scheduled.');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save interview.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Placements', href: '/placements' }, { label: 'Interviews' }]} />

      <PageHeader
        title="Interview Schedule"
        subtitle="Coordinate candidate interview rounds, meeting links, scores, and interviewer feedback."
        actions={
          <Button
            variant="primary"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={openScheduleModal}
            disabled={schedulableApps.length === 0}
          >
            Schedule Interview
          </Button>
        }
      />

      {error && <Toast tone="danger" title="Error" description={error} onDismiss={() => setError(null)} />}
      {notice && (
        <Toast tone="success" title="Saved" description={notice} onDismiss={() => setNotice(null)} />
      )}

      <Tabs
        ariaLabel="Interview view"
        activeId={tab}
        onChange={(id) => {
          setTab(id as 'upcoming' | 'completed' | 'all');
          setPage(1);
        }}
        items={[
          { id: 'upcoming', label: 'Upcoming & Active' },
          { id: 'completed', label: 'Completed' },
          { id: 'all', label: 'All Rounds' },
        ]}
      />

      <Card padding="md">
        <div className="flex flex-col md:flex-row gap-3">
          <SearchInput
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            onClear={() => {
              setSearch('');
              setPage(1);
            }}
            placeholder="Search candidate, company, round, or interviewer..."
            className="flex-1"
          />
          <Select
            aria-label="Filter by mode"
            value={modeFilter}
            onChange={(e) => {
              setModeFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Modes' },
              { value: 'online', label: 'Online' },
              { value: 'in_person', label: 'In Person' },
              { value: 'phone', label: 'Phone' },
            ]}
            className="w-full md:w-44"
          />
          <Select
            aria-label="Sort interviews"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as 'soonest' | 'latest' | 'round');
              setPage(1);
            }}
            options={[
              { value: 'soonest', label: 'Earliest Scheduled' },
              { value: 'latest', label: 'Latest Scheduled' },
              { value: 'round', label: 'Round Number' },
            ]}
            className="w-full md:w-44"
          />
        </div>
      </Card>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No interviews found"
          description="Schedule an interview round for a shortlisted or active applicant."
          icon={<CalendarClock className="h-5 w-5" />}
        />
      ) : (
        <div className="space-y-3">
          {paged.map((iv) => (
            <Card key={iv.id} padding="md">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[15px] font-semibold text-text">
                      {iv.studentName ?? 'Candidate'} {iv.rollNumber ? `(${iv.rollNumber})` : ''}
                    </h2>
                    <Badge variant={statusBadgeVariant(iv.result ?? 'scheduled')}>{labelize(iv.result ?? 'scheduled')}</Badge>
                    <Badge variant="neutral">{labelize(iv.mode)}</Badge>
                  </div>
                  <p className="text-[13px] text-text-2">
                    {iv.companyName ?? 'Company'} · {iv.driveTitle ?? 'Drive'} · Round {iv.roundNumber}:{' '}
                    {iv.roundName}
                  </p>
                  <p className="text-[12px] text-text-2 num">
                    {formatDateTime(iv.scheduledAt)} ({iv.durationMinutes} min)
                    {iv.interviewerName ? ` · Interviewer: ${iv.interviewerName}` : ''}
                    {iv.score !== null ? ` · Score: ${iv.score}` : ''}
                  </p>
                  {iv.locationOrLink && (
                    <p className="text-[12px] text-terracotta-600 truncate">{iv.locationOrLink}</p>
                  )}
                  {iv.feedback && <p className="text-[12px] text-text-2">Feedback: {iv.feedback}</p>}
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Pencil className="h-3.5 w-3.5" />}
                  onClick={() => openEditModal(iv)}
                  className="shrink-0 self-start md:self-center"
                >
                  Update / Feedback
                </Button>
              </div>
            </Card>
          ))}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-[13px] text-text-2">
              <span className="num">
                Page {Math.min(page, totalPages)} of {totalPages} ({filtered.length} interviews)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Update Interview — ${editing.studentName ?? ''}` : 'Schedule Interview'}
        className="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editing && (
            <FormField id="iv-app" label="Candidate Application" required>
              <Select
                id="iv-app"
                value={selectedAppId}
                onChange={(e) => setSelectedAppId(e.target.value)}
                options={schedulableApps.map((a) => ({
                  value: a.id,
                  label: `${a.studentName} (${a.companyName ?? 'Co'} — ${a.driveTitle ?? 'Drive'})`,
                }))}
              />
            </FormField>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField id="ivm-num" label="Round Number" required>
              <TextInput
                id="ivm-num"
                type="number"
                min={1}
                value={roundNumber}
                onChange={(e) => setRoundNumber(Number(e.target.value))}
                required
              />
            </FormField>
            <FormField id="ivm-name" label="Round Name" required>
              <TextInput
                id="ivm-name"
                value={roundName}
                onChange={(e) => setRoundName(e.target.value)}
                required
              />
            </FormField>
            <FormField id="ivm-mode" label="Mode" required>
              <Select
                id="ivm-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as InterviewMode)}
                options={[
                  { value: 'online', label: 'Online' },
                  { value: 'in_person', label: 'In Person' },
                  { value: 'phone', label: 'Phone' },
                ]}
              />
            </FormField>
            <FormField id="ivm-dur" label="Duration (Minutes)" required>
              <TextInput
                id="ivm-dur"
                type="number"
                min={10}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                required
              />
            </FormField>
            <FormField id="ivm-at" label="Date & Time" required>
              <TextInput
                id="ivm-at"
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                required
              />
            </FormField>
            <FormField id="ivm-interviewer" label="Interviewer">
              <TextInput
                id="ivm-interviewer"
                value={interviewerName}
                onChange={(e) => setInterviewerName(e.target.value)}
              />
            </FormField>
          </div>

          <FormField id="ivm-link" label="Meeting Link or Location">
            <TextInput
              id="ivm-link"
              value={locationOrLink}
              onChange={(e) => setLocationOrLink(e.target.value)}
            />
          </FormField>

          {editing && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField id="ivm-res" label="Result / Status">
                  <Select
                    id="ivm-res"
                    value={result}
                    onChange={(e) => setResult(e.target.value as InterviewResult)}
                    options={[
                      { value: 'scheduled', label: 'Scheduled' },
                      { value: 'passed', label: 'Passed' },
                      { value: 'failed', label: 'Failed' },
                      { value: 'no_show', label: 'No Show' },
                      { value: 'rescheduled', label: 'Rescheduled' },
                    ]}
                  />
                </FormField>
                <FormField id="ivm-score" label="Score (0 - 100)">
                  <TextInput
                    id="ivm-score"
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                  />
                </FormField>
              </div>
              <FormField id="ivm-fb" label="Interviewer Feedback">
                <textarea
                  id="ivm-fb"
                  rows={2}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  className="w-full rounded-(--radius-control) border border-input-border bg-surface p-3 text-[14px] text-text"
                />
              </FormField>
            </>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {editing ? 'Update Interview' : 'Schedule'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
