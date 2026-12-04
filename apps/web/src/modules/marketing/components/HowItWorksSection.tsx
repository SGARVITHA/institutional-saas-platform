import { CheckCircle2, KeyRound } from 'lucide-react';

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="scroll-mt-16 bg-[#FBF2EC] py-16 border-b border-border">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="max-w-[600px] mb-12">
          <span className="text-[12px] font-medium text-terracotta-600 uppercase tracking-wider">
            Onboarding
          </span>
          <h2 className="font-display text-[36px] leading-[44px] font-semibold text-text mt-2 text-balance">
            How your institution{' '}
            <em className="italic text-terracotta-600 font-semibold">goes live.</em>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
          {/* Step 01 */}
          <div className="rounded-[12px] bg-surface border border-border p-6 flex flex-col justify-between gap-5">
            <div>
              <span className="font-display text-[56px] text-terracotta-600 leading-none block font-semibold">
                01
              </span>
              <h3 className="text-[14px] font-semibold text-text mt-3">Request access.</h3>
              <p className="text-[13px] text-text-2 mt-2">
                Share your institution name, work email, and approximate student count.
              </p>
            </div>
            <div className="rounded-[8px] bg-surface-2 border border-border p-3 flex items-center justify-between">
              <span className="text-[11px] font-medium text-text-2">admin@college.edu</span>
              <span className="px-2 py-0.5 rounded-[4px] bg-terracotta-600 text-nav-text text-[11px] font-medium">
                Send
              </span>
            </div>
          </div>

          {/* Step 02 */}
          <div className="rounded-[12px] bg-surface border border-border p-6 flex flex-col justify-between gap-5">
            <div>
              <span className="font-display text-[56px] text-terracotta-600 leading-none block font-semibold">
                02
              </span>
              <h3 className="text-[14px] font-semibold text-text mt-3">
                Platform Admin verifies and provisions the institution.
              </h3>
              <p className="text-[13px] text-text-2 mt-2">
                Your private workspace is created and the first Institution Admin receives an
                invitation claim link.
              </p>
            </div>
            <div className="rounded-[8px] bg-ink-900 text-nav-text p-3 flex items-center justify-between">
              <span className="text-[11px] font-medium text-nav-text">Workspace Provisioned</span>
              <CheckCircle2 className="w-4 h-4 text-rose" aria-hidden="true" />
            </div>
          </div>

          {/* Step 03 */}
          <div className="rounded-[12px] bg-surface border border-border p-6 flex flex-col justify-between gap-5">
            <div>
              <span className="font-display text-[56px] text-terracotta-600 leading-none block font-semibold">
                03
              </span>
              <h3 className="text-[14px] font-semibold text-text mt-3">
                Institution Admin uploads authorized users using CSV.
              </h3>
              <p className="text-[13px] text-text-2 mt-2">
                CSV imports provision institutional memberships and roles for students, faculty, and
                department heads.
              </p>
            </div>
            <div className="rounded-[8px] bg-[#F3F5EC] border border-olive/30 p-3 flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#444A29]">roster_2026.csv</span>
              <span className="text-[11px] font-medium text-[#444A29] tabular-nums">
                Memberships
              </span>
            </div>
          </div>

          {/* Step 04 */}
          <div className="rounded-[12px] bg-surface border border-border p-6 flex flex-col justify-between gap-5">
            <div>
              <span className="font-display text-[56px] text-terracotta-600 leading-none block font-semibold">
                04
              </span>
              <h3 className="text-[14px] font-semibold text-text mt-3">
                Students and faculty sign in using their registered Google accounts.
              </h3>
              <p className="text-[13px] text-text-2 mt-2">
                Authorized members sign in directly with Google—only verified institutional
                memberships are granted access.
              </p>
            </div>
            <div className="rounded-[8px] bg-surface-2 border border-border p-3 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-terracotta-600" aria-hidden="true" />
              <span className="text-[11px] font-medium text-text">Google Sign-In</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
