import { ArrowRight, Briefcase, GraduationCap, Landmark, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { ROLE_HOME_PATH } from '../../shared/navigation';
import { useAuth } from '../auth/AuthProvider';

export function PlacementsEntryPage() {
  const { session, role, signOut } = useAuth();

  return (
    <div className="min-h-screen bg-bg text-text flex flex-col">
      <header className="h-16 bg-bg border-b border-border">
        <div className="max-w-5xl mx-auto h-full px-6 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-[8px] bg-ink-900 text-nav-text flex items-center justify-center border border-terracotta-600/50">
              <Landmark className="w-5 h-5 text-[#FFEDE8]" aria-hidden="true" />
            </span>
            <div>
              <span className="font-display text-[20px] font-semibold text-text tracking-tight block leading-none">
                CampusOps
              </span>
              <span className="text-[11px] font-medium text-terracotta-600">
                EduVista Placements
              </span>
            </div>
          </Link>

          <Link
            to="/"
            className="text-[13px] font-medium text-text-2 hover:text-text transition-colors"
          >
            Back to CampusOps
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-4xl space-y-8">
          <div className="text-center space-y-2 max-w-2xl mx-auto">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-terracotta-600 uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              Role-Scoped Institutional Access
            </span>
            <h1 className="font-display text-[36px] leading-11 font-semibold text-text">
              EduVista Placements Portal
            </h1>
            <p className="text-[15px] text-text-2">
              Select your portal experience to continue to institutional authentication. Your actual
              access is verified from your assigned database role and institution membership.
            </p>
          </div>

          {session && role && (
            <Card variant="tinted" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="text-[14px] font-semibold text-text">
                  You are currently signed in as <span className="text-terracotta-600">{role}</span>.
                </p>
                <p className="text-[13px] text-text-2 mt-0.5">
                  {role === 'placement_officer'
                    ? 'Proceed directly to the Placement Officer dashboard, or sign out to switch accounts.'
                    : role === 'student'
                      ? 'Proceed directly to the Student Placements portal, or sign out to switch accounts.'
                      : 'Your current institutional role does not grant Placement Officer or Student portal access.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {role === 'placement_officer' && (
                  <Link to="/placements">
                    <Button variant="primary">Open Officer Dashboard</Button>
                  </Link>
                )}
                {role === 'student' && (
                  <Link to="/student/placements">
                    <Button variant="primary">Open Student Placements</Button>
                  </Link>
                )}
                {role !== 'placement_officer' && role !== 'student' && (
                  <Link to={ROLE_HOME_PATH[role]}>
                    <Button variant="secondary">Go to Your Home</Button>
                  </Link>
                )}
                <Button variant="secondary" onClick={() => void signOut()}>
                  Sign Out
                </Button>
              </div>
            </Card>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card padding="lg" className="flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="w-11 h-11 rounded-(--radius-control) bg-ivory border border-border flex items-center justify-center text-terracotta-600">
                  <Briefcase className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="font-display text-[24px] font-semibold text-text">
                  Placement Officer
                </h2>
                <p className="text-[14px] text-text-2 leading-6">
                  Manage partner companies, publish placement drives, configure academic eligibility
                  rules, review applicants, schedule interviews, issue offers, and export analytics.
                </p>
              </div>

              <Link
                to="/login?portal=placements&role=placement_officer"
                className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-(--radius-control) bg-terracotta-600 text-nav-text text-[14px] font-medium hover:opacity-90 transition-opacity"
              >
                Sign in as Placement Officer
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </Card>

            <Card padding="lg" className="flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="w-11 h-11 rounded-(--radius-control) bg-surface-2 border border-border flex items-center justify-center text-terracotta-600">
                  <GraduationCap className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="font-display text-[24px] font-semibold text-text">Student</h2>
                <p className="text-[14px] text-text-2 leading-6">
                  Explore open placement drives, verify your academic eligibility, submit or
                  withdraw applications, track interview schedules, and accept or decline offers.
                </p>
              </div>

              <Link
                to="/login?portal=placements&role=student"
                className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-(--radius-control) border border-input-border bg-surface text-text hover:bg-surface-2 text-[14px] font-medium transition-colors"
              >
                Sign in as Student
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
