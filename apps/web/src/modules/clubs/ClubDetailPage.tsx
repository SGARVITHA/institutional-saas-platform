import {
  ArrowLeft,
  Award,
  CalendarPlus,
  Check,
  ImagePlus,
  Megaphone,
  Pencil,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../shared/components/Button';
import { EmptyState } from '../../shared/components/EmptyState';
import { Modal } from '../../shared/components/Modal';
import { Skeleton } from '../../shared/components/Skeleton';
import { useAuth } from '../auth/AuthProvider';
import { opsApi } from '../ops/opsApi';
import {
  CLUB_FALLBACK_IMAGES,
  COORDINATOR_OPTIONS,
  STUDENT_OPTIONS,
  WARM_BANNER_PRESETS,
  personName,
  type ActivityType,
  type ClubAnnouncement,
  type ClubCategory,
  type ClubDetail,
  type ClubMemberRole,
  type StudentActivityLog,
} from '../ops/opsTypes';

export function ClubDetailPage() {
  const { id: clubId = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { session, role } = useAuth();
  const accessToken = session?.access_token ?? '';
  const userId = session?.user?.id ?? '';

  const [tab, setTab] = useState<'roster' | 'activities'>('roster');
  const [club, setClub] = useState<ClubDetail | null>(null);
  const [activities, setActivities] = useState<StudentActivityLog[]>([]);
  const [announcements, setAnnouncements] = useState<ClubAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [studentUserId, setStudentUserId] = useState(STUDENT_OPTIONS[0]?.[0] ?? '');
  const [title, setTitle] = useState('');
  const [activityType, setActivityType] = useState<ActivityType>('Workshop');
  const [activityDate, setActivityDate] = useState('2027-02-15');
  const [submitting, setSubmitting] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState<ClubCategory>('Technical');
  const [editDescription, setEditDescription] = useState('');
  const [editCoordinatorId, setEditCoordinatorId] = useState('');
  const [editBannerUrl, setEditBannerUrl] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingClub, setSavingClub] = useState(false);

  const [announceModalOpen, setAnnounceModalOpen] = useState(false);
  const [announceTitle, setAnnounceTitle] = useState('');
  const [announceMessage, setAnnounceMessage] = useState('');
  const [postingAnnounce, setPostingAnnounce] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!clubId || !accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const [clubRes, actRes, annRes] = await Promise.all([
        opsApi.getClubDetail(accessToken, clubId),
        opsApi.listClubActivities(accessToken, clubId),
        opsApi.listClubAnnouncements(accessToken, clubId),
      ]);
      setClub(clubRes);
      setActivities(actRes);
      setAnnouncements(annRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load club details.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, clubId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (error || !club) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/clubs')}
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-text-2 hover:text-text cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Student Clubs
        </button>
        <div className="rounded-(--radius-card) border border-danger/30 bg-champagne-100 p-6 text-[14px] text-danger">
          {error ?? 'Club not found.'}
        </div>
      </div>
    );
  }

  const myMembership = club.memberships.find((m) => m.student_user_id === userId);
  const canManageClub =
    role === 'institution_admin' ||
    club.faculty_coordinator_id === userId ||
    (myMembership?.status === 'active' &&
      (myMembership.role === 'president' || myMembership.role === 'vice_president'));

  function openEditModal() {
    if (!club) return;
    setEditName(club.name);
    setEditCategory(club.category);
    setEditDescription(club.description ?? '');
    setEditCoordinatorId(club.faculty_coordinator_id ?? '');
    setEditBannerUrl(club.banner_url ?? CLUB_FALLBACK_IMAGES[club.category]);
    setEditError(null);
    setEditModalOpen(true);
  }

  function handleBannerFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_200_000) {
      setEditError('Please choose an image smaller than 1.2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEditBannerUrl(reader.result);
        setEditError(null);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveClub(e: FormEvent) {
    e.preventDefault();
    setSavingClub(true);
    setEditError(null);
    try {
      await opsApi.updateClub(accessToken, clubId, {
        name: editName.trim(),
        category: editCategory,
        description: editDescription.trim() || null,
        faculty_coordinator_id: editCoordinatorId || null,
        banner_url: editBannerUrl.trim() || null,
      });
      setEditModalOpen(false);
      await loadDetail();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update club details.');
    } finally {
      setSavingClub(false);
    }
  }

  async function handlePostAnnouncement(e: FormEvent) {
    e.preventDefault();
    setPostingAnnounce(true);
    try {
      await opsApi.createClubAnnouncement(accessToken, clubId, {
        title: announceTitle.trim(),
        message: announceMessage.trim(),
      });
      setAnnounceTitle('');
      setAnnounceMessage('');
      setAnnounceModalOpen(false);
      await loadDetail();
    } finally {
      setPostingAnnounce(false);
    }
  }

  async function handleApprove(membershipId: string) {
    await opsApi.updateClubMembership(accessToken, clubId, membershipId, {
      status: 'active',
    });
    await loadDetail();
  }

  async function handleRoleChange(membershipId: string, nextRole: ClubMemberRole) {
    await opsApi.updateClubMembership(accessToken, clubId, membershipId, {
      role: nextRole,
    });
    await loadDetail();
  }

  async function handleLogActivity(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await opsApi.createClubActivity(accessToken, clubId, {
        student_user_id: studentUserId,
        title: title.trim(),
        activity_type: activityType,
        activity_date: activityDate,
      });
      setTitle('');
      setLogModalOpen(false);
      await loadDetail();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <button
          type="button"
          onClick={() => navigate('/clubs')}
          className="mb-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-text-2 hover:text-text cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Student Clubs
        </button>

        <div className="overflow-hidden rounded-(--radius-card) border border-border bg-surface">
          <div className="h-48 w-full overflow-hidden bg-champagne-100">
            <img
              src={club.banner_url || CLUB_FALLBACK_IMAGES[club.category]}
              alt={club.name}
              className="h-full w-full object-cover sepia-[.12]"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
          <div className="flex flex-wrap items-end justify-between gap-4 p-6">
            <div>
              <span className="inline-block rounded-md border border-champagne-200 bg-champagne-100 px-2.5 py-0.5 text-[12px] font-semibold text-text">
                {club.category}
              </span>
              <h1 className="mt-2 font-display text-4xl font-semibold text-text">
                {club.name}
              </h1>
              <p className="mt-1 max-w-2xl text-[14px] text-text-2">{club.description}</p>
              <p className="mt-2 text-[12px] text-text-2">
                Faculty Coordinator:{' '}
                <span className="font-semibold text-text">
                  {personName(club.faculty_coordinator_id)}
                </span>
              </p>
            </div>

            {canManageClub && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-(--radius-control) border border-success/30 bg-success/10 px-3 py-1.5 text-[12px] font-medium text-success">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Manager Access
                </span>
                <Button variant="secondary" size="sm" onClick={openEditModal}>
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Club Details
                </Button>
                <Button size="sm" onClick={() => setLogModalOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Log Activity
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      <section className="rounded-(--radius-card) border border-border bg-ivory p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-divider pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-(--radius-control) bg-champagne-100 text-terracotta-600">
              <Megaphone className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div>
              <h2 className="font-display text-2xl font-semibold text-text">
                Club Announcements
              </h2>
              <p className="text-[12px] text-text-2">
                Updates, auditions, and upcoming event notices for members.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/events/new?clubId=${club.id}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-(--radius-control) border border-border bg-surface px-3 text-[12px] font-medium text-text hover:bg-surface-2"
            >
              <CalendarPlus className="h-3.5 w-3.5 text-terracotta-600" />
              Schedule Campus Event →
            </Link>
            {canManageClub && (
              <Button size="sm" onClick={() => setAnnounceModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Post Announcement
              </Button>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {announcements.map((item) => (
            <div
              key={item.id}
              className="rounded-(--radius-card) border border-border bg-surface p-4"
            >
              <div className="flex items-center justify-between gap-2 text-[12px] text-text-2">
                <span className="font-medium text-text-2">
                  {personName(item.author_user_id)}
                </span>
                <span className="num">{item.created_at.slice(0, 10)}</span>
              </div>
              <h3 className="mt-1.5 text-[14px] font-semibold text-text">{item.title}</h3>
              <p className="mt-1 text-[12px] leading-relaxed text-text-2">{item.message}</p>
            </div>
          ))}
          {announcements.length === 0 && (
            <div className="col-span-full rounded-(--radius-card) border border-border bg-surface p-6 text-center text-[12px] text-text-2">
              No announcements posted for this club yet.
            </div>
          )}
        </div>
      </section>

      <div className="flex gap-6 border-b border-divider">
        <button
          type="button"
          onClick={() => setTab('roster')}
          className={[
            'border-b-2 pb-3 text-[14px] font-medium transition-colors cursor-pointer',
            tab === 'roster'
              ? 'border-terracotta-600 text-text'
              : 'border-transparent text-text-2 hover:text-text',
          ].join(' ')}
        >
          Memberships Roster ({club.memberships.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('activities')}
          className={[
            'border-b-2 pb-3 text-[14px] font-medium transition-colors cursor-pointer',
            tab === 'activities'
              ? 'border-terracotta-600 text-text'
              : 'border-transparent text-text-2 hover:text-text',
          ].join(' ')}
        >
          Activity Log ({activities.length})
        </button>
      </div>

      {tab === 'roster' && (
        <div className="overflow-hidden rounded-(--radius-card) border border-border bg-surface">
          {club.memberships.length === 0 ? (
            <EmptyState title="No members yet" description="No students have joined this club." />
          ) : (
            <table className="w-full border-collapse text-left text-[14px]">
              <thead>
                <tr className="border-b border-divider bg-ivory/80 text-[12px] font-medium uppercase tracking-wider text-text-2">
                  <th className="px-6 py-3">Student</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  {canManageClub && <th className="px-6 py-3 text-right">Governance Controls</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-divider">
                {club.memberships.map((m) => (
                  <tr key={m.id} className="hover:bg-ivory/60">
                    <td className="px-6 py-3.5 font-medium text-text">
                      {personName(m.student_user_id)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={[
                          'inline-block rounded-md px-2.5 py-0.5 text-[12px] font-semibold capitalize',
                          m.role === 'president'
                            ? 'border border-terracotta-600/30 bg-terracotta-600/15 text-terracotta-600'
                            : m.role === 'vice_president'
                              ? 'border border-champagne-200 bg-champagne-100 text-text'
                              : 'border border-border bg-ivory text-text-2',
                        ].join(' ')}
                      >
                        {m.role.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={[
                          'inline-block rounded-md px-2 py-0.5 text-[12px] font-medium capitalize',
                          m.status === 'active'
                            ? 'bg-success/15 text-success'
                            : 'bg-champagne-100 text-text-2',
                        ].join(' ')}
                      >
                        {m.status}
                      </span>
                    </td>
                    {canManageClub && (
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          {m.status === 'pending' && (
                            <Button
                              size="sm"
                              onClick={() => void handleApprove(m.id)}
                            >
                              <Check className="h-3 w-3" />
                              Approve
                            </Button>
                          )}
                          <select
                            aria-label={`Assign role for ${personName(m.student_user_id)}`}
                            value={m.role}
                            onChange={(e) =>
                              void handleRoleChange(m.id, e.target.value as ClubMemberRole)
                            }
                            className="rounded-(--radius-control) border border-input-border bg-surface px-2.5 py-1 text-[12px] text-text focus:border-terracotta-600 focus:outline-none"
                          >
                            <option value="member">Member</option>
                            <option value="vice_president">Vice President</option>
                            <option value="president">President</option>
                          </select>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'activities' && (
        <div className="space-y-3">
          {activities.map((act) => (
            <div
              key={act.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-(--radius-card) border border-border bg-surface px-5 py-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md border border-champagne-200 bg-champagne-100 px-2 py-0.5 text-[12px] font-semibold text-text">
                    <Award className="h-3 w-3 text-terracotta-600" />
                    {act.activity_type}
                  </span>
                  <span className="num text-[12px] text-text-2">{act.activity_date}</span>
                </div>
                <h3 className="mt-1.5 text-[14px] font-semibold text-text">{act.title}</h3>
                <p className="mt-0.5 text-[12px] text-text-2">
                  Participant:{' '}
                  <span className="font-medium text-text">
                    {personName(act.student_user_id)}
                  </span>
                  {act.verified_by && ` • Verified by ${personName(act.verified_by)}`}
                </p>
              </div>
            </div>
          ))}
          {activities.length === 0 && (
            <EmptyState
              title="No activities logged"
              description="No activities logged for this club yet."
            />
          )}
        </div>
      )}

      <Modal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Edit Club Details"
        description="Update club profile, faculty coordinator, or warm campus banner."
        className="max-w-lg"
      >
        <form onSubmit={handleSaveClub} className="space-y-4">
          {editError && (
            <div className="rounded-(--radius-control) border border-danger/40 bg-champagne-100 px-3 py-2 text-[12px] text-danger">
              {editError}
            </div>
          )}
          <div>
            <label className="mb-1 block text-[12px] font-medium text-text-2">Club Name</label>
            <input
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[12px] font-medium text-text-2">Category</label>
              <select
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value as ClubCategory)}
                className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
              >
                <option value="Technical">Technical</option>
                <option value="Cultural">Cultural</option>
                <option value="Sports">Sports</option>
                <option value="Professional Societies">Professional Societies</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium text-text-2">
                Faculty Coordinator
              </label>
              <select
                value={editCoordinatorId}
                onChange={(e) => setEditCoordinatorId(e.target.value)}
                className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
              >
                <option value="">Unassigned</option>
                {COORDINATOR_OPTIONS.map(([id, info]) => (
                  <option key={id} value={id}>
                    {info.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-text-2">Description</label>
            <textarea
              rows={3}
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
            />
          </div>

          <div className="space-y-2 rounded-(--radius-control) border border-border bg-ivory p-3">
            <div className="flex items-center justify-between">
              <label className="text-[12px] font-semibold text-text">Club Banner Image</label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-(--radius-control) border border-border bg-surface px-2.5 py-1 text-[12px] font-medium text-text hover:bg-surface-2">
                <ImagePlus className="h-3.5 w-3.5 text-terracotta-600" />
                Upload Local Image
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleBannerFileChange}
                  className="hidden"
                />
              </label>
            </div>
            <input
              value={editBannerUrl}
              onChange={(e) => setEditBannerUrl(e.target.value)}
              placeholder="https://... or upload an image file"
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-1.5 text-[12px] text-text focus:border-terracotta-600 focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {WARM_BANNER_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setEditBannerUrl(preset.url)}
                  className="rounded-md border border-champagne-200 bg-surface px-2 py-1 text-[12px] font-medium text-text hover:bg-champagne-100 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            {editBannerUrl && (
              <div className="h-24 w-full overflow-hidden rounded-(--radius-control) border border-border bg-champagne-100">
                <img
                  src={editBannerUrl}
                  alt="Banner preview"
                  className="h-full w-full object-cover sepia-[.12]"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={savingClub}>
              {savingClub ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={announceModalOpen}
        onClose={() => setAnnounceModalOpen(false)}
        title="Post Club Announcement"
        description="Share updates, auditions, or event calls with club members."
        className="max-w-lg"
      >
        <form onSubmit={handlePostAnnouncement} className="space-y-4">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-text-2">
              Announcement Title
            </label>
            <input
              required
              value={announceTitle}
              onChange={(e) => setAnnounceTitle(e.target.value)}
              placeholder="e.g. Weekly Workshop Moved to Lab 2"
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-text-2">Message</label>
            <textarea
              required
              rows={3}
              value={announceMessage}
              onChange={(e) => setAnnounceMessage(e.target.value)}
              placeholder="Details, venue, timing, and registration instructions..."
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAnnounceModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={postingAnnounce}>
              {postingAnnounce ? 'Posting...' : 'Publish Announcement'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        title="Log Verified Club Activity"
        description="Record student participation and attach verified credit to their profile."
        className="max-w-lg"
      >
        <form onSubmit={handleLogActivity} className="space-y-4">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-text-2">
              Participating Student
            </label>
            <select
              required
              value={studentUserId}
              onChange={(e) => setStudentUserId(e.target.value)}
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
            >
              {STUDENT_OPTIONS.map(([id, info]) => (
                <option key={id} value={id}>
                  {info.name} ({info.title})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-text-2">
              Activity Title
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Cloud Native Workshop"
              className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[12px] font-medium text-text-2">
                Activity Type
              </label>
              <select
                value={activityType}
                onChange={(e) => setActivityType(e.target.value as ActivityType)}
                className="w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
              >
                <option value="Workshop">Workshop</option>
                <option value="Hackathon">Hackathon</option>
                <option value="Seminar">Seminar</option>
                <option value="Volunteering">Volunteering</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium text-text-2">Date</label>
              <input
                required
                type="date"
                value={activityDate}
                onChange={(e) => setActivityDate(e.target.value)}
                className="num w-full rounded-(--radius-control) border border-input-border bg-surface px-3 py-2 text-[14px] text-text focus:border-terracotta-600 focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setLogModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Logging...' : 'Save Activity'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
