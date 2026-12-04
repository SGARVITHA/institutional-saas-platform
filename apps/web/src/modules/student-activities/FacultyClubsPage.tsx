import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ClipboardList, Info, Users } from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { EmptyState } from '../../shared/components/EmptyState';
import { PageHeader } from '../../shared/components/PageHeader';
import { Select } from '../../shared/components/Select';
import { Tabs } from '../../shared/components/Tabs';
import { Toast } from '../../shared/components/Toast';
import { ActivityLogTable } from './components/ActivityLogTable';
import { AssignedActivitiesPanel } from './components/AssignedActivitiesPanel';
import { ClubDetailModal } from './components/ClubDetailModal';
import { ClubManagementPanel } from './components/ClubManagementPanel';
import { ErrorBanner, ListSkeleton, StatTile } from './components/ui';
import { CLUB_CATEGORY_LABEL } from './format';
import {
  getActivityStats,
  listClubs,
  listCoordinatedClubs,
  type ActivityStats,
  type Club,
} from './studentActivitiesApi';

type TabId =
  'clubs' | 'activities' | 'assigned' | 'requests' | 'members' | 'club-activities' | 'verify';

export function FacultyClubsPage() {
  const [tab, setTab] = useState<TabId>('clubs');
  const [toast, setToast] = useState<string | null>(null);

  const [stats, setStats] = useState<ActivityStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  const [clubs, setClubs] = useState<Club[]>([]);
  const [clubsLoading, setClubsLoading] = useState(true);
  const [clubsError, setClubsError] = useState<string | null>(null);
  const [detailClub, setDetailClub] = useState<Club | null>(null);

  const [coordinated, setCoordinated] = useState<Club[]>([]);
  const [selectedCoordClubId, setSelectedCoordClubId] = useState('');

  const loadAll = useCallback(async () => {
    setClubsLoading(true);
    setStatsLoading(true);
    setClubsError(null);
    try {
      const [clubsRes, coordRes, statsRes] = await Promise.all([
        listClubs({ status: 'active', pageSize: 100 }),
        listCoordinatedClubs(),
        getActivityStats(),
      ]);
      setClubs(clubsRes.data);
      setCoordinated(coordRes);
      setStats(statsRes);
      setSelectedCoordClubId((prev) =>
        prev && coordRes.some((c) => c.id === prev) ? prev : (coordRes[0]?.id ?? '')
      );
    } catch (err) {
      setClubsError(err instanceof Error ? err.message : 'Could not load student clubs.');
    } finally {
      setClubsLoading(false);
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const activeCoordClub =
    coordinated.find((c) => c.id === selectedCoordClubId) ?? coordinated[0] ?? null;

  const tabs = [
    { id: 'clubs', label: 'All clubs' },
    { id: 'activities', label: 'Student activities' },
    { id: 'assigned', label: 'Assigned activities' },
    ...(coordinated.length > 0
      ? [
          {
            id: 'requests',
            label:
              activeCoordClub && activeCoordClub.pendingCount > 0
                ? `Join requests (${activeCoordClub.pendingCount})`
                : 'Join requests',
          },
          { id: 'members', label: 'Members' },
          { id: 'club-activities', label: 'Activities' },
          { id: 'verify', label: 'Verify activity log' },
        ]
      : []),
  ];

  const isCoordTab =
    tab === 'requests' || tab === 'members' || tab === 'club-activities' || tab === 'verify';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clubs & Student Activities"
        subtitle="Browse student clubs, inspect student activity logs and assign activities."
      />

      <section
        aria-label="Student activity overview"
        className="grid grid-cols-1 sm:grid-cols-3 gap-4"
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
          hint="Across active clubs"
          icon={<ClipboardList className="h-4 w-4" aria-hidden="true" />}
          loading={statsLoading && !stats}
        />
        <StatTile
          label="Verified activities"
          value={stats ? stats.entriesVerified : '—'}
          icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
          loading={statsLoading && !stats}
        />
      </section>

      {!clubsLoading && coordinated.length === 0 && (
        <div className="rounded-(--radius-control) border border-border bg-ivory px-4 py-3 flex items-center gap-3 text-[13px] text-text-2">
          <Info className="h-4 w-4 text-terracotta-600 shrink-0" aria-hidden="true" />
          <span>
            You don&apos;t coordinate any clubs. The institution admin assigns coordinators.
          </span>
        </div>
      )}

      {toast && <Toast tone="success" title={toast} onDismiss={() => setToast(null)} />}

      <Tabs
        items={tabs}
        activeId={tab}
        onChange={(id) => setTab(id as TabId)}
        ariaLabel="Faculty student activities sections"
        className="overflow-x-auto [&_button]:whitespace-nowrap [&_button]:shrink-0"
      />

      {isCoordTab && coordinated.length > 1 && tab !== 'verify' && (
        <div className="max-w-xs">
          <Select
            aria-label="Select coordinated club"
            value={selectedCoordClubId}
            onChange={(e) => setSelectedCoordClubId(e.target.value)}
            options={coordinated.map((c) => ({ value: c.id, label: c.name }))}
          />
        </div>
      )}

      {tab === 'clubs' &&
        (clubsError ? (
          <ErrorBanner message={clubsError} onRetry={() => void loadAll()} />
        ) : clubsLoading ? (
          <ListSkeleton rows={3} />
        ) : clubs.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" aria-hidden="true" />}
            title="No active clubs yet"
            description="Clubs created by the institution admin appear here."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {clubs.map((club) => (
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
                      onClick={() => setDetailClub(club)}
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
                    <p>{club.activeCount} members</p>
                    <p>
                      {club.coordinatorName
                        ? `Coordinator: ${club.coordinatorName}`
                        : 'No coordinator assigned'}
                    </p>
                  </div>
                </div>
                <div className="pt-2 border-t border-divider flex justify-between items-center">
                  <Button variant="ghost" size="sm" onClick={() => setDetailClub(club)}>
                    Members &amp; feed
                  </Button>
                  {coordinated.some((c) => c.id === club.id) && (
                    <Badge variant="terracotta">Coordinating</Badge>
                  )}
                </div>
              </Card>
            ))}
          </div>
        ))}

      {tab === 'activities' && (
        <ActivityLogTable
          title="Student activity log"
          description="Read-only view of all student activity entries across the institution."
          scope="all"
          clubs={clubs}
          canReview={false}
        />
      )}

      {tab === 'assigned' && (
        <AssignedActivitiesPanel
          defaultScope="created"
          eligibleClubs={coordinated}
          onToast={(msg) => {
            setToast(msg);
            void loadAll();
          }}
        />
      )}

      {tab === 'requests' && activeCoordClub && (
        <ClubManagementPanel
          club={activeCoordClub}
          section="requests"
          onChanged={(msg) => {
            setToast(msg);
            void loadAll();
          }}
        />
      )}

      {tab === 'members' && activeCoordClub && (
        <ClubManagementPanel
          club={activeCoordClub}
          section="members"
          onChanged={(msg) => {
            setToast(msg);
            void loadAll();
          }}
        />
      )}

      {tab === 'club-activities' && activeCoordClub && (
        <ClubManagementPanel
          club={activeCoordClub}
          section="activities"
          onChanged={(msg) => {
            setToast(msg);
            void loadAll();
          }}
        />
      )}

      {tab === 'verify' && (
        <ActivityLogTable
          title="Verify club activity log"
          description="Verify or reject activity entries linked to clubs you coordinate."
          scope="review"
          defaultStatus="pending"
          clubs={coordinated}
          canReview={true}
          onVerified={(msg) => {
            setToast(msg);
            void loadAll();
          }}
        />
      )}

      <ClubDetailModal club={detailClub} mode="staff" onClose={() => setDetailClub(null)} />
    </div>
  );
}
