import { Landmark } from 'lucide-react';
import { Link } from 'react-router-dom';

export function LandingFooter() {
  return (
    <footer className="bg-ink-900 text-nav-text border-t border-ink-800 py-10">
      <div className="max-w-[1200px] mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-[8px] bg-ink-800 border border-terracotta-600/40 flex items-center justify-center">
            <Landmark className="w-4 h-4 text-rose" aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-[20px] font-semibold text-nav-text">CampusOps</p>
            <p className="text-[13px] text-nav-muted">Private institutional operations workspace.</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-[12px] font-medium text-nav-muted">
          <a href="#role-views" className="hover:text-nav-text">
            Platform
          </a>
          <a href="#modules" className="hover:text-nav-text">
            Modules
          </a>
          <a href="#how-it-works" className="hover:text-nav-text">
            How it works
          </a>
          <a href="#trust" className="hover:text-nav-text">
            Trust
          </a>
          <Link to="/login" className="hover:text-nav-text">
            Log in
          </Link>
          <a href="#request-access" className="hover:text-nav-text">
            Contact
          </a>
        </div>

        <p className="text-[13px] text-nav-muted">© 2026 CampusOps</p>
      </div>
    </footer>
  );
}
