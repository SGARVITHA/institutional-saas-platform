import { useCallback, useEffect, useState } from 'react';
import { Calendar, Users } from 'lucide-react';
import { Avatar } from '../../../shared/components/Avatar';
import { Badge } from '../../../shared/components/Badge';
import { Button } from '../../../shared/components/Button';
import { Modal } from '../../../shared/components/Modal';
import {
  CLUB_ACTIVITY_TYPE_LABEL,
  CLUB_CATEGORY_LABEL,
  CLUB_STATUS_BADGE,
  formatDate,
  initialsOf,
} from '../format';
import {
  listClubActivities,
  listClubMembers,
  type Club,
  type ClubActivity,
  type ClubMember,
} from '../studentActivitiesApi';
import { ErrorBanner, ListSkeleton, StatusBadge } from './ui';

export interface ClubDetailModalProps {
  club: Club | null;
  mode: 'student' | 'staff';
  busy?: boolean;
  onClose: () => void;
  onJoin?: (club: Club) => Promise<void>;
  onLeave?: (club: Club) => Promise<void>;
}

export function ClubDetailModal({
  club,
  mode,
  busy = false,
  onClose,
  onJoin,
  onLeave,
}: ClubDetailModalProps) {
  const [activities, setActivities] = useState<ClubActivity[]>([]);
  const [members, setMembers] = useState<ClubMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!club) return;
    setLoading(true);
    setError(null);
    try {
      const actPromise = listClubActivities(club.id, { pageSize: 20 });
      if (mode === 'staff') {
        const [actRes, memRes] = await Promise.all([
          actPromise,
          listClubMembers(club.id, { status: 'active', pageSize: 50 }),
        ]);
        setActivities(actRes.data);
        setMembers(memRes.data);
      } else {
        const actRes = await actPromise;
        setActivities(actRes.data);
        setMembers([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load club details.');
    } finally {
      setLoading(false);
    }
  }, [club, mode]);

  useEffect(() => {
    if (club) {
      void load();
    }
  }, [club, load]);

  if (!club) return null;

  const isFull = club.maxMembers !== null && club.activeCount >= club.maxMembers;
  const myStatus = club.myMembership?.status;

  return (
    <Modal
      open={Boolean(club)}
      onClose={onClose}
      title={club.name}
      description={
        club.coordinatorName
          ? `${CLUB_CATEGORY_LABEL[club.category]} · Coordinated by ${club.coordinatorName}`
          : CLUB_CATEGORY_LABEL[club.category]
      }
      className="max-w-2xl!"
    >
      <div className="space-y-5 max-h-[75vh] overflow-y-auto pr-1">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            variant={CLUB_STATUS_BADGE[club.status].variant}
            label={CLUB_STATUS_BADGE[club.status].label}
          />
          <Badge variant="neutral">
            {club.joinPolicy === 'open' ? 'Open to join' : 'Approval required'}
          </Badge>
          <Badge variant="neutral" icon={<Users className="h-3 w-3" aria-hidden="true" />}>
            {club.maxMembers
              ? `${club.activeCount} / ${club.maxMembers} members`
              : `${club.activeCount} members`}
          </Badge>
          {club.myMembership && (
            <Badge variant={myStatus === 'active' ? 'success' : 'warning'}>
              {myStatus === 'active'
                ? club.myMembership.memberRole === 'lead'
                  ? 'Club lead'
                  : 'Member'
                : 'Request pending'}
            </Badge>
          )}
        </div>

        {club.description && <p className="text-[14px] text-text leading-6">{club.description}</p>}

        {mode === 'student' && club.status === 'active' && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {myStatus === 'active' || myStatus === 'pending' ? (
              <Button
                variant="secondary"
                size="sm"
                loading={busy}
                onClick={() => onLeave && void onLeave(club)}
              >
                {myStatus === 'pending' ? 'Cancel join request' : 'Leave club'}
              </Button>
            ) : (
              <Button
                size="sm"
                loading={busy}
                disabled={isFull}
                onClick={() => onJoin && void onJoin(club)}
              >
                {isFull
                  ? 'Club full'
                  : club.joinPolicy === 'open'
                    ? 'Join club'
                    : 'Request to join'}
              </Button>
            )}
          </div>
        )}

        {error ? (
          <ErrorBanner message={error} onRetry={() => void load()} />
        ) : loading ? (
          <ListSkeleton rows={3} />
        ) : (
          <>
            <section aria-label="Recent club activities" className="space-y-2">
              <h3 className="text-[14px] font-semibold text-text">Recent club activities</h3>
              {activities.length === 0 ? (
                <p className="text-[13px] text-text-2 py-3 border border-border rounded-(--radius-control) px-3 bg-surface-2">
                  No activities posted for this club yet.
                </p>
              ) : (
                <ul className="divide-y divide-divider border border-border rounded-(--radius-control) bg-surface px-3">
                  {activities.map((a) => (
                    <li key={a.id} className="py-3 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[14px] font-medium text-text">{a.title}</span>
                        <Badge variant="neutral">{CLUB_ACTIVITY_TYPE_LABEL[a.activityType]}</Badge>
                      </div>
                      <p className="text-[12px] text-text-2 num flex items-center gap-1">
                        <Calendar className="h-3 w-3" aria-hidden="true" />
                        {formatDate(a.activityDate)}
                        {a.createdByName ? ` · Posted by ${a.createdByName}` : ''}
                      </p>
                      {a.description && <p className="text-[13px] text-text-2">{a.description}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {mode === 'staff' && (
              <section aria-label="Active club members" className="space-y-2">
                <h3 className="text-[14px] font-semibold text-text">
                  Members <span className="text-text-2 font-normal num">({members.length})</span>
                </h3>
                {members.length === 0 ? (
                  <p className="text-[13px] text-text-2 py-3 border border-border rounded-(--radius-control) px-3 bg-surface-2">
                    No active members yet.
                  </p>
                ) : (
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {members.map((m) => (
                      <li
                        key={m.id}
                        className="flex items-center justify-between gap-2 rounded-(--radius-control) border border-border bg-surface px-3 py-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Avatar
                            initials={initialsOf(m.studentName)}
                            name={m.studentName}
                            size="sm"
                            tone="champagne"
                          />
                          <span className="text-[13px] font-medium text-text truncate">
                            {m.studentName}
                          </span>
                        </div>
                        <Badge variant={m.memberRole === 'lead' ? 'terracotta' : 'neutral'}>
                          {m.memberRole === 'lead' ? 'Lead' : 'Member'}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
