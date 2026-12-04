import { Building2, Mail, RefreshCw, ShieldCheck, User as UserIcon } from 'lucide-react';
import { Avatar } from '../../shared/components/Avatar';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { Skeleton } from '../../shared/components/Skeleton';
import { Toast } from '../../shared/components/Toast';
import { useProfile } from './useProfile';

export function ProfilePage() {
  const { profile, loading, error, retry } = useProfile();

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-9 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[32px] leading-10 font-semibold text-text">Profile</h1>
        <p className="text-[14px] text-text-2 mt-1">
          Your account and institutional membership details.
        </p>
      </div>

      {error && (
        <div className="space-y-3">
          <Toast tone="danger" title="Could not load profile" description={error} />
          <Button type="button" variant="secondary" onClick={() => void retry()}>
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Retry</span>
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Personal Information */}
        <Card padding="lg">
          <div className="flex items-center gap-4 pb-5 border-b border-border">
            <Avatar
              src={profile.avatarUrl}
              initials={profile.initials}
              name={profile.fullName}
              size="lg"
              tone="terracotta"
              className="h-14 w-14 text-[16px]"
            />
            <div className="min-w-0">
              <h2 className="text-[18px] font-semibold text-text truncate">{profile.fullName}</h2>
              <p className="text-[13px] text-text-2 truncate">{profile.email || 'No email on file'}</p>
            </div>
          </div>

          <dl className="mt-5 space-y-4">
            <div className="flex items-start gap-3">
              <UserIcon className="w-4 h-4 text-text-2 mt-0.5 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <dt className="text-[12px] font-medium text-text-2">Full name</dt>
                <dd className="text-[14px] text-text mt-0.5">{profile.fullName}</dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-text-2 mt-0.5 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <dt className="text-[12px] font-medium text-text-2">Email address</dt>
                <dd className="text-[14px] text-text mt-0.5 break-all">
                  {profile.email || 'Not available'}
                </dd>
              </div>
            </div>

            {profile.id && (
              <div className="pt-2 border-t border-border">
                <dt className="text-[12px] font-medium text-text-2">Account ID</dt>
                <dd className="text-[12px] font-mono text-text-2 mt-0.5 break-all">{profile.id}</dd>
              </div>
            )}
          </dl>
        </Card>

        {/* Institutional Information */}
        <Card padding="lg">
          <div className="pb-4 border-b border-border">
            <h2 className="text-[18px] font-semibold text-text">Institutional Information</h2>
            <p className="text-[13px] text-text-2 mt-0.5">
              Role and workspace scope assigned to your account.
            </p>
          </div>

          <dl className="mt-5 space-y-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-terracotta-600 mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <dt className="text-[12px] font-medium text-text-2">Role</dt>
                <dd className="mt-1">
                  <Badge>{profile.roleLabel}</Badge>
                </dd>
              </div>
            </div>

            {profile.role !== 'platform_admin' && (
              <div className="flex items-start gap-3">
                <Building2 className="w-4 h-4 text-text-2 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <dt className="text-[12px] font-medium text-text-2">Institution</dt>
                  <dd className="text-[14px] text-text mt-0.5">
                    {profile.tenantName ?? 'Not assigned'}
                  </dd>
                </div>
              </div>
            )}
          </dl>
        </Card>
      </div>
    </div>
  );
}
