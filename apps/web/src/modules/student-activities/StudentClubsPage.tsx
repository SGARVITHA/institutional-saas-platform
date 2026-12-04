import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardList,
  Clock,
  Pencil,
  Plus,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { EmptyState } from '../../shared/components/EmptyState';
import { FormField } from '../../shared/components/FormField';
import { Modal } from '../../shared/components/Modal';
import { PageHeader } from '../../shared/components/PageHeader';
import { SearchInput } from '../../shared/components/SearchInput';
import { Select } from '../../shared/components/Select';
import { Tabs } from '../../shared/components/Tabs';
import { TextInput } from '../../shared/components/TextInput';
import { Toast } from '../../shared/components/Toast';
import { ActivityLogFormModal } from './components/ActivityLogFormModal';
import { ClubDetailModal } from './components/ClubDetailModal';
import { ConfirmModal } from './components/ConfirmModal';
import {
  ErrorBanner,
  FormError,
  ListSkeleton,
  SectionHeading,
  StatTile,
  StatusBadge,
  TextArea,
} from './components/ui';
import {
  ASSIGNEE_STATUS_BADGE,
  ASSIGNED_TYPE_LABEL,
  CLUB_CATEGORY_LABEL,
  CLUB_CATEGORY_OPTIONS,
  LOG_CATEGORY_LABEL,
  LOG_STATUS_BADGE,
  dueUrgency,
  formatDate,
  formatHours,
} from './format';
import {
  ApiRequestError,
  getAssignedSummary,
  getStudentLogSummary,
  joinClub,
  leaveClub,
  listActivityLog,
  listClubs,
  listMyAssignedActivities,
  removeActivityEntry,
  submitAssignedActivity,
  type ActivityLogEntry,
  type Club,
  type ClubCategory,
  type StudentAssignedItem,
  type StudentLogSummary,
} from './studentActivitiesApi';

type TabId = 'explore' | 'mine' | 'log' | 'assigned';

export function StudentClubsPage() {
  const [tab, setTab] = useState<TabId>('explore');
  const [toast, setToast] = useState<string | null>(null);

  const [clubs, setClubs] = useState<Club[]>([]);
  const [clubsLoading, setClubsLoading] = useState(true);
  const [clubsError, setClubsError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ClubCategory | 'all'>('all');
  const [selectedClub, setSelectedClub] = useState<Club | null>(null);
  const [membershipBusyId, setMembershipBusyId] = useState<string | null>(null);

  const [logEntries, setLogEntries] = useState<ActivityLogEntry[]>([]);
  const [logLoading, setLogLoading] = useState(true);
  const [logError, setLogError] = useState<string | null>(null);
  const [logSummary, setLogSummary] = useState<StudentLogSummary | null>(null);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ActivityLogEntry | null>(null);
  const [removingEntry, setRemovingEntry] = useState<ActivityLogEntry | null>(null);

  const [assigned, setAssigned] = useState<StudentAssignedItem[]>([]);
  const [assignedLoading, setAssignedLoading] = useState(true);
  const [assignedError, setAssignedError] = useState<string | null>(null);
  const [assignedSummary, setAssignedSummary] = useState<{
    toDo: number;
    submitted: number;
    completed: number;
  } | null>(null);

  const [submittingItem, setSubmittingItem] = useState<StudentAssignedItem | null>(null);
  const [subNote, setSubNote] = useState('');
  const [subAchievement, setSubAchievement] = useState('');
  const [subHours, setSubHours] = useState('');
  const [subBusy, setSubBusy] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);

  const loadClubs = useCallback(async () => {
    setClubsLoading(true);
    setClubsError(null);
    try {
      const res = await listClubs({ status: 'active', pageSize: 100 });
      setClubs(res.data);
      setSelectedClub((prev) => (prev ? (res.data.find((c) => c.id === prev.id) ?? null) : null));
    } catch (err) {
      setClubsError(err instanceof Error ? err.message : 'Could not load clubs.');
    } finally {
      setClubsLoading(false);
    }
  }, []);

  const loadLog = useCallback(async () => {
    setLogLoading(true);
    setLogError(null);
    try {
      const [listRes, sumRes] = await Promise.all([
        listActivityLog({ scope: 'mine', pageSize: 100 }),
        getStudentLogSummary(),
      ]);
      setLogEntries(listRes.data);
      setLogSummary(sumRes);
    } catch (err) {
      setLogError(err instanceof Error ? err.message : 'Could not load your activity log.');
    } finally {
      setLogLoading(false);
    }
  }, []);

  const loadAssigned = useCallback(async () => {
    setAssignedLoading(true);
    setAssignedError(null);
    try {
      const [listRes, sumRes] = await Promise.all([
        listMyAssignedActivities({ pageSize: 100 }),
        getAssignedSummary(),
      ]);
      setAssigned(listRes.data);
      setAssignedSummary(sumRes);
    } catch (err) {
      setAssignedError(err instanceof Error ? err.message : 'Could not load assigned activities.');
    } finally {
      setAssignedLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadClubs();
    void loadLog();
    void loadAssigned();
  }, [loadClubs, loadLog, loadAssigned]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const myClubs = clubs.filter((c) => c.myMembership !== null);
  const activeClubs = clubs.filter((c) => c.myMembership?.status === 'active');

  const exploreClubs = clubs.filter((c) => {
    const matchesCat = categoryFilter === 'all' || c.category === categoryFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q || c.name.toLowerCase().includes(q) || (c.description ?? '').toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  async function handleJoin(club: Club) {
    setMembershipBusyId(club.id);
    try {
      const m = await joinClub(club.id);
      setToast(
        m.status === 'active' ? `Joined ${club.name}.` : `Join request sent to ${club.name}.`
      );
      await loadClubs();
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Could not join club.');
    } finally {
      setMembershipBusyId(null);
    }
  }

  async function handleLeave(club: Club) {
    setMembershipBusyId(club.id);
    try {
      await leaveClub(club.id);
      setToast(`Left ${club.name}.`);
      await loadClubs();
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Could not leave club.');
    } finally {
      setMembershipBusyId(null);
    }
  }

  function openSubmitModal(item: StudentAssignedItem) {
    setSubmittingItem(item);
    setSubNote(item.studentNote ?? '');
    setSubAchievement(item.achievement ?? '');
    setSubHours(item.hours !== null ? String(item.hours) : '');
    setSubError(null);
  }

  async function handleSubmitAssigned(e: FormEvent) {
    e.preventDefault();
    if (!submittingItem || subBusy) return;
    setSubBusy(true);
    setSubError(null);
    try {
      await submitAssignedActivity(submittingItem.id, {
        note: subNote.trim() || null,
        achievement: subAchievement.trim() || null,
        hours: subHours.trim() ? Number(subHours) : null,
      });
      setToast(`Submitted "${submittingItem.title}".`);
      setSubmittingItem(null);
      await loadAssigned();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setSubError(err.message);
      } else {
        setSubError(err instanceof Error ? err.message : 'Could not submit response.');
      }
    } finally {
      setSubBusy(false);
    }
  }

  const tabs = [
    { id: 'explore', label: 'Explore clubs' },
    { id: 'mine', label: `My clubs (${myClubs.length})` },
    { id: 'log', label: 'Activity log' },
    {
      id: 'assigned',
      label:
        assignedSummary && assignedSummary.toDo > 0
          ? `Assigned to me (${assignedSummary.toDo})`
          : 'Assigned to me',
    },
  ];

  function renderClubCard(club: Club) {
    const isFull = club.maxMembers !== null && club.activeCount >= club.maxMembers;
    const myStatus = club.myMembership?.status;

    return (
      <Card
        key={club.id}
        variant="interactive"
        padding="md"
        className="flex flex-col justify-between gap-4"
      >
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => setSelectedClub(club)}
              className="text-left text-[16px] font-semibold text-text hover:text-terracotta-600 cursor-pointer"
            >
              {club.name}
            </button>
            <Badge variant="neutral">{CLUB_CATEGORY_LABEL[club.category]}</Badge>
          </div>
          {club.description && (
            <p className="text-[13px] text-text-2 line-clamp-2">{club.description}</p>
          )}
          <div className="text-[12px] text-text-2 space-y-0.5 num">
            <p>
              {club.maxMembers
                ? `${club.activeCount} / ${club.maxMembers} members`
                : `${club.activeCount} members`}
            </p>
            <p>
              {club.coordinatorName ? `Coordinator: ${club.coordinatorName}` : 'No coordinator yet'}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-divider">
          <Button variant="ghost" size="sm" onClick={() => setSelectedClub(club)}>
            View details
          </Button>
          {myStatus === 'active' ? (
            <Badge variant="success">
              {club.myMembership?.memberRole === 'lead' ? 'Lead' : 'Member'}
            </Badge>
          ) : myStatus === 'pending' ? (
            <Badge variant="warning">Pending</Badge>
          ) : (
            <Button
              size="sm"
              loading={membershipBusyId === club.id}
              disabled={isFull}
              onClick={() => void handleJoin(club)}
            >
              {isFull ? 'Full' : club.joinPolicy === 'open' ? 'Join' : 'Request to join'}
            </Button>
          )}
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clubs & Activities"
        subtitle="Join student clubs, record participation and complete activities assigned by faculty."
        actions={
          <Button
            leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
            onClick={() => {
              setEditingEntry(null);
              setLogModalOpen(true);
            }}
          >
            Add log entry
          </Button>
        }
      />

      <section
        aria-label="Student activity summary"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <StatTile
          label="My clubs"
          value={clubsLoading && clubs.length === 0 ? '—' : activeClubs.length}
          hint="Active memberships"
          icon={<Users className="h-4 w-4" aria-hidden="true" />}
          loading={clubsLoading && clubs.length === 0}
        />
        <StatTile
          label="Verified activities"
          value={logSummary ? logSummary.verified : '—'}
          hint="Approved entries"
          icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
          loading={logLoading && !logSummary}
        />
        <StatTile
          label="Verified hours"
          value={logSummary ? formatHours(logSummary.verifiedHours) : '—'}
          hint="Logged & verified"
          icon={<Clock className="h-4 w-4" aria-hidden="true" />}
          loading={logLoading && !logSummary}
        />
        <StatTile
          label="To do"
          value={assignedSummary ? assignedSummary.toDo : '—'}
          hint="Assigned activities"
          icon={<ClipboardList className="h-4 w-4" aria-hidden="true" />}
          loading={assignedLoading && !assignedSummary}
        />
      </section>

      {toast && <Toast tone="success" title={toast} onDismiss={() => setToast(null)} />}

      <Tabs
        items={tabs}
        activeId={tab}
        onChange={(id) => setTab(id as TabId)}
        ariaLabel="Student clubs and activities sections"
        className="overflow-x-auto [&_button]:whitespace-nowrap [&_button]:shrink-0"
      />

      {tab === 'explore' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <SearchInput
              aria-label="Search clubs"
              placeholder="Search clubs"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch('')}
              className="sm:col-span-2"
            />
            <Select
              aria-label="Filter clubs by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as ClubCategory | 'all')}
              options={[{ value: 'all', label: 'All categories' }, ...CLUB_CATEGORY_OPTIONS]}
            />
          </div>

          {clubsError ? (
            <ErrorBanner message={clubsError} onRetry={() => void loadClubs()} />
          ) : clubsLoading ? (
            <ListSkeleton rows={3} />
          ) : exploreClubs.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" aria-hidden="true" />}
              title="No clubs found"
              description="Try clearing the search or category filter."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {exploreClubs.map(renderClubCard)}
            </div>
          )}
        </div>
      )}

      {tab === 'mine' &&
        (clubsError ? (
          <ErrorBanner message={clubsError} onRetry={() => void loadClubs()} />
        ) : clubsLoading ? (
          <ListSkeleton rows={3} />
        ) : myClubs.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" aria-hidden="true" />}
            title="You haven't joined any clubs yet"
            description="Explore active clubs to join open groups or send a join request."
            action={
              <Button size="sm" onClick={() => setTab('explore')}>
                Explore clubs
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {myClubs.map(renderClubCard)}
          </div>
        ))}

      {tab === 'log' && (
        <Card padding="lg">
          <SectionHeading
            title="My activity log"
            description="Pending entries can be edited or removed. Verified entries count toward your profile."
            actions={
              <Button
                size="sm"
                leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
                onClick={() => {
                  setEditingEntry(null);
                  setLogModalOpen(true);
                }}
              >
                Add entry
              </Button>
            }
          />
          {logError ? (
            <ErrorBanner message={logError} onRetry={() => void loadLog()} />
          ) : logLoading ? (
            <ListSkeleton rows={3} />
          ) : logEntries.length === 0 ? (
            <EmptyState
              icon={<Award className="h-5 w-5" aria-hidden="true" />}
              title="No activity log entries yet"
              description="Record competitions, club work, volunteering or workshops you participated in."
              action={
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingEntry(null);
                    setLogModalOpen(true);
                  }}
                >
                  Add entry
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-divider">
              {logEntries.map((entry) => {
                const canEdit = entry.status === 'pending' && entry.source === 'self';
                return (
                  <li
                    key={entry.id}
                    className="py-4 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-start md:justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[15px] font-semibold text-text">{entry.title}</p>
                        <StatusBadge
                          variant={LOG_STATUS_BADGE[entry.status].variant}
                          label={LOG_STATUS_BADGE[entry.status].label}
                        />
                        <Badge variant="neutral">{LOG_CATEGORY_LABEL[entry.category]}</Badge>
                        {entry.source === 'assigned' && (
                          <Badge variant="terracotta">
                            Assigned by {entry.assignedByName ?? 'faculty'}
                          </Badge>
                        )}
                      </div>
                      <p className="text-[13px] text-text-2 num">
                        {formatDate(entry.activityDate)}
                        {entry.clubName ? ` · ${entry.clubName}` : ''}
                        {entry.hours !== null ? ` · ${formatHours(entry.hours)}` : ''}
                        {entry.achievement ? ` · ${entry.achievement}` : ''}
                      </p>
                      {entry.description && (
                        <p className="text-[14px] text-text">{entry.description}</p>
                      )}
                      {entry.verifierNote && (
                        <p className="text-[13px] text-text-2">
                          {entry.verifierName ? `${entry.verifierName}: ` : ''}“{entry.verifierNote}
                          ”
                        </p>
                      )}
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${entry.title}`}
                          onClick={() => {
                            setEditingEntry(entry);
                            setLogModalOpen(true);
                          }}
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${entry.title}`}
                          onClick={() => setRemovingEntry(entry)}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      )}

      {tab === 'assigned' && (
        <Card padding="lg">
          <SectionHeading
            title="Assigned to me"
            description="Activities assigned by faculty or your HOD. Completed items are added to your verified log."
          />
          {assignedError ? (
            <ErrorBanner message={assignedError} onRetry={() => void loadAssigned()} />
          ) : assignedLoading ? (
            <ListSkeleton rows={3} />
          ) : assigned.length === 0 ? (
            <EmptyState
              icon={<ClipboardList className="h-5 w-5" aria-hidden="true" />}
              title="No assigned activities yet"
              description="Activities assigned to you by faculty or your HOD appear here."
            />
          ) : (
            <ul className="divide-y divide-divider">
              {assigned.map((item) => {
                const urgency =
                  item.status === 'assigned' && item.activityStatus === 'open'
                    ? dueUrgency(item.dueDate)
                    : null;
                const canSubmit =
                  item.activityStatus === 'open' &&
                  (item.status === 'assigned' || item.status === 'submitted');

                return (
                  <li
                    key={item.id}
                    className="py-4 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[15px] font-semibold text-text">{item.title}</p>
                        <StatusBadge
                          variant={ASSIGNEE_STATUS_BADGE[item.status].variant}
                          label={ASSIGNEE_STATUS_BADGE[item.status].label}
                        />
                        <Badge variant="neutral">{ASSIGNED_TYPE_LABEL[item.activityType]}</Badge>
                        {item.clubName && <Badge variant="neutral">{item.clubName}</Badge>}
                      </div>
                      <p className="text-[13px] text-text-2 num">
                        {formatDate(item.activityDate)} · Assigned by {item.assignedByName}
                        {item.dueDate && (
                          <span
                            className={
                              urgency === 'overdue'
                                ? ' text-danger font-medium'
                                : urgency === 'soon'
                                  ? ' text-warning font-medium'
                                  : ''
                            }
                          >
                            {' '}
                            · Due {formatDate(item.dueDate)}
                            {urgency === 'overdue'
                              ? ' (Overdue)'
                              : urgency === 'soon'
                                ? ' (Due soon)'
                                : ''}
                          </span>
                        )}
                      </p>
                      {item.description && (
                        <p className="text-[14px] text-text">{item.description}</p>
                      )}
                      {item.studentNote && (
                        <p className="text-[13px] text-text-2">
                          Your submission: {item.studentNote}
                          {item.achievement ? ` · ${item.achievement}` : ''}
                          {item.hours !== null ? ` · ${formatHours(item.hours)}` : ''}
                        </p>
                      )}
                      {item.reviewerNote && (
                        <p className="text-[13px] text-text-2">
                          Reviewer ({item.reviewerName ?? 'Staff'}): “{item.reviewerNote}”
                        </p>
                      )}
                    </div>
                    {canSubmit && (
                      <Button
                        size="sm"
                        variant={item.status === 'submitted' ? 'secondary' : 'primary'}
                        className="self-start shrink-0"
                        leftIcon={<Send className="h-3.5 w-3.5" aria-hidden="true" />}
                        onClick={() => openSubmitModal(item)}
                      >
                        {item.status === 'submitted' ? 'Update submission' : 'Submit'}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      )}

      <ClubDetailModal
        club={selectedClub}
        mode="student"
        busy={Boolean(selectedClub && membershipBusyId === selectedClub.id)}
        onClose={() => setSelectedClub(null)}
        onJoin={handleJoin}
        onLeave={handleLeave}
      />

      <ActivityLogFormModal
        open={logModalOpen}
        editing={editingEntry}
        activeClubs={activeClubs}
        onClose={() => setLogModalOpen(false)}
        onSaved={(entry, mode) => {
          setToast(
            mode === 'created'
              ? `Added "${entry.title}" to your activity log.`
              : `Updated "${entry.title}".`
          );
          void loadLog();
        }}
      />

      <ConfirmModal
        open={removingEntry !== null}
        title="Delete this activity log entry?"
        description={
          removingEntry
            ? `${removingEntry.title} (${formatDate(removingEntry.activityDate)})`
            : undefined
        }
        confirmLabel="Delete"
        confirmVariant="danger"
        onClose={() => setRemovingEntry(null)}
        onConfirm={async () => {
          if (!removingEntry) return;
          await removeActivityEntry(removingEntry.id);
          setToast(`Deleted "${removingEntry.title}".`);
          await loadLog();
        }}
      />

      <Modal
        open={submittingItem !== null}
        onClose={() => setSubmittingItem(null)}
        title={submittingItem ? `Submit · ${submittingItem.title}` : 'Submit activity'}
        description="Share what you completed. Your faculty reviewer can mark it completed."
      >
        <form onSubmit={handleSubmitAssigned} className="flex flex-col gap-4" noValidate>
          {subError && <FormError message={subError} />}
          <FormField id="sub-note" label="What you did">
            <TextArea
              id="sub-note"
              value={subNote}
              maxLength={500}
              onChange={(e) => setSubNote(e.target.value)}
              placeholder="Summary of your work or participation"
            />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="sub-achievement" label="Achievement (optional)">
              <TextInput
                id="sub-achievement"
                value={subAchievement}
                maxLength={300}
                onChange={(e) => setSubAchievement(e.target.value)}
                placeholder="e.g. Finalist, Completed"
              />
            </FormField>
            <FormField id="sub-hours" label="Hours spent (optional)">
              <TextInput
                id="sub-hours"
                type="number"
                inputMode="decimal"
                step="0.5"
                min={0}
                max={500}
                value={subHours}
                onChange={(e) => setSubHours(e.target.value)}
                placeholder={
                  submittingItem?.maxHours !== null && submittingItem?.maxHours !== undefined
                    ? `Up to ${submittingItem.maxHours}`
                    : 'e.g. 4'
                }
              />
            </FormField>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setSubmittingItem(null)}
              disabled={subBusy}
            >
              Cancel
            </Button>
            <Button type="submit" loading={subBusy}>
              Submit response
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
