import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { Button } from '../../shared/components/Button';
import { EmptyState } from '../../shared/components/EmptyState';
import { Skeleton } from '../../shared/components/Skeleton';
import { useAuth } from './AuthProvider';
import { isValidUserRole } from './authUtils';

function hasPendingInviteToken(): boolean {
  const hash = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const params = new URLSearchParams(hash);
  return Boolean(params.get('token'));
}

export function RouteGuard({ children }: { children: ReactNode }) {
  const { session, tenantId, role, loading, signOut } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-3">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  const hasValidRole = isValidUserRole(role);
  const needsTenant = role !== 'platform_admin';

  if (!hasValidRole || (needsTenant && !tenantId)) {
    if (hasPendingInviteToken()) {
      return <Navigate to={`/claim${window.location.hash}`} replace />;
    }

    return (
      <div className="min-h-screen bg-bg text-text flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <EmptyState
            title="Account not activated"
            description="Your account is not linked to an institution yet. Open your invitation link to claim access, or sign out."
            action={
              <Button variant="primary" onClick={() => void signOut()}>
                Sign Out
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
