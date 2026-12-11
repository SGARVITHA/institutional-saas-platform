import { Landmark } from 'lucide-react';
import { Link } from 'react-router-dom';

export function LandingHeader() {
  return (
    <header className="sticky top-0 z-50 h-16 bg-bg border-b border-border">
      <div className="max-w-[1200px] mx-auto h-full px-6 flex items-center justify-between gap-6">
        <a href="#top" className="flex items-center gap-3 shrink-0">
          <span className="w-9 h-9 rounded-[8px] bg-ink-900 text-nav-text flex items-center justify-center border border-terracotta-600/50">
            <Landmark className="w-5 h-5 text-[#FFEDE8]" aria-hidden="true" />
          </span>
          <span className="font-display text-[22px] font-semibold text-text tracking-tight">
            CampusOps
          </span>
        </a>

        <nav className="hidden md:flex items-center gap-8" aria-label="Primary navigation">
          <a
            href="#role-views"
            className="text-[14px] font-medium text-text-2 hover:text-text transition-colors"
          >
            Platform
          </a>
          <a
            href="#modules"
            className="text-[14px] font-medium text-text-2 hover:text-text transition-colors"
          >
            Modules
          </a>
          <Link
            to="/placements-portal"
            className="text-[14px] font-medium text-terracotta-600 hover:underline transition-colors"
          >
            Placements
          </Link>
          <a
            href="#how-it-works"
            className="text-[14px] font-medium text-text-2 hover:text-text transition-colors"
          >
            How it works
          </a>
          <a
            href="#trust"
            className="text-[14px] font-medium text-text-2 hover:text-text transition-colors"
          >
            Trust
          </a>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/login"
            className="px-4 py-2 rounded-[8px] border border-input-border bg-surface text-text hover:bg-surface-2 text-[14px] font-medium transition-colors"
          >
            Log in
          </Link>
          <Link
            to="/request-access"
            className="px-5 py-2 rounded-[8px] bg-terracotta-600 text-nav-text hover:bg-[#8C4A36] text-[14px] font-medium transition-colors"
          >
            Request access
          </Link>
        </div>
      </div>
    </header>
  );
}
