import { History, Layers, Lock, ShieldCheck, UserCheck } from 'lucide-react';

export function TrustSection() {
  return (
    <section id="trust" className="scroll-mt-16 bg-bg py-16 border-b border-border">
      <div className="max-w-300 mx-auto px-6">
        <div className="text-center max-w-170 mx-auto mb-12">
          <span className="text-[12px] font-medium text-terracotta-600 uppercase tracking-wider">
            Governance &amp; Privacy
          </span>
          <h2 className="font-display text-[36px] leading-11 font-semibold text-text mt-2 text-balance">
            Your institution. Your people.{' '}
            <em className="italic text-terracotta-600 font-semibold">Your workspace.</em>
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left 2 Trust Statements */}
          <div className="lg:col-span-3 flex flex-col gap-8">
            <div className="border-t-2 border-terracotta-600 pt-4">
              <Layers className="w-5 h-5 text-terracotta-600 mb-2" aria-hidden="true" />
              <h3 className="text-[16px] font-semibold text-text">Institutional data isolation</h3>
              <p className="text-[13px] text-text-2 mt-1">
                Every college operates in its own isolated tenant workspace with row-level
                separation.
              </p>
            </div>
            <div className="border-t-2 border-terracotta-600 pt-4">
              <ShieldCheck className="w-5 h-5 text-terracotta-600 mb-2" aria-hidden="true" />
              <h3 className="text-[16px] font-semibold text-text">Role-based access</h3>
              <p className="text-[13px] text-text-2 mt-1">
                Students, faculty, HODs, placement officers, and admins see only what their role
                permits.
              </p>
            </div>
          </div>

          {/* Center Prominent Dark Workspace Illustration */}
          <div className="lg:col-span-6">
            <div className="rounded-[12px] bg-ink-900 text-nav-text p-6 border border-ink-800 shadow-[0_24px_48px_-12px_rgba(48,42,39,0.14),0_4px_16px_-4px_rgba(48,42,39,0.08)] flex flex-col gap-4">
              <div className="flex items-center justify-between pb-4 border-b border-ink-800">
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-[8px] bg-terracotta-600 text-nav-text flex items-center justify-center">
                    <Lock className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-[16px] font-semibold text-nav-text">
                      Private Institution Boundary
                    </p>
                    <p className="text-[11px] text-nav-muted">Tenant-Scoped Workspace</p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-sm bg-terracotta-600 text-nav-text text-[11px] font-medium">
                  RLS Enforced
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[8px] bg-ink-800 p-3">
                  <span className="text-[11px] font-medium text-rose">Membership Gate</span>
                  <p className="text-[13px] text-nav-text mt-1">Verified membership required</p>
                </div>
                <div className="rounded-[8px] bg-ink-800 p-3">
                  <span className="text-[11px] font-medium text-rose">Role Scopes</span>
                  <p className="text-[13px] text-nav-text mt-1">5 institutional permission tiers</p>
                </div>
              </div>

              <div className="rounded-[8px] bg-ink-800 p-4 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-nav-muted">Audit Log</span>
                  <span className="text-[11px] font-medium text-rose">Recorded</span>
                </div>
                <div className="flex items-center justify-between text-[13px] text-nav-text tabular-nums pt-2 border-t border-nav-text/10">
                  <span>10:14 AM · Membership claim verified</span>
                  <span className="text-nav-muted">Institution Admin</span>
                </div>
                <div className="flex items-center justify-between text-[13px] text-nav-text tabular-nums">
                  <span>09:40 AM · CSV roster imported</span>
                  <span className="text-nav-muted">Institution Admin</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right 2 Trust Statements */}
          <div className="lg:col-span-3 flex flex-col gap-8">
            <div className="border-t-2 border-terracotta-600 pt-4">
              <UserCheck className="w-5 h-5 text-terracotta-600 mb-2" aria-hidden="true" />
              <h3 className="text-[16px] font-semibold text-text">
                Verified institutional membership
              </h3>
              <p className="text-[13px] text-text-2 mt-1">
                Only users with a provisioned institutional membership can access the workspace.
              </p>
            </div>
            <div className="border-t-2 border-terracotta-600 pt-4">
              <History className="w-5 h-5 text-terracotta-600 mb-2" aria-hidden="true" />
              <h3 className="text-[16px] font-semibold text-text">Audit logging</h3>
              <p className="text-[13px] text-text-2 mt-1">
                Administrative actions, roster imports, and approvals stay traceable.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
