import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../shared/components/Button';
import { EmptyState } from '../../shared/components/EmptyState';
import { ROLE_HOME_PATH } from '../../shared/navigation';
import { useAuth } from '../auth/AuthProvider';

export function ForbiddenPage() {
  const { role } = useAuth();
  const homePath = role ? ROLE_HOME_PATH[role] : '/login';

  return (
    <div className="py-12 flex items-center justify-center">
      <div className="w-full max-w-md">
        <EmptyState
          icon={<ShieldAlert className="h-5 w-5 text-danger" aria-hidden="true" />}
          title="403 — Access Denied"
          description="You do not have permission to view this page with your current institutional role."
          action={
            <Link to={homePath}>
              <Button variant="primary">Return to Your Home</Button>
            </Link>
          }
        />
      </div>
    </div>
  );
}
