import { Bell, Calendar, Menu, Sparkles } from 'lucide-react';
import { CURRENT_DATE_LABEL } from '../fakeData';
import { SearchInput } from './SearchInput';

export interface TopbarProps {
  onOpenMobileMenu: () => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
}

export function Topbar({
  onOpenMobileMenu,
  searchQuery,
  onSearchChange,
}: TopbarProps) {
  return (
    <header className="sticky top-0 z-30 shrink-0">
      {/* Mobile dark header bar (< lg) */}
      <div className="flex lg:hidden items-center justify-between h-14 px-4 bg-ink-900 text-nav-text">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="p-1.5 -ml-1.5 rounded-(--radius-control) text-nav-text hover:bg-ink-800 cursor-pointer"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="flex items-center gap-2 font-semibold text-[15px]">
            <Sparkles className="h-4 w-4 text-terracotta-500" aria-hidden="true" />
            <span>CampusOps</span>
          </div>
        </div>

        <button
          type="button"
          aria-label="Notifications"
          className="relative p-2 rounded-(--radius-control) text-nav-text hover:bg-ink-800 cursor-pointer"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          <span
            className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-terracotta-500"
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Desktop topbar (>= lg) */}
      <div className="hidden lg:flex items-center justify-between gap-4 h-(--topbar-height) px-8 bg-bg border-b border-border">
        <SearchInput
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          onClear={() => onSearchChange('')}
          placeholder="Search across campus..."
          aria-label="Search across campus"
          className="w-full max-w-[320px]"
        />

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-2 h-10 px-3 rounded-(--radius-control) border border-border bg-surface text-[13px] font-medium text-text num whitespace-nowrap">
            <Calendar className="h-4 w-4 text-text-2" aria-hidden="true" />
            <span>{CURRENT_DATE_LABEL}</span>
          </div>

          <button
            type="button"
            aria-label="Notifications"
            className="relative inline-flex items-center justify-center h-10 w-10 rounded-(--radius-control) border border-border bg-surface text-text hover:bg-surface-2 cursor-pointer transition-colors duration-150"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            <span
              className="absolute top-2.5 right-2.5 h-1.5 w-1.5 rounded-full bg-terracotta-600"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    </header>
  );
}
