import {
  BarChart3,
  Briefcase,
  Building2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Avatar } from '../../shared/components/Avatar';
import { cn } from '../../shared/utils/cn';
import type { UserRole } from '../../shared/types';
import { AnalyticsPage } from './AnalyticsPage';
import { ApplicationsPage } from './ApplicationsPage';
import { CompaniesPage } from './CompaniesPage';
import { DriveDetailPage } from './DriveDetailPage';
import { DrivesPage } from './DrivesPage';
import { PlacementOfficerHome } from './PlacementOfficerHome';
import { PlacementContextProvider } from './PlacementPathContext';
import {
  getPrototypeRole,
  setPrototypeSession,
  type PrototypeDemoRole,
} from './prototypeStore';
import { StudentPlacementsPage } from './StudentPlacementsPage';

const PROTO_NAV: Record<
  PrototypeDemoRole,
  Array<{ label: string; to: string; icon: 'home' | 'drives' | 'companies' | 'apps' | 'analytics' | 'student' }>
> = {
  placement_officer: [
    { label: 'Home', to: '/prototype/placements', icon: 'home' },
    { label: 'Drives', to: '/prototype/placements/drives', icon: 'drives' },
    { label: 'Companies', to: '/prototype/placements/companies', icon: 'companies' },
    { label: 'Applications', to: '/prototype/placements/applications', icon: 'apps' },
    { label: 'Analytics', to: '/prototype/placements/analytics', icon: 'analytics' },
  ],
  hod: [
    { label: 'Oversight Home', to: '/prototype/placements', icon: 'home' },
    { label: 'Drives (Read-Only)', to: '/prototype/placements/drives', icon: 'drives' },
    { label: 'Companies (Read-Only)', to: '/prototype/placements/companies', icon: 'companies' },
    { label: 'Applications (Read-Only)', to: '/prototype/placements/applications', icon: 'apps' },
    { label: 'Analytics', to: '/prototype/placements/analytics', icon: 'analytics' },
  ],
  student: [
    { label: 'Placements Portal', to: '/prototype/placements/student', icon: 'student' },
  ],
};

function ProtoIcon({ icon }: { icon: string }) {
  const cls = 'h-4 w-4 shrink-0';
  switch (icon) {
    case 'home':
      return <LayoutDashboard className={cls} aria-hidden="true" />;
    case 'drives':
      return <Briefcase className={cls} aria-hidden="true" />;
    case 'companies':
      return <Building2 className={cls} aria-hidden="true" />;
    case 'apps':
      return <FileText className={cls} aria-hidden="true" />;
    case 'analytics':
      return <BarChart3 className={cls} aria-hidden="true" />;
    default:
      return <GraduationCap className={cls} aria-hidden="true" />;
  }
}

export function PlacementsPrototypePage() {
  const location = useLocation();
  const navigate = useNavigate();

  const [role, setRole] = useState<PrototypeDemoRole>(() =>
    location.pathname.endsWith('/student') ? 'student' : getPrototypeRole()
  );
  const [mobileOpen, setMobileOpen] = useState(false);

  // Enable prototype mode synchronously and clean up ONLY on unmount (empty deps)
  // so React StrictMode remounts and role switches never briefly clear prototypeEnabled.
  setPrototypeSession(true, role);
  useEffect(() => {
    setPrototypeSession(true);
    return () => {
      setPrototypeSession(false);
    };
  }, []);

  useEffect(() => {
    setPrototypeSession(true, role);
  }, [role]);

  function handleRoleSwitch(nextRole: PrototypeDemoRole) {
    setRole(nextRole);
    setPrototypeSession(true, nextRole);
    if (nextRole === 'student') {
      navigate('/prototype/placements/student');
    } else if (location.pathname === '/prototype/placements/student') {
      navigate('/prototype/placements');
    }
  }

  function handleDemoSignOut() {
    setPrototypeSession(false);
    navigate('/login');
  }

  const navItems = PROTO_NAV[role];

  const profileInfo: Record<PrototypeDemoRole, { name: string; sub: string; initials: string }> = {
    placement_officer: { name: 'Demo Placement Officer', sub: 'RMKEC Demo · Placement Cell', initials: 'PO' },
    student: { name: 'Aarav Krishnan', sub: '22CSE104 · B.E. CSE (8.75 CGPA)', initials: 'AK' },
    hod: { name: 'Demo HOD (CSE)', sub: 'RMKEC Demo · Oversight View', initials: 'HD' },
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-ink-900 text-nav-text">
      <div className="h-(--topbar-height) px-4 flex items-center justify-between border-b border-ink-800 shrink-0">
        <Link
          to={role === 'student' ? '/prototype/placements/student' : '/prototype/placements'}
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 text-nav-text font-semibold text-[16px] tracking-[-0.1px]"
        >
          <span className="h-7 w-7 rounded-(--radius-control) bg-ink-800 border border-terracotta-500/40 flex items-center justify-center text-terracotta-500">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <span>CampusOps</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-(--radius-control) text-nav-muted hover:text-nav-text"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Prototype navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const isActive =
            location.pathname === item.to ||
            (item.to !== '/prototype/placements' && location.pathname.startsWith(`${item.to}/`));
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-(--radius-control) text-[14px] font-medium transition-colors',
                isActive
                  ? 'bg-terracotta-600 text-nav-text'
                  : 'text-nav-muted hover:text-nav-text hover:bg-ink-800'
              )}
            >
              <ProtoIcon icon={item.icon} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-ink-800 space-y-2 shrink-0">
        <div className="flex items-center gap-3 p-1.5">
          <Avatar
            initials={profileInfo[role].initials}
            name={profileInfo[role].name}
            size="sm"
            tone="terracotta"
          />
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-nav-text truncate">{profileInfo[role].name}</p>
            <p className="text-[11px] text-nav-muted truncate">{profileInfo[role].sub}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDemoSignOut}
          className="w-full flex items-center gap-3 px-2.5 py-2 rounded-(--radius-control) text-[13px] font-medium text-nav-muted hover:text-nav-text hover:bg-ink-800 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <PlacementContextProvider basePath="/prototype/placements" roleOverride={role as UserRole}>
      <div className="h-dvh flex bg-bg text-text overflow-hidden">
        <aside className="hidden lg:block w-(--sidebar-width) h-dvh shrink-0">
          {renderSidebarContent()}
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-ink-900/50"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 w-(--sidebar-width) max-w-[85vw] h-dvh shadow-lg">
              {renderSidebarContent()}
            </aside>
          </div>
        )}

        <div className="flex-1 min-w-0 flex flex-col h-dvh overflow-y-auto overflow-x-hidden">
          <header className="sticky top-0 z-30 shrink-0 bg-bg border-b border-border px-4 lg:px-8 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
                className="lg:hidden p-1.5 rounded-(--radius-control) border border-border text-text"
              >
                <Menu className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap ml-auto">
              <span className="text-[12px] text-text-2 font-medium">View as:</span>
              {(
                [
                  { id: 'placement_officer', label: 'Placement Officer' },
                  { id: 'student', label: 'Student' },
                  { id: 'hod', label: 'HOD Oversight' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleRoleSwitch(opt.id)}
                  className={cn(
                    'h-8 px-3 rounded-(--radius-control) text-[12px] font-medium border cursor-pointer transition-colors',
                    role === opt.id
                      ? 'bg-terracotta-600 text-nav-text border-terracotta-600'
                      : 'bg-surface text-text border-border hover:bg-surface-2'
                  )}
                >
                  {opt.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleDemoSignOut}
                className="h-8 px-3 rounded-(--radius-control) text-[12px] font-medium border border-border bg-surface text-text hover:bg-surface-2 cursor-pointer ml-1"
              >
                Sign Out
              </button>
            </div>
          </header>

          <main className="flex-1 px-4 py-5 lg:px-8 lg:py-6">
            <div className="max-w-7xl mx-auto w-full">
              <Routes>
                <Route
                  path="/"
                  element={
                    role === 'student' ? <StudentPlacementsPage /> : <PlacementOfficerHome />
                  }
                />
                <Route path="/drives" element={<DrivesPage />} />
                <Route path="/drives/:id" element={<DriveDetailPage />} />
                <Route path="/companies" element={<CompaniesPage />} />
                <Route path="/applications" element={<ApplicationsPage />} />
                <Route path="/analytics" element={<AnalyticsPage />} />
                <Route path="/student" element={<StudentPlacementsPage />} />
                <Route path="*" element={<Navigate to="/prototype/placements" replace />} />
              </Routes>
            </div>
          </main>
        </div>
      </div>
    </PlacementContextProvider>
  );
}
