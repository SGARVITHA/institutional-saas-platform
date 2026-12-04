import { CheckCircle2 } from 'lucide-react';
import { RequestAccessForm } from './RequestAccessForm';

export function RequestAccessSection() {
  return (
    <section id="request-access" className="scroll-mt-16 bg-terracotta-600 text-nav-text py-16">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 flex flex-col gap-5">
            <span className="text-[12px] font-medium text-[#FFEDE8] uppercase tracking-wider">
              Get started
            </span>
            <h2 className="font-display text-[44px] sm:text-[52px] leading-[1.08] font-semibold text-nav-text text-balance">
              Let&apos;s bring your campus <em className="italic font-semibold">together.</em>
            </h2>
            <p className="text-[18px] leading-[28px] text-nav-text/95 text-pretty">
              Tell us about your institution. We&apos;ll prepare a private workspace and walk your
              team through onboarding.
            </p>
            <ul className="flex flex-col gap-3 pt-3 border-t border-nav-text/20">
              <li className="flex items-center gap-3 text-[14px] text-nav-text">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Private workspace for your institution</span>
              </li>
              <li className="flex items-center gap-3 text-[14px] text-nav-text">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Guided CSV import for students and faculty</span>
              </li>
              <li className="flex items-center gap-3 text-[14px] text-nav-text">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Role-scoped views for every campus team</span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-[12px] bg-surface text-text border border-border p-6 sm:p-8 shadow-[0_24px_48px_-12px_rgba(48,42,39,0.14),0_4px_16px_-4px_rgba(48,42,39,0.08)]">
              <div className="pb-4 mb-5 border-b border-border">
                <h3 className="text-[20px] font-semibold text-text">
                  Request institutional access
                </h3>
              </div>
              <RequestAccessForm idPrefix="landing-ra" showBackToLogin={false} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
