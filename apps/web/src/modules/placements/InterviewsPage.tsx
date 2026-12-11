import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock, CalendarPlus, CheckSquare, Pencil } from 'lucide-react';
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

interface FlattenedInterview {
  interview: InterviewRecord;
  application: ApplicationRecord;
}

export function InterviewsPage() {
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [resultFilter, setResultFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');

  // Schedule / Edit modal
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [editingInterview, setEditingInterview] = useState<FlattenedInterview | null>(null);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [roundNumber, setRoundNumber] = useState(1);
  const [roundName, setRoundName] = useState('Technical Round 1');
  const [mode, setMode] = useState<InterviewMode>('online');
  const [scheduledAt, setScheduledAt] = useState(() =>
    toDateTimeLocal(new Date(Date.now() + 2 * 86400000).toISOString())
  );
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [locationOrLink, setLocationOrLink] = useState('');
  const [interviewerName, setInterviewerName] = useState('');
  const [saving, setSaving] = useState(false);

  // Result modal
  const [scoring, setScoring] = useState<FlattenedInterview | null>(null);
  const [scoreResult, setScoreResult] = useState<InterviewResult>('passed');
  const [scoreValue, setScoreValue] = useState('');
  const [scoreFeedback, setScoreFeedback] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const apps = await placementsApi.listApplications();
      setApplications(apps);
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

  const interviews = useMemo<FlattenedInterview[]>(() => {
    const list: FlattenedInterview[] = [];
    for (const app of applications) {
      for (const interview of app.interviews) {
        list.push({ interview, application: app });
      }
    }
    return list.sort(
      (a, b) =>
        new Date(a.interview.scheduledAt).getTime() - new Date(b.interview.scheduledAt).getTime()
    );
  }, [applications]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return interviews.filter(({ interview, application }) => {
      if (resultFilter !== 'all' && interview.result !== resultFilter) return false;
      if (modeFilter !== 'all' && interview.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        application.studentName.toLowerCase().includes(q) ||
        (application.rollNumber?.toLowerCase().includes(q) ?? false) ||
        (application.companyName?.toLowerCase().includes(q) ?? false) ||
        interview.roundName.toLowerCase().includes(q) ||
        (interview.interviewerName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [interviews, modeFilter, resultFilter, search]);

  const openScheduleModal = () => {
    const first = schedulableApps[0];
    setEditingInterview(null);
    setSelectedAppId(first?.id ?? '');
    setRoundNumber((first?.interviews.length ?? 0) + 1);
    setRoundName(`Round ${(first?.interviews.length ?? 0) + 1} — Technical / HR`);
    setMode('online');
    setScheduledAt(toDateTimeLocal(new Date(Date.now() + 2 * 86400000).toISOString()));
    setDurationMinutes(45);
    setLocationOrLink('');
    setInterviewerName('');
    setScheduleOpen(true);
  };

  const openEditInterviewModal = (item: FlattenedInterview) => {
    setEditingInterview(item);
    setSelectedAppId(item.application.id);
    setRoundNumber(item.interview.roundNumber);
    setRoundName(item.interview.roundName);
    setMode(item.interview.mode);
    setScheduledAt(toDateTimeLocal(item.interview.scheduledAt));
    setDurationMinutes(item.interview.durationMinutes);
    setLocationOrLink(item.interview.locationOrLink ?? '');
    setInterviewerName(item.interview.interviewerName ?? '');
    setScheduleOpen(true);
  };

  const openScoreModal = (item: FlattenedInterview) => {
    setScoring(item);
    setScoreResult(item.interview.result === 'scheduled' ? 'passed' : item.interview.result);
    setScoreValue(item.interview.score !== null ? String(item.interview.score) : '');
    setScoreFeedback(item.interview.feedback ?? '');
  };

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingInterview) {
        await placementsApi.updateInterview(editingInterview.interview.id, {
          roundNumber,
          roundName,
          mode,
          scheduledAt: new Date(scheduledAt).toISOString(),
          durationMinutes,
          locationOrLink: locationOrLink.trim() || null,
          interviewerName: interviewerName.trim() || null,
        });
        setNotice('Interview schedule updated.');
      } else {
        if (!selectedAppId) return;
        await placementsApi.scheduleInterview(selectedAppId, {
          roundNumber,
          roundName,
          mode,
          scheduledAt: new Date(scheduledAt).toISOString(),
          durationMinutes,
          locationOrLink: locationOrLink.trim() || undefined,
          interviewerName: interviewerName.trim() || undefined,
        });
        setNotice('Interview scheduled.');
      }
      setScheduleOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save interview.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveScore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scoring) return;
    setSaving(true);
    try {
      await placementsApi.updateInterview(scoring.interview.id, {
        result: scoreResult,
        score: scoreValue ? Number(scoreValue) : null,
        feedback: scoreFeedback.trim() || undefined,
      });
      setScoring(null);
      setNotice('Interview evaluation updated.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update interview result.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Placements', href: '/placements' }, { label: 'Interviews' }]} />
      <PageHeader
        eyebrow="CampusOps · Placements"
        title="Interviews"
        subtitle="Schedule interview rounds across drives and record interviewer scores, feedback, and outcomes."
        actions={
          <Button onClick={openScheduleModal} disabled={schedulableApps.length === 0}>
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            Schedule Interview
          </Button>
        }
      />

      {error && <Toast tone="danger" title="Error" description={error} onDismiss={() => setError(null)} />}
      {notice && (
        <Toast tone="success" title="Saved" description={notice} onDismiss={() => setNotice(null)} />
      )}

      <Card padding="sm" className="flex flex-col md:flex-row gap-3">
        <div className="flex-1">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search candidate, company, round, or interviewer..."
            aria-label="Search interviews"
          />
        </div>
        <div className="w-full md:w-44">
          <Select
            aria-label="Filter by result"
            value={resultFilter}
            onChange={(e) => setResultFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All results' },
              { value: 'scheduled', label: 'Scheduled' },
              { value: 'passed', label: 'Passed' },
              { value: 'failed', label: 'Failed' },
              { value: 'no_show', label: 'No Show' },
              { value: 'rescheduled', label: 'Rescheduled' },
            ]}
          />
        </div>
        <div className="w-full md:w-40">
          <Select
            aria-label="Filter by mode"
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All modes' },
              { value: 'online', label: 'Online' },
              { value: 'in_person', label: 'In Person' },
              { value: 'phone', label: 'Phone' },
            ]}
          />
        </div>
      </Card>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="h-5 w-5" aria-hidden="true" />}
          title="No interviews found"
          description="Schedule an interview round for any active candidate application."
          action={
            schedulableApps.length > 0 ? (
              <Button onClick={openScheduleModal}>Schedule Interview</Button>
            ) : undefined
          }
        />
      ) : (
        <Card padding="none">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[14px]">
              <thead className="bg-surface-2 border-b border-border text-[12px] font-medium text-text-2">
                <tr>
                  <th className="px-4 py-3">Candidate</th>
                  <th className="px-4 py-3">Company & Round</th>
                  <th className="px-4 py-3">Schedule & Mode</th>
                  <th className="px-4 py-3">Score & Feedback</th>
                  <th className="px-4 py-3">Result</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map(({ interview, application }) => (
                  <tr key={interview.id} className="bg-surface">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-text">{application.studentName}</p>
                      <p className="text-[12px] text-text-2 num">
                        {application.rollNumber || '—'} · {application.department || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-text">
                        Round {interview.roundNumber}: {interview.roundName}
                      </p>
                      <p className="text-[12px] text-text-2">
                        {application.companyName} · {application.roleTitle}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-[12px] text-text-2 num">
                      <p className="font-medium text-text">{formatDateTime(interview.scheduledAt)}</p>
                      <p>
                        {labelize(interview.mode)} · {interview.durationMinutes} min ·{' '}
                        {interview.interviewerName || 'Panel TBD'}
                      </p>
                      {interview.locationOrLink && (
                        <p className="truncate max-w-56">{interview.locationOrLink}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-[12px] text-text-2 max-w-60">
                      {interview.score !== null && (
                        <p className="font-semibold text-text num">Score: {interview.score}/100</p>
                      )}
                      <p className="line-clamp-2">{interview.feedback || '—'}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={statusBadgeVariant(interview.result)}>
                        {labelize(interview.result)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openEditInterviewModal({ interview, application })}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Reschedule
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openScoreModal({ interview, application })}
                        >
                          <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                          Evaluate
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Schedule / Reschedule Modal */}
      <Modal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        title={
          editingInterview
            ? `Reschedule — ${editingInterview.application.studentName}`
            : 'Schedule Interview Round'
        }
        className="max-w-lg"
      >
        <form onSubmit={(e) => void handleSchedule(e)} className="space-y-3">
          {!editingInterview && (
            <FormField id="ivp-app" label="Candidate Application" required>
              <Select
                id="ivp-app"
                value={selectedAppId}
                onChange={(e) => {
                  const app = schedulableApps.find((a) => a.id === e.target.value);
                  setSelectedAppId(e.target.value);
                  const nextRound = (app?.interviews.length ?? 0) + 1;
                  setRoundNumber(nextRound);
                  setRoundName(`Round ${nextRound} — Technical / HR`);
                }}
                options={schedulableApps.map((a) => ({
                  value: a.id,
                  label: `${a.studentName} (${a.companyName ?? ''} — ${a.roleTitle ?? ''})`,
                }))}
              />
            </FormField>
          )}
          <div className="grid grid-cols-2 gap-3">
            <FormField id="ivp-num" label="Round #" required>
              <TextInput
                id="ivp-num"
                type="number"
                min="1"
                required
                value={roundNumber}
                onChange={(e) => setRoundNumber(Math.max(1, Number(e.target.value)))}
              />
            </FormField>
            <FormField id="ivp-mode" label="Mode">
              <Select
                id="ivp-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as InterviewMode)}
                options={[
                  { value: 'online', label: 'Online' },
                  { value: 'in_person', label: 'In Person' },
                  { value: 'phone', label: 'Phone' },
                ]}
              />
            </FormField>
          </div>
          <FormField id="ivp-name" label="Round Name" required>
            <TextInput
              id="ivp-name"
              required
              value={roundName}
              onChange={(e) => setRoundName(e.target.value)}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField id="ivp-at" label="Scheduled At" required>
              <TextInput
                id="ivp-at"
                type="datetime-local"
                required
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
              />
            </FormField>
            <FormField id="ivp-dur" label="Duration (mins)" required>
              <TextInput
                id="ivp-dur"
                type="number"
                min="10"
                required
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Math.max(10, Number(e.target.value)))}
              />
            </FormField>
          </div>
          <FormField id="ivp-loc" label="Meeting Link or Room">
            <TextInput
              id="ivp-loc"
              value={locationOrLink}
              onChange={(e) => setLocationOrLink(e.target.value)}
            />
          </FormField>
          <FormField id="ivp-interviewer" label="Interviewer">
            <TextInput
              id="ivp-interviewer"
              value={interviewerName}
              onChange={(e) => setInterviewerName(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setScheduleOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Schedule
            </Button>
          </div>
        </form>
      </Modal>

      {/* Score Modal */}
      <Modal
        open={Boolean(scoring)}
        onClose={() => setScoring(null)}
        title="Record Interview Outcome"
        description={
          scoring
            ? `${scoring.application.studentName} · ${scoring.interview.roundName}`
            : undefined
        }
      >
        <form onSubmit={(e) => void handleSaveScore(e)} className="space-y-3">
          <FormField id="ivp-res" label="Outcome">
            <Select
              id="ivp-res"
              value={scoreResult}
              onChange={(e) => setScoreResult(e.target.value as InterviewResult)}
              options={[
                { value: 'scheduled', label: 'Scheduled' },
                { value: 'passed', label: 'Passed' },
                { value: 'failed', label: 'Failed' },
                { value: 'no_show', label: 'No Show' },
                { value: 'rescheduled', label: 'Rescheduled' },
              ]}
            />
          </FormField>
          <FormField id="ivp-score" label="Score (0–100, optional)">
            <TextInput
              id="ivp-score"
              type="number"
              min="0"
              max="100"
              value={scoreValue}
              onChange={(e) => setScoreValue(e.target.value)}
            />
          </FormField>
          <FormField id="ivp-feedback" label="Feedback">
            <textarea
              id="ivp-feedback"
              rows={3}
              value={scoreFeedback}
              onChange={(e) => setScoreFeedback(e.target.value)}
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setScoring(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Evaluation
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
