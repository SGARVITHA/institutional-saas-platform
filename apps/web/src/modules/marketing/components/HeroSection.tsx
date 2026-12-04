import { ArrowRight, BadgeCheck, LayoutGrid, Lock, TrendingUp } from 'lucide-react';

export function HeroSection() {
  return (
    <section className="relative bg-bg overflow-hidden border-b border-border">
      <div className="max-w-300 mx-auto px-6 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Column: Expressive Headline & Actions */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-[#FFEDE8] border border-terracotta-600/20">
              <span className="w-2 h-2 rounded-full bg-terracotta-600" />
              <span className="text-[12px] font-medium text-[#561F0D]">
                Institutional Operations Platform
              </span>
            </div>

            <h1 className="font-display text-[44px] sm:text-[56px] lg:text-[64px] leading-[1.06] tracking-[-0.02em] font-semibold text-text text-balance">
              One workspace.
              <br />
              Every part of <em className="italic text-terracotta-600 font-semibold">campus.</em>
            </h1>

            <p className="text-[18px] leading-7 text-text-2 max-w-115 text-pretty">
              Attendance, events, student activities, faculty workflows and placements, together in
              one private workspace for your institution.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <a
                href="#request-access"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-[8px] bg-terracotta-600 text-nav-text hover:bg-[#8C4A36] text-[14px] font-medium transition-colors"
              >
                <span>Request access</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-[8px] border border-input-border bg-surface text-text hover:bg-surface-2 text-[14px] font-medium transition-colors"
              >
                <span>See how it works</span>
              </a>
            </div>

            <div className="pt-5 mt-2 border-t border-border grid grid-cols-3 gap-4">
              <div className="flex items-center gap-2">
                <LayoutGrid className="w-4 h-4 text-terracotta-600 shrink-0" aria-hidden="true" />
                <span className="text-[12px] font-medium text-text">7 modules</span>
              </div>
              <div className="flex items-center gap-2">
                <BadgeCheck className="w-4 h-4 text-terracotta-600 shrink-0" aria-hidden="true" />
                <span className="text-[12px] font-medium text-text">5 role-based views</span>
              </div>
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-terracotta-600 shrink-0" aria-hidden="true" />
                <span className="text-[12px] font-medium text-text">Private workspace</span>
              </div>
            </div>
          </div>

          {/* Right Column: Warm Peach Backdrop + Campus Photo + Dashboard Preview */}
          <div className="lg:col-span-7 relative">
            <div className="relative rounded-image bg-[#FFEDE8] p-5 sm:p-6 border border-terracotta-600/20">
              <div className="grid grid-cols-12 gap-4 items-start">
                <div className="col-span-12 sm:col-span-5 relative">
                  <div className="rounded-[12px] overflow-hidden border border-border bg-surface h-44 sm:h-52">
                    <img
                      src="/images/campus-courtyard.webp"
                      alt="Modern college campus building and landscaped courtyard at sunset"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="mt-3 rounded-[12px] bg-ink-900 text-nav-text p-4 shadow-[0_12px_28px_-8px_rgba(48,42,39,0.12)] border border-ink-800">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-[#FFEDE8]">
                        Attendance · CS-301
                      </span>
                      <span className="text-[11px] font-medium bg-terracotta-600 text-nav-text px-2 py-0.5 rounded-sm tabular-nums">
                        93.1%
                      </span>
                    </div>
                    <p className="text-[14px] font-semibold text-nav-text mt-2">
                      54 / 58 Students Present
                    </p>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-ink-800 overflow-hidden">
                      <div className="h-full w-[93%] bg-terracotta-500 rounded-full" />
                    </div>
                  </div>
                </div>

                {/* Illustrative Admin Workspace Preview */}
                <div className="col-span-12 sm:col-span-7 rounded-[12px] bg-surface border border-border shadow-[0_24px_48px_-12px_rgba(48,42,39,0.14),0_4px_16px_-4px_rgba(48,42,39,0.08)] overflow-hidden">
                  <div className="bg-surface-2 border-b border-border px-4 py-2 flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-rose" />
                      <span className="w-2 h-2 rounded-full bg-gold" />
                      <span className="w-2 h-2 rounded-full bg-olive" />
                    </div>
                    <span className="text-[11px] font-medium text-text-2">Admin Workspace</span>
                    <span className="text-[11px] font-medium text-terracotta-600">Preview</span>
                  </div>

                  <div className="grid grid-cols-12">
                    <div className="col-span-4 sm:col-span-3 bg-ink-900 text-nav-text p-3 flex flex-col gap-2 min-h-65">
                      <div className="text-[11px] font-medium text-nav-muted pb-2 border-b border-ink-800">
                        CampusOps
                      </div>
                      <div className="rounded-sm bg-terracotta-600 text-nav-text px-2 py-1 text-[11px] font-medium">
                        Overview
                      </div>
                      <div className="rounded-sm px-2 py-1 text-[11px] text-nav-muted">
                        Attendance
                      </div>
                      <div className="rounded-sm px-2 py-1 text-[11px] text-nav-muted">
                        Events
                      </div>
                      <div className="rounded-sm px-2 py-1 text-[11px] text-nav-muted">
                        Placements
                      </div>
                      <div className="rounded-sm px-2 py-1 text-[11px] text-nav-muted">
                        Analytics
                      </div>
                    </div>

                    <div className="col-span-8 sm:col-span-9 bg-bg p-4 flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-display text-[18px] font-semibold text-text">
                            Good Morning, Demo Admin
                          </p>
                          <p className="text-[11px] text-text-2">Fall Semester · Week 10</p>
                        </div>
                        <span className="px-2 py-1 rounded-sm bg-terracotta-600 text-nav-text text-[11px] font-medium">
                          Export
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-[8px] bg-surface border border-border p-2">
                          <span className="text-[11px] text-text-2">Students</span>
                          <div className="flex items-baseline justify-between mt-1">
                            <span className="text-[16px] font-semibold text-text tabular-nums">
                              4,280
                            </span>
                            <span className="text-[11px] font-medium text-olive tabular-nums">
                              +4.2%
                            </span>
                          </div>
                        </div>
                        <div className="rounded-[8px] bg-surface border border-border p-2">
                          <span className="text-[11px] text-text-2">Attendance</span>
                          <div className="flex items-baseline justify-between mt-1">
                            <span className="text-[16px] font-semibold text-text tabular-nums">
                              89.4%
                            </span>
                            <span className="text-[11px] font-medium text-olive tabular-nums">
                              +1.8%
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-[8px] bg-surface border border-border p-3">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[12px] font-medium text-text">
                            Institution Performance
                          </span>
                          <span className="text-[11px] text-text-2">Aug – Dec</span>
                        </div>
                        <svg
                          viewBox="0 0 240 68"
                          className="w-full h-16 overflow-visible"
                          aria-hidden="true"
                        >
                          <line x1="0" y1="58" x2="240" y2="58" stroke="#EAE4DA" strokeWidth="1" />
                          <line
                            x1="0"
                            y1="32"
                            x2="240"
                            y2="32"
                            stroke="#EAE4DA"
                            strokeWidth="1"
                            strokeDasharray="3 3"
                          />
                          <path
                            d="M 4 50 L 52 40 L 100 44 L 148 26 L 196 22 L 236 12 L 236 58 L 4 58 Z"
                            fill="#F3F5EC"
                          />
                          <path
                            d="M 4 50 L 52 40 L 100 44 L 148 26 L 196 22 L 236 12"
                            fill="none"
                            stroke="#777D58"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                          />
                          <path
                            d="M 4 56 L 52 48 L 100 38 L 148 34 L 196 28 L 236 20"
                            fill="none"
                            stroke="#A35A44"
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                <div className="rounded-[12px] bg-surface border border-border p-4 shadow-[0_12px_28px_-8px_rgba(48,42,39,0.12)] flex items-center gap-3">
                  <div className="w-12 h-12 rounded-[8px] bg-[#FBF2EC] border border-terracotta-600/25 flex flex-col items-center justify-center shrink-0">
                    <span className="text-[11px] font-medium text-terracotta-600 uppercase">
                      Oct
                    </span>
                    <span className="text-[16px] font-semibold text-text tabular-nums leading-none">
                      24
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-text">Annual Hackathon 2026</p>
                    <p className="text-[12px] text-text-2">Main Auditorium · 09:00 AM</p>
                  </div>
                  <span className="ml-auto px-2 py-1 rounded-sm bg-[#FBF2EC] text-[#561F0D] text-[11px] font-medium shrink-0">
                    Technical
                  </span>
                </div>

                <div className="rounded-[12px] bg-[#F3F5EC] border border-olive/30 p-4 shadow-[0_12px_28px_-8px_rgba(48,42,39,0.12)] flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-medium text-[#444A29]">
                      Placement Activity
                    </span>
                    <p className="text-[14px] font-semibold text-text mt-1">
                      14 Active Drives · 78.2% Placed
                    </p>
                  </div>
                  <span className="w-9 h-9 rounded-[8px] bg-[#444A29] text-white flex items-center justify-center shrink-0">
                    <TrendingUp className="w-4 h-4" aria-hidden="true" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
