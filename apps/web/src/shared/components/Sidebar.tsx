import {
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CalendarCheck,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Layers,
  Palette,
  Settings,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { ROLE_HOME_PATH, type NavIconName, type RoleNavItem } from '../navigation';
import type { RoleMeta } from '../types';
import { cn } from '../utils/cn';
import { Avatar } from './Avatar';

export interface SidebarProps {
  navItems: RoleNavItem[];
  roleMeta: RoleMeta;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

function NavIcon({ icon, className }: { icon: NavIconName; className?: string }) {
  switch (icon) {
    case 'home':
      return <LayoutDashboard className={className} aria-hidden="true" />;
    case 'students':
      return <GraduationCap className={className} aria-hidden="true" />;
    case 'faculty':
    case 'people':
    case 'clubs':
      return <Users className={className} aria-hidden="true" />;
    case 'department':
    case 'academic':
    case 'companies':
      return <Building2 className={className} aria-hidden="true" />;
    case 'attendance':
      return <CalendarCheck className={className} aria-hidden="true" />;
    case 'events':
      return <Calendar className={className} aria-hidden="true" />;
    case 'placements':
    case 'drives':
      return <Briefcase className={className} aria-hidden="true" />;
    case 'analytics':
      return <BarChart3 className={className} aria-hidden="true" />;
    case 'applications':
      return <FileText className={className} aria-hidden="true" />;
    case 'settings':
      return <Settings className={className} aria-hidden="true" />;
    case 'classes':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'leave':
      return <CheckSquare className={className} aria-hidden="true" />;
    case 'modules':
      return <Layers className={className} aria-hidden="true" />;
    case 'profile':
      return <User className={className} aria-hidden="true" />;
  }
}

export function Sidebar({
  navItems,
  roleMeta,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const location = useLocation();
  const isDesignPage = location.pathname === '/design';
  const homePath = ROLE_HOME_PATH[roleMeta.id];

  const navContent = (isMobile: boolean) => {
    const isCompact = !isMobile && collapsed;
    return (
      <div className="flex flex-col h-full bg-ink-900 text-nav-text">
        <div
          className={cn(
            'h-(--topbar-height) px-4 flex items-center justify-between border-b border-ink-800 shrink-0',
            isCompact && 'justify-center px-2'
          )}
        >
          <Link
            to={homePath}
            onClick={onCloseMobile}
            className="flex items-center gap-2.5 text-nav-text font-semibold text-[16px] tracking-[-0.1px]"
          >
            <span className="h-7 w-7 rounded-(--radius-control) bg-ink-800 border border-terracotta-500/40 flex items-center justify-center text-terracotta-500 shrink-0">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            {!isCompact && <span>CampusOps</span>}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="p-1.5 rounded-(--radius-control) text-nav-muted hover:text-nav-text hover:bg-ink-800 cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex p-1.5 rounded-(--radius-control) text-nav-muted hover:text-nav-text hover:bg-ink-800 cursor-pointer"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const isActive = location.pathname === item.href;

            if (!item.implemented) {
              return (
                <span
                  key={item.id}
                  aria-disabled="true"
                  title={isCompact ? `${item.label} (Coming soon)` : undefined}
                  className={cn(
                    'flex items-center justify-between gap-2 px-3 py-2.5 rounded-(--radius-control) text-[14px] font-medium',
                    'text-nav-muted/60 cursor-not-allowed select-none',
                    isCompact && 'justify-center px-2'
                  )}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <NavIcon icon={item.icon} className="h-4 w-4 shrink-0" />
                    {!isCompact && <span className="truncate">{item.label}</span>}
                  </span>
                  {!isCompact && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-ink-800 text-nav-muted shrink-0">
                      Soon
                    </span>
                  )}
                </span>
              );
            }

            return (
              <Link
                key={item.id}
                to={item.href}
                onClick={onCloseMobile}
                aria-current={isActive ? 'page' : undefined}
                title={isCompact ? item.label : undefined}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-(--radius-control) text-[14px] font-medium',
                  'transition-colors duration-150 ease-out',
                  isCompact && 'justify-center px-2',
                  isActive
                    ? 'bg-terracotta-600 text-nav-text'
                    : 'text-nav-muted hover:text-nav-text hover:bg-ink-800'
                )}
              >
                <NavIcon icon={item.icon} className="h-4 w-4 shrink-0" />
                {!isCompact && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}

          <div className="pt-3 mt-3 border-t border-ink-800">
            <Link
              to="/design"
              onClick={onCloseMobile}
              aria-current={isDesignPage ? 'page' : undefined}
              title={isCompact ? 'Design System' : undefined}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-(--radius-control) text-[14px] font-medium',
                'transition-colors duration-150 ease-out',
                isCompact && 'justify-center px-2',
                isDesignPage
                  ? 'bg-terracotta-600 text-nav-text'
                  : 'text-nav-muted hover:text-nav-text hover:bg-ink-800'
              )}
            >
              <Palette className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!isCompact && <span className="truncate">Design System</span>}
            </Link>
          </div>
        </nav>

        <div
          className={cn(
            'p-3 border-t border-ink-800 flex items-center gap-3 shrink-0',
            isCompact && 'justify-center'
          )}
        >
          <Avatar initials={roleMeta.initials} name={roleMeta.userName} size="sm" tone="terracotta" />
          {!isCompact && (
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-nav-text truncate">{roleMeta.userName}</p>
              <p className="text-[11px] text-nav-muted truncate">{roleMeta.userSubtitle}</p>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={cn(
          'hidden lg:block h-dvh shrink-0 transition-[width] duration-200 ease-out',
          collapsed ? 'w-(--sidebar-width-collapsed)' : 'w-(--sidebar-width)'
        )}
      >
        {navContent(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-ink-900/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-(--sidebar-width) max-w-[85vw] h-dvh shadow-lg">
            {navContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
