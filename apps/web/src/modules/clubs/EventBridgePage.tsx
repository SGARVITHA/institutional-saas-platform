import { ArrowLeft, CalendarPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { opsApi } from '../ops/opsApi';
import type { ClubDetail } from '../ops/opsTypes';

export function EventBridgePage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { session } = useAuth();
  const accessToken = session?.access_token ?? '';
  const clubId = params.get('clubId') ?? '';
  const [club, setClub] = useState<ClubDetail | null>(null);

  useEffect(() => {
    if (!clubId || !accessToken) return;
    void opsApi
      .getClubDetail(accessToken, clubId)
      .then((res) => setClub(res))
      .catch(() => setClub(null));
  }, [accessToken, clubId]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <button
        type="button"
        onClick={() => navigate(clubId ? `/clubs/${clubId}` : '/clubs')}
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-text-2 hover:text-text cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to {club ? club.name : 'Student Clubs'}
      </button>

      <div className="rounded-(--radius-card) border border-border bg-surface p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-(--radius-control) bg-champagne-100 text-terracotta-600">
            <CalendarPlus className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[12px] font-medium uppercase tracking-wider text-text-2">
              Events &amp; Attendance Integration
            </p>
            <h1 className="font-display text-3xl font-semibold text-text">
              Schedule Campus <span className="italic font-medium">Event</span>
            </h1>
          </div>
        </div>

        <div className="mt-5 rounded-(--radius-control) border border-champagne-200 bg-ivory p-4 text-[14px] text-text">
          <p>
            Linked Hosting Club:{' '}
            <span className="font-semibold">{club ? club.name : clubId || 'None specified'}</span>
          </p>
          <p className="mt-1 text-[12px] text-text-2">
            This route bridges Institutional Operations &amp; Clubs into the CampusOps Events &amp;
            Attendance module.
          </p>
        </div>
      </div>
    </div>
  );
}
