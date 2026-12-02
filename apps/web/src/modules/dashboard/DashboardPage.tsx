import { PageHeader } from '../../shared/components/PageHeader';
import { CURRENT_DATE_LABEL, ROLE_META } from '../../shared/fakeData';
import type { UserRole } from '../../shared/types';
import { WidgetSlot } from '../../shared/widgets/WidgetSlot';

export interface DashboardPageProps {
  userRole: UserRole;
}

export function DashboardPage({ userRole }: DashboardPageProps) {
  const meta = ROLE_META[userRole];
  const eyebrow =
    userRole === 'institution_admin'
      ? CURRENT_DATE_LABEL
      : userRole === 'hod'
        ? `${CURRENT_DATE_LABEL} · CSE Department`
        : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={eyebrow}
        title={meta.greetingTitle}
        subtitle={meta.greetingSubtitle}
      />
      <WidgetSlot role={userRole} slot="home" />
    </div>
  );
}
