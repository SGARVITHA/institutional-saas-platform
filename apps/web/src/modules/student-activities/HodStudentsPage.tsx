import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ClipboardList, Clock, Hourglass, Send, Users } from 'lucide-react';
import { Card } from '../../shared/components/Card';
import { DataTable, type DataTableColumn } from '../../shared/components/DataTable';
import { EmptyState } from '../../shared/components/EmptyState';
import { PageHeader } from '../../shared/components/PageHeader';
import { Tabs } from '../../shared/components/Tabs';
import { Toast } from '../../shared/components/Toast';
import { ActivityLogTable } from './components/ActivityLogTable';
import { AssignedActivitiesPanel } from './components/AssignedActivitiesPanel';
import { ClubDetailModal } from './components/ClubDetailModal';
import { ErrorBanner, ListSkeleton, SectionHeading, StatTile, StatusBadge } from './components/ui';
import { CLUB_CATEGORY_LABEL, CLUB_STATUS_BADGE, formatHours } from './format';
import {
  getActivityStats,
  listActivityLog,
  listClubMembers,
  listClubs,
  type ActivityStats,
  type Club,
} from './studentActivitiesApi';

type TabId = 'activities' | 'clubs' | 'assigned' | 'summary';

interface StudentSummaryRow {
  studentId: string;
  studentName: string;
  clubCount: number;
  entries: number;
  verifiedEntries: number;
  verifiedHours: number;
}

export function HodStudentsPage() {
  const [tab, setTab] = useState<TabId>('activities');
  const [toast, setToast] = useState<string | null>(null);
  const [studentSearch, setStudentSearch] = useState('');

  const [stats, setStats] = useState<ActivityStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  const [clubs, setClubs] = useState<Club[]>([]);
  const [clubsLoading, setClubsLoading] = useState(true);
  const [clubsError, setClubsError] = useState<string | null>(null);
  const [detailClub, setDetailClub] = useState<Club | null>(null);

  const [summaryRows, setSummaryRows] = useState<StudentSummaryRow[]>([]);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const loadBase = useCallback(async () => {
    setStatsLoading(true);
    setClubsLoading(true);
    setClubsError(null);
    try {
      const [statsRes, clubsRes] = await Promise.all([
        getActivityStats(),
        listClubs({ status: 'all', pageSize: 100 }),
      ]);
      setStats(statsRes);
      setClubs(clubsRes.data);
    } catch (err) {
      setClubsError(err instanceof Error ? err.message : 'Could not load student activities.');
    } finally {
      setStatsLoading(false);
      setClubsLoading(false);
    }
  }, []);

  const loadSummary = useCallback(async (allClubs: Club[]) => {
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const [logRes, ...memberResults] = await Promise.all([
        listActivityLog({ scope: 'all', pageSize: 100 }),
        ...allClubs.map((c) => listClubMembers(c.id, { status: 'active', pageSize: 100 })),
      ]);

      const clubSets = new Map<string, Set<string>>();
      for (const res of memberResults) {
        for (const m of res.data) {
          const set = clubSets.get(m.studentId) ?? new Set<string>();
          set.add(m.clubId);
          clubSets.set(m.studentId, set);
        }
      }

      const byStudent = new Map<string, StudentSummaryRow>();
      for (const e of logRes.data) {
        const cur = byStudent.get(e.studentId) ?? {
          studentId: e.studentId,
          studentName: e.studentName,
          clubCount: clubSets.get(e.studentId)?.size ?? 0,
          entries: 0,
          verifiedEntries: 0,
          verifiedHours: 0,
        };
        cur.entries += 1;
        if (e.status === 'verified') {
          cur.verifiedEntries += 1;
          cur.verifiedHours += e.hours ?? 0;
        }
        byStudent.set(e.studentId, cur);
      }

      setSummaryRows(
        Array.from(byStudent.values())
          .map((r) => ({ ...r, verifiedHours: Math.round(r.verifiedHours * 10) / 10 }))
          .sort((a, b) => a.studentName.localeCompare(b.studentName))
      );
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : 'Could not build student summary.');
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  useEffect(() => {
    if (!clubsLoading) {
      void loadSummary(clubs);
    }
  }, [clubsLoading, clubs, loadSummary]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const activeClubs = useMemo(() => clubs.filter((c) => c.status === 'active'), [clubs]);

  const clubColumns: DataTableColumn<Club>[] = [
    {
      key: 'name',
      header: 'Club',
      render: (c) => (
        <div>
          <div className="font-medium text-text">{c.name}</div>
          <div className="text-[12px] text-text-2">{CLUB_CATEGORY_LABEL[c.category]}</div>
        </div>
      ),
    },
    {
      key: 'coordinator',
      header: 'Coordinator',
      render: (c) => <span className="text-text-2">{c.coordinatorName ?? 'Unassigned'}</span>,
    },
    {
      key: 'members',
      header: 'Active members',
      render: (c) => <span className="num">{c.activeCount}</span>,
    },
    {
      key: 'pending',
      header: 'Pending requests',
      render: (c) => <span className="num">{c.pendingCount}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => (
        <StatusBadge
          variant={CLUB_STATUS_BADGE[c.status].variant}
          label={CLUB_STATUS_BADGE[c.status].label}
        />
      ),
    },
  ];

  const summaryColumns: DataTableColumn<StudentSummaryRow>[] = [
    {
      key: 'name',
      header: 'Student',
      render: (r) => <span className="font-medium text-text">{r.studentName}</span>,
    },
    {
      key: 'clubs',
      header: 'Clubs',
      render: (r) => <span className="num">{r.clubCount}</span>,
    },
    {
      key: 'entries',
      header: 'Entries',
      render: (r) => <span className="num">{r.entries}</span>,
    },
    {
      key: 'verified',
      header: 'Verified',
      render: (r) => <span className="num">{r.verifiedEntries}</span>,
    },
    {
      key: 'hours',
      header: 'Verified hours',
      render: (r) => <span className="num">{formatHours(r.verifiedHours)}</span>,
    },
  ];

  const tabs = [
    {
      id: 'activities',
      label:
        stats && stats.entriesPending > 0
          ? `Student activities (${stats.entriesPending})`
          : 'Student activities',
    },
    { id: 'clubs', label: 'Clubs' },
    { id: 'assigned', label: 'Assigned activities' },
    { id: 'summary', label: 'Student summary' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Students"
        subtitle="Verify student activity entries, monitor clubs and assign institutional activities."
      />

      <section
        aria-label="Student activities summary"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4"
      >
        <StatTile
          label="Active clubs"
          value={stats ? stats.activeClubs : '—'}
          icon={<Users className="h-4 w-4" aria-hidden="true" />}
          loading={statsLoading && !stats}
        />
        <StatTile
          label="Student members"
          value={stats ? stats.activeMembers : '—'}
          icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
          loading={statsLoading && !stats}
        />
        <StatTile
          label="Pending verifications"
          value={stats ? stats.entriesPending : '—'}
          icon={<Hourglass className="h-4 w-4" aria-hidden="true" />}
          loading={statsLoading && !stats}
        />
        <StatTile
          label="Verified hours"
          value={stats ? formatHours(stats.verifiedHours) : '—'}
          icon={<Clock className="h-4 w-4" aria-hidden="true" />}
          loading={statsLoading && !stats}
        />
        <StatTile
          label="Open assigned"
          value={stats ? stats.openAssignedActivities : '—'}
          icon={<ClipboardList className="h-4 w-4" aria-hidden="true" />}
          loading={statsLoading && !stats}
        />
        <StatTile
          label="Submissions to review"
          value={stats ? stats.submissionsToReview : '—'}
          icon={<Send className="h-4 w-4" aria-hidden="true" />}
          loading={statsLoading && !stats}
        />
      </section>

      {toast && <Toast tone="success" title={toast} onDismiss={() => setToast(null)} />}

      <Tabs
        items={tabs}
        activeId={tab}
        onChange={(id) => setTab(id as TabId)}
        ariaLabel="HOD student activities sections"
        className="overflow-x-auto [&_button]:whitespace-nowrap [&_button]:shrink-0"
      />

      {tab === 'activities' && (
        <ActivityLogTable
          title="Student activity log"
          description="Verify or reject any student activity entry across the institution."
          scope="all"
          defaultStatus="pending"
          clubs={clubs}
          canReview={true}
          externalSearch={studentSearch}
          onSearchChange={setStudentSearch}
          onVerified={(msg) => {
            setToast(msg);
            void loadBase();
          }}
        />
      )}

      {tab === 'clubs' && (
        <Card padding="lg">
          <SectionHeading
            title="All clubs"
            description="Select any club to inspect its active members and activity feed."
          />
          {clubsError ? (
            <ErrorBanner message={clubsError} onRetry={() => void loadBase()} />
          ) : clubsLoading ? (
            <ListSkeleton rows={4} />
          ) : clubs.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" aria-hidden="true" />}
              title="No clubs yet"
              description="Clubs created by the institution admin appear here."
            />
          ) : (
            <DataTable
              columns={clubColumns}
              rows={clubs}
              getRowKey={(c) => c.id}
              onRowClick={(c) => setDetailClub(c)}
            />
          )}
        </Card>
      )}

      {tab === 'assigned' && (
        <AssignedActivitiesPanel
          defaultScope="all"
          eligibleClubs={activeClubs}
          onToast={(msg) => {
            setToast(msg);
            void loadBase();
          }}
        />
      )}

      {tab === 'summary' && (
        <Card padding="lg">
          <SectionHeading
            title="Student summary"
            description="Click any student to filter their entries in the Student activities tab."
          />
          {summaryError ? (
            <ErrorBanner message={summaryError} onRetry={() => void loadSummary(clubs)} />
          ) : summaryLoading ? (
            <ListSkeleton rows={4} />
          ) : summaryRows.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" aria-hidden="true" />}
              title="No student activity entries yet"
              description="Students with recorded activities appear here."
            />
          ) : (
            <DataTable
              columns={summaryColumns}
              rows={summaryRows}
              getRowKey={(r) => r.studentId}
              onRowClick={(r) => {
                setStudentSearch(r.studentName);
                setTab('activities');
              }}
            />
          )}
        </Card>
      )}

      <ClubDetailModal club={detailClub} mode="staff" onClose={() => setDetailClub(null)} />
    </div>
  );
}
