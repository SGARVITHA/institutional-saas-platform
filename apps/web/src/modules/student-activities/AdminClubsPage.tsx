import { useCallback, useEffect, useMemo, useState } from 'react';
import { Archive, ArchiveRestore, Pencil, Plus, Users } from 'lucide-react';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { DataTable, type DataTableColumn } from '../../shared/components/DataTable';
import { EmptyState } from '../../shared/components/EmptyState';
import { PageHeader } from '../../shared/components/PageHeader';
import { Select } from '../../shared/components/Select';
import { Tabs } from '../../shared/components/Tabs';
import { Toast } from '../../shared/components/Toast';
import { ActivityLogTable } from './components/ActivityLogTable';
import { AssignedActivitiesPanel } from './components/AssignedActivitiesPanel';
import { ClubDetailModal } from './components/ClubDetailModal';
import { ClubFormModal } from './components/ClubFormModal';
import { ClubManagementPanel } from './components/ClubManagementPanel';
import { ConfirmModal } from './components/ConfirmModal';
import { ErrorBanner, ListSkeleton, SectionHeading, StatusBadge } from './components/ui';
import { CLUB_CATEGORY_LABEL, CLUB_STATUS_BADGE } from './format';
import {
  listClubs,
  listCoordinatorCandidates,
  updateClub,
  type Club,
} from './studentActivitiesApi';

type TabId = 'clubs' | 'requests' | 'members' | 'club-activities' | 'verify' | 'assigned';

export function AdminClubsPage() {
  const [tab, setTab] = useState<TabId>('clubs');
  const [toast, setToast] = useState<string | null>(null);

  const [clubs, setClubs] = useState<Club[]>([]);
  const [clubsLoading, setClubsLoading] = useState(true);
  const [clubsError, setClubsError] = useState<string | null>(null);
  const [selectedClubId, setSelectedClubId] = useState('');

  const [coordinators, setCoordinators] = useState<
    Array<{ id: string; fullName: string; role: 'faculty' | 'hod' }>
  >([]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingClub, setEditingClub] = useState<Club | null>(null);
  const [archivingClub, setArchivingClub] = useState<Club | null>(null);
  const [detailClub, setDetailClub] = useState<Club | null>(null);

  const load = useCallback(async () => {
    setClubsLoading(true);
    setClubsError(null);
    try {
      const [clubsRes, coords] = await Promise.all([
        listClubs({ status: 'all', pageSize: 100 }),
        listCoordinatorCandidates(),
      ]);
      setClubs(clubsRes.data);
      setCoordinators(coords);
      setSelectedClubId((prev) =>
        prev && clubsRes.data.some((c) => c.id === prev) ? prev : (clubsRes.data[0]?.id ?? '')
      );
    } catch (err) {
      setClubsError(err instanceof Error ? err.message : 'Could not load clubs.');
    } finally {
      setClubsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const activeClubs = useMemo(() => clubs.filter((c) => c.status === 'active'), [clubs]);
  const selectedClub = clubs.find((c) => c.id === selectedClubId) ?? clubs[0] ?? null;

  const clubColumns: DataTableColumn<Club>[] = [
    {
      key: 'name',
      header: 'Club',
      render: (c) => (
        <button
          type="button"
          onClick={() => setDetailClub(c)}
          className="text-left font-medium text-text hover:text-terracotta-600 cursor-pointer"
        >
          {c.name}
        </button>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (c) => <span className="text-text-2">{CLUB_CATEGORY_LABEL[c.category]}</span>,
    },
    {
      key: 'coordinator',
      header: 'Coordinator',
      render: (c) => <span className="text-text-2">{c.coordinatorName ?? 'Unassigned'}</span>,
    },
    {
      key: 'members',
      header: 'Members',
      render: (c) => (
        <span className="num">
          {c.maxMembers ? `${c.activeCount} / ${c.maxMembers}` : c.activeCount}
        </span>
      ),
    },
    {
      key: 'pending',
      header: 'Pending',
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
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (c) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSelectedClubId(c.id);
              setTab('requests');
            }}
          >
            Manage
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Edit ${c.name}`}
            onClick={() => {
              setEditingClub(c);
              setFormOpen(true);
            }}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={c.status === 'active' ? `Archive ${c.name}` : `Unarchive ${c.name}`}
            onClick={() => setArchivingClub(c)}
          >
            {c.status === 'active' ? (
              <Archive className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
            )}
          </Button>
        </div>
      ),
    },
  ];

  const tabs = [
    { id: 'clubs', label: 'Clubs' },
    { id: 'requests', label: 'Join requests' },
    { id: 'members', label: 'Members' },
    { id: 'club-activities', label: 'Club activities' },
    { id: 'verify', label: 'Verify activity log' },
    { id: 'assigned', label: 'Assigned activities' },
  ];

  const isClubSubTab = tab === 'requests' || tab === 'members' || tab === 'club-activities';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clubs & Activities"
        subtitle="Create student clubs, assign coordinators, verify logs and manage institutional activities."
        actions={
          <Button
            leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
            onClick={() => {
              setEditingClub(null);
              setFormOpen(true);
            }}
          >
            Create club
          </Button>
        }
      />

      {toast && <Toast tone="success" title={toast} onDismiss={() => setToast(null)} />}

      <Tabs
        items={tabs}
        activeId={tab}
        onChange={(id) => setTab(id as TabId)}
        ariaLabel="Institution admin clubs sections"
        className="overflow-x-auto [&_button]:whitespace-nowrap [&_button]:shrink-0"
      />

      {isClubSubTab && clubs.length > 0 && (
        <div className="max-w-xs">
          <Select
            aria-label="Select club to manage"
            value={selectedClubId}
            onChange={(e) => setSelectedClubId(e.target.value)}
            options={clubs.map((c) => ({ value: c.id, label: c.name }))}
          />
        </div>
      )}

      {tab === 'clubs' && (
        <Card padding="lg">
          <SectionHeading
            title="Institution clubs"
            description="Assign coordinators from active faculty and HOD members."
          />
          {clubsError ? (
            <ErrorBanner message={clubsError} onRetry={() => void load()} />
          ) : clubsLoading ? (
            <ListSkeleton rows={4} />
          ) : clubs.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" aria-hidden="true" />}
              title="No clubs created yet"
              description="Create your institution's first student club."
              action={
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingClub(null);
                    setFormOpen(true);
                  }}
                >
                  Create club
                </Button>
              }
            />
          ) : (
            <DataTable columns={clubColumns} rows={clubs} getRowKey={(c) => c.id} />
          )}
        </Card>
      )}

      {isClubSubTab && !selectedClub && (
        <EmptyState
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
          title="No clubs available"
          description="Create a club first to manage its join requests, members and feed."
        />
      )}

      {tab === 'requests' && selectedClub && (
        <ClubManagementPanel
          club={selectedClub}
          section="requests"
          onChanged={(msg) => {
            setToast(msg);
            void load();
          }}
        />
      )}

      {tab === 'members' && selectedClub && (
        <ClubManagementPanel
          club={selectedClub}
          section="members"
          onChanged={(msg) => {
            setToast(msg);
            void load();
          }}
        />
      )}

      {tab === 'club-activities' && selectedClub && (
        <ClubManagementPanel
          club={selectedClub}
          section="activities"
          onChanged={(msg) => {
            setToast(msg);
            void load();
          }}
        />
      )}

      {tab === 'verify' && (
        <ActivityLogTable
          title="Verify activity log"
          description="Verify or reject any student activity log entry across the institution."
          scope="review"
          defaultStatus="pending"
          clubs={clubs}
          canReview={true}
          onVerified={(msg) => {
            setToast(msg);
            void load();
          }}
        />
      )}

      {tab === 'assigned' && (
        <AssignedActivitiesPanel
          defaultScope="all"
          eligibleClubs={activeClubs}
          onToast={(msg) => {
            setToast(msg);
            void load();
          }}
        />
      )}

      <ClubFormModal
        open={formOpen}
        editing={editingClub}
        coordinators={coordinators}
        onClose={() => setFormOpen(false)}
        onSaved={(club, mode) => {
          setToast(mode === 'created' ? `Created "${club.name}".` : `Updated "${club.name}".`);
          void load();
        }}
      />

      <ConfirmModal
        open={archivingClub !== null}
        title={
          archivingClub?.status === 'active'
            ? `Archive ${archivingClub.name}?`
            : `Restore ${archivingClub?.name ?? ''}?`
        }
        description={
          archivingClub?.status === 'active'
            ? 'Students will no longer be able to join an archived club.'
            : 'Restoring makes the club active and open for students again.'
        }
        confirmLabel={archivingClub?.status === 'active' ? 'Archive' : 'Restore'}
        confirmVariant={archivingClub?.status === 'active' ? 'danger' : 'primary'}
        onClose={() => setArchivingClub(null)}
        onConfirm={async () => {
          if (!archivingClub) return;
          const next = archivingClub.status === 'active' ? 'archived' : 'active';
          await updateClub(archivingClub.id, { status: next });
          setToast(
            next === 'archived'
              ? `Archived ${archivingClub.name}.`
              : `Restored ${archivingClub.name}.`
          );
          await load();
        }}
      />

      <ClubDetailModal club={detailClub} mode="staff" onClose={() => setDetailClub(null)} />
    </div>
  );
}
