import { Plus, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../shared/components/Button';
import { EmptyState } from '../../shared/components/EmptyState';
import { SearchInput } from '../../shared/components/SearchInput';
import { Skeleton } from '../../shared/components/Skeleton';
import { useAuth } from '../auth/AuthProvider';
import { opsApi } from '../ops/opsApi';
import { CreateClubModal } from '../ops/OpsModals';
import {
  CLUB_FALLBACK_IMAGES,
  personName,
  type Club,
  type ClubCategory,
  type ClubMembership,
} from '../ops/opsTypes';

const CATEGORIES: Array<'All Clubs' | ClubCategory> = [
  'All Clubs',
  'Technical',
  'Cultural',
  'Sports',
  'Professional Societies',
];

export function ClubsPage() {
  const { session, role } = useAuth();
  const accessToken = session?.access_token ?? '';
  const userId = session?.user?.id ?? '';
  const navigate = useNavigate();

  const [category, setCategory] = useState<'All Clubs' | ClubCategory>('All Clubs');
  const [clubs, setClubs] = useState<Club[]>([]);
  const [memberships, setMemberships] = useState<ClubMembership[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const loadClubs = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const catParam = category === 'All Clubs' ? undefined : category;
      const list = await opsApi.listClubs(accessToken, catParam);
      setClubs(list);

      const details = await Promise.all(
        list.map((c) => opsApi.getClubDetail(accessToken, c.id))
      );
      setMemberships(details.flatMap((d) => d.memberships));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load student clubs.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, category]);

  useEffect(() => {
    void loadClubs();
  }, [loadClubs]);

  async function handleJoin(clubId: string) {
    try {
      await opsApi.joinClub(accessToken, clubId);
      await loadClubs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit join request.');
    }
  }

  const canAdmin = role === 'institution_admin';
  const q = searchQuery.trim().toLowerCase();
  const visibleClubs = clubs.filter(
    (c) =>
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q) ||
      (c.description ?? '').toLowerCase().includes(q)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-divider pb-5">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-widest text-text-2">
            Co-Curricular Societies &amp; Campus Life
          </p>
          <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight text-text">
            Student <span className="italic font-medium">Clubs</span>
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search clubs..."
            className="w-52"
          />
          {canAdmin && (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Create Club
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-(--radius-card) border border-danger/30 bg-champagne-100 px-4 py-3 text-[14px] text-danger">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={[
                'rounded-(--radius-control) border px-3.5 py-1.5 text-[12px] font-medium transition-colors cursor-pointer',
                active
                  ? 'border-terracotta-600 bg-terracotta-600 text-nav-text'
                  : 'border-border bg-surface text-text-2 hover:bg-ivory hover:text-text',
              ].join(' ')}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : visibleClubs.length === 0 ? (
        <EmptyState
          title="No clubs found"
          description="No student clubs match your current filter."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {visibleClubs.map((club) => {
            const clubMembers = memberships.filter((m) => m.club_id === club.id);
            const myMembership = clubMembers.find((m) => m.student_user_id === userId);
            const isManager =
              canAdmin ||
              club.faculty_coordinator_id === userId ||
              (myMembership?.status === 'active' &&
                (myMembership.role === 'president' ||
                  myMembership.role === 'vice_president'));

            const imgSrc = club.banner_url || CLUB_FALLBACK_IMAGES[club.category];

            return (
              <article
                key={club.id}
                className="flex flex-col overflow-hidden rounded-(--radius-card) border border-border bg-surface"
              >
                <div className="relative h-40 w-full overflow-hidden bg-champagne-100">
                  <img
                    src={imgSrc}
                    alt={club.name}
                    className="h-full w-full object-cover sepia-[.15]"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                  <span className="absolute left-4 top-3 rounded-md border border-champagne-200 bg-surface/95 px-2.5 py-0.5 text-[12px] font-semibold text-text">
                    {club.category}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <h2 className="font-display text-2xl font-semibold text-text">
                      {club.name}
                    </h2>
                    <p className="mt-1.5 line-clamp-2 text-[14px] text-text-2">
                      {club.description ?? 'Student-led campus organization.'}
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-divider pt-4">
                    <div className="space-y-0.5 text-[12px] text-text-2">
                      <div>
                        Coordinator:{' '}
                        <span className="font-medium text-text">
                          {personName(club.faculty_coordinator_id)}
                        </span>
                      </div>
                      <div className="num inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-olive" />
                        {clubMembers.filter((m) => m.status === 'active').length} active members
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {!isManager && !myMembership && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void handleJoin(club.id)}
                        >
                          Join Club
                        </Button>
                      )}
                      {myMembership && myMembership.status === 'pending' && (
                        <span className="rounded-md border border-champagne-200 bg-champagne-100 px-2.5 py-1 text-[12px] font-medium text-text-2">
                          Pending Approval
                        </span>
                      )}
                      <Button size="sm" onClick={() => navigate(`/clubs/${club.id}`)}>
                        {isManager ? 'Manage Club' : 'View Club'}
                      </Button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <CreateClubModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        accessToken={accessToken}
        onCreated={() => void loadClubs()}
      />
    </div>
  );
}
