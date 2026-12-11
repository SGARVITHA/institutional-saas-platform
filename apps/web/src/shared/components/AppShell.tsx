import { useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useProfile } from '../../modules/profile/useProfile';
import { ROLE_META } from '../fakeData';
import { getNavForRole, getStudentPlacementNav } from '../navigation';
import type { UserRole } from '../types';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export interface AppShellProps {
  role: UserRole;
  children: ReactNode;
}

export function AppShell({ role, children }: AppShellProps) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const roleMeta = ROLE_META[role];
  const isStudentPlacements =
    role === 'student' && location.pathname.startsWith('/student/placements');
  const navItems = isStudentPlacements ? getStudentPlacementNav() : getNavForRole(role);
  const { profile } = useProfile();

  return (
    <div className="h-dvh flex bg-bg text-text overflow-hidden">
      <Sidebar
        navItems={navItems}
        roleMeta={roleMeta}
        profile={profile}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col h-dvh overflow-y-auto overflow-x-hidden">
        <Topbar
          onOpenMobileMenu={() => setMobileOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        <main className="flex-1 px-4 py-5 lg:px-8 lg:py-6">
          <div className="max-w-7xl mx-auto w-full">{children}</div>
        </main>
      </div>
    </div>
  );
}
