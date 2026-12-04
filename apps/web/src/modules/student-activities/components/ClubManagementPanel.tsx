import { useCallback, useEffect, useState } from 'react';
import { Calendar, Check, Pencil, Plus, Shield, Trash2, UserMinus, Users, X } from 'lucide-react';
import { Avatar } from '../../../shared/components/Avatar';
import { Badge } from '../../../shared/components/Badge';
import { Button } from '../../../shared/components/Button';
import { Card } from '../../../shared/components/Card';
import { DataTable, type DataTableColumn } from '../../../shared/components/DataTable';
import { EmptyState } from '../../../shared/components/EmptyState';
import { CLUB_ACTIVITY_TYPE_LABEL, formatDate, initialsOf } from '../format';
import {
  decideMembership,
  listClubActivities,
  listClubMembers,
  removeClubActivity,
  removeClubMember,
  setClubMemberRole,
  type Club,
  type ClubActivity,
  type ClubMember,
} from '../studentActivitiesApi';
import { ClubActivityFormModal } from './ClubActivityFormModal';
import { ConfirmModal } from './ConfirmModal';
import { ErrorBanner, ListSkeleton, SectionHeading } from './ui';

export type ClubManageSection = 'requests' | 'members' | 'activities';

export interface ClubManagementPanelProps {
  club: Club;
  section: ClubManageSection;
  onChanged: (message: string) => void;
}

export function ClubManagementPanel({ club, section, onChanged }: ClubManagementPanelProps) {
  const [members, setMembers] = useState<ClubMember[]>([]);
  const [activities, setActivities] = useState<ClubActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [deciding, setDeciding] = useState<{
    member: ClubMember;
    action: 'approve' | 'reject' | 'remove';
  } | null>(null);
  const [roleBusyId, setRoleBusyId] = useState<string | null>(null);
  const [actFormOpen, setActFormOpen] = useState(false);
  const [editingAct, setEditingAct] = useState<ClubActivity | null>(null);
  const [removingAct, setRemovingAct] = useState<ClubActivity | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (section === 'requests') {
        const res = await listClubMembers(club.id, { status: 'pending', pageSize: 100 });
        setMembers(res.data);
      } else if (section === 'members') {
        const res = await listClubMembers(club.id, { status: 'active', pageSize: 100 });
        setMembers(res.data);
      } else {
        const res = await listClubActivities(club.id, { pageSize: 50 });
        setActivities(res.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load club data.');
    } finally {
      setLoading(false);
    }
  }, [club.id, section]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleToggleRole(m: ClubMember) {
    setRoleBusyId(m.id);
    setError(null);
    const nextRole = m.memberRole === 'lead' ? 'member' : 'lead';
    try {
      await setClubMemberRole(m.id, nextRole);
      onChanged(`${m.studentName} is now a ${nextRole === 'lead' ? 'club lead' : 'member'}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update member role.');
    } finally {
      setRoleBusyId(null);
    }
  }

  const memberColumns: DataTableColumn<ClubMember>[] = [
    {
      key: 'student',
      header: 'Student',
      render: (m) => (
        <div className="flex items-center gap-3">
          <Avatar
            initials={initialsOf(m.studentName)}
            name={m.studentName}
            size="sm"
            tone="champagne"
          />
          <span className="font-medium text-text">{m.studentName}</span>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (m) => (
        <Badge variant={m.memberRole === 'lead' ? 'terracotta' : 'neutral'}>
          {m.memberRole === 'lead' ? 'Lead' : 'Member'}
        </Badge>
      ),
    },
    {
      key: 'joined',
      header: 'Joined',
      render: (m) => (
        <span className="text-text-2 num">{formatDate(m.decidedAt ?? m.requestedAt)}</span>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (m) => (
        <div className="flex justify-end gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            loading={roleBusyId === m.id}
            leftIcon={<Shield className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => void handleToggleRole(m)}
          >
            {m.memberRole === 'lead' ? 'Make member' : 'Make lead'}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<UserMinus className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => setDeciding({ member: m, action: 'remove' })}
          >
            Remove
          </Button>
        </div>
      ),
    },
  ];

  return (
    <Card padding="lg">
      {section === 'requests' && (
        <>
          <SectionHeading
            title={`Join requests · ${club.name}`}
            description="Review student requests to join this club."
          />
          {error ? (
            <ErrorBanner message={error} onRetry={() => void load()} />
          ) : loading ? (
            <ListSkeleton rows={3} />
          ) : members.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" aria-hidden="true" />}
              title="No pending join requests"
              description="New student requests for this club appear here."
            />
          ) : (
            <ul className="divide-y divide-divider">
              {members.map((m) => (
                <li
                  key={m.id}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <Avatar
                      initials={initialsOf(m.studentName)}
                      name={m.studentName}
                      size="md"
                      tone="champagne"
                    />
                    <div>
                      <p className="text-[14px] font-medium text-text">{m.studentName}</p>
                      <p className="text-[12px] text-text-2 num">
                        Requested {formatDate(m.requestedAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<X className="h-3.5 w-3.5" aria-hidden="true" />}
                      onClick={() => setDeciding({ member: m, action: 'reject' })}
                    >
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      leftIcon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}
                      onClick={() => setDeciding({ member: m, action: 'approve' })}
                    >
                      Approve
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {section === 'members' && (
        <>
          <SectionHeading
            title={`Members · ${club.name}`}
            description="Assign student leads or remove members from the club."
          />
          {error ? (
            <ErrorBanner message={error} onRetry={() => void load()} />
          ) : loading ? (
            <ListSkeleton rows={4} />
          ) : members.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" aria-hidden="true" />}
              title="No active members yet"
              description="Approved members appear here."
            />
          ) : (
            <DataTable columns={memberColumns} rows={members} getRowKey={(m) => m.id} />
          )}
        </>
      )}

      {section === 'activities' && (
        <>
          <SectionHeading
            title={`Activities · ${club.name}`}
            description="Post workshops, competitions and meetings to the club feed."
            actions={
              <Button
                size="sm"
                leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
                onClick={() => {
                  setEditingAct(null);
                  setActFormOpen(true);
                }}
              >
                Post activity
              </Button>
            }
          />
          {error ? (
            <ErrorBanner message={error} onRetry={() => void load()} />
          ) : loading ? (
            <ListSkeleton rows={3} />
          ) : activities.length === 0 ? (
            <EmptyState
              icon={<Calendar className="h-5 w-5" aria-hidden="true" />}
              title="No club activities yet"
              description="Post the first event or session for members to follow."
              action={
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingAct(null);
                    setActFormOpen(true);
                  }}
                >
                  Post activity
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-divider">
              {activities.map((a) => (
                <li
                  key={a.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[14px] font-semibold text-text">{a.title}</p>
                      <Badge variant="neutral">{CLUB_ACTIVITY_TYPE_LABEL[a.activityType]}</Badge>
                    </div>
                    <p className="text-[12px] text-text-2 num">
                      {formatDate(a.activityDate)}
                      {a.createdByName ? ` · Posted by ${a.createdByName}` : ''}
                    </p>
                    {a.description && <p className="text-[14px] text-text">{a.description}</p>}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${a.title}`}
                      onClick={() => {
                        setEditingAct(a);
                        setActFormOpen(true);
                      }}
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${a.title}`}
                      onClick={() => setRemovingAct(a)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <ConfirmModal
        open={deciding !== null}
        title={
          deciding?.action === 'approve'
            ? `Approve ${deciding.member.studentName}?`
            : deciding?.action === 'reject'
              ? `Reject ${deciding.member.studentName}?`
              : `Remove ${deciding?.member.studentName ?? ''} from ${club.name}?`
        }
        confirmLabel={
          deciding?.action === 'approve'
            ? 'Approve'
            : deciding?.action === 'reject'
              ? 'Reject'
              : 'Remove'
        }
        confirmVariant={deciding?.action === 'approve' ? 'primary' : 'danger'}
        note={deciding?.action === 'approve' ? 'optional' : 'required'}
        noteLabel={deciding?.action === 'approve' ? 'Note (optional)' : 'Reason'}
        onClose={() => setDeciding(null)}
        onConfirm={async (note) => {
          if (!deciding) return;
          if (deciding.action === 'remove') {
            await removeClubMember(deciding.member.id, note);
            onChanged(`${deciding.member.studentName} removed from ${club.name}.`);
          } else {
            await decideMembership(deciding.member.id, deciding.action, note || undefined);
            onChanged(
              deciding.action === 'approve'
                ? `${deciding.member.studentName} approved for ${club.name}.`
                : `Join request rejected for ${deciding.member.studentName}.`
            );
          }
          await load();
        }}
      />

      <ClubActivityFormModal
        open={actFormOpen}
        clubId={club.id}
        editing={editingAct}
        onClose={() => setActFormOpen(false)}
        onSaved={(act, mode) => {
          onChanged(mode === 'created' ? `Posted "${act.title}".` : `Updated "${act.title}".`);
          void load();
        }}
      />

      <ConfirmModal
        open={removingAct !== null}
        title="Delete this club activity?"
        description={
          removingAct ? `${removingAct.title} (${formatDate(removingAct.activityDate)})` : undefined
        }
        confirmLabel="Delete"
        confirmVariant="danger"
        onClose={() => setRemovingAct(null)}
        onConfirm={async () => {
          if (!removingAct) return;
          await removeClubActivity(club.id, removingAct.id);
          onChanged(`Deleted "${removingAct.title}".`);
          await load();
        }}
      />
    </Card>
  );
}
