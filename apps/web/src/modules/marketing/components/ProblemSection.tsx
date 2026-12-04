import { ArrowDown, Briefcase, MessageSquare, Network, Table2 } from 'lucide-react';

export function ProblemSection() {
  return (
    <section className="bg-ink-900 text-nav-text py-16 border-b border-ink-800">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-10">
          <div className="lg:col-span-7">
            <span className="text-[12px] font-medium text-rose uppercase tracking-wider">
              The status quo
            </span>
            <h2 className="font-display text-[36px] leading-[44px] font-semibold text-nav-text mt-2 text-balance">
              Too many tools. Too much <em className="italic text-rose font-semibold">scattered work.</em>
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="text-[18px] leading-[28px] text-nav-muted text-pretty">
              Every semester, departments stitch together spreadsheets, chat threads, and
              disconnected trackers just to run daily campus operations.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {/* Fragment 1 */}
          <div className="relative pt-4 flex flex-col">
            <div className="mx-4 h-4 rounded-t-[8px] bg-ink-800 border border-nav-text/15" />
            <div className="flex-1 rounded-[12px] bg-surface text-text border border-border p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <Table2 className="w-4 h-4 text-danger" aria-hidden="true" />
                    <span className="text-[12px] font-medium text-text">
                      Attendance_Sem5_v3.xlsx
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-[4px] bg-[#FFEDEA] text-[#410002] text-[11px] font-medium">
                    Out of sync
                  </span>
                </div>

                <div className="mt-3 rounded-[8px] border border-border overflow-hidden">
                  <div className="grid grid-cols-4 bg-surface-2 px-3 py-1.5 text-[11px] font-medium text-text-2 border-b border-border">
                    <span>Roll</span>
                    <span>Oct 12</span>
                    <span>Oct 14</span>
                    <span>Total</span>
                  </div>
                  <div className="grid grid-cols-4 px-3 py-2 text-[13px] border-b border-border tabular-nums">
                    <span>CS-041</span>
                    <span>P</span>
                    <span>A</span>
                    <span className="text-danger font-medium">#REF!</span>
                  </div>
                  <div className="grid grid-cols-4 px-3 py-2 text-[13px] tabular-nums">
                    <span>CS-042</span>
                    <span>P</span>
                    <span>L?</span>
                    <span className="text-warning font-medium">74.2%</span>
                  </div>
                </div>
              </div>
              <p className="text-[13px] text-text-2">
                Attendance spreadsheets emailed back and forth with broken formulas and stale
                shortage counts.
              </p>
            </div>
          </div>

          {/* Fragment 2 */}
          <div className="relative pt-4 flex flex-col">
            <div className="mx-4 h-4 rounded-t-[8px] bg-terracotta-600/40 border border-terracotta-600/50" />
            <div className="flex-1 rounded-[12px] bg-surface text-text border border-border p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-terracotta-600" aria-hidden="true" />
                    <span className="text-[12px] font-medium text-text">Events Coordination</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-[4px] bg-[#FFEED9] text-[#281900] text-[11px] font-medium tabular-nums">
                    142 unread
                  </span>
                </div>

                <div className="mt-3 flex flex-col gap-2">
                  <div className="rounded-[8px] bg-surface-2 p-3 border border-border">
                    <p className="text-[11px] font-medium text-text-2">Club Lead · 09:12 AM</p>
                    <p className="text-[13px] text-text mt-1">
                      Wait, did the Auditorium booking get approved by HOD?
                    </p>
                  </div>
                  <div className="rounded-[8px] bg-[#FBF2EC] p-3 border border-terracotta-600/20">
                    <p className="text-[11px] font-medium text-[#561F0D]">
                      Faculty Coordinator · 11:40 AM
                    </p>
                    <p className="text-[13px] text-text mt-1">
                      Check the pinned PDF from Tuesday—schedule changed.
                    </p>
                  </div>
                </div>
              </div>
              <p className="text-[13px] text-text-2">
                Event conversations buried in chat groups where approvals, venues, and notices get
                lost.
              </p>
            </div>
          </div>

          {/* Fragment 3 */}
          <div className="relative pt-4 flex flex-col">
            <div className="mx-4 h-4 rounded-t-[8px] bg-olive/40 border border-olive/50" />
            <div className="flex-1 rounded-[12px] bg-surface text-text border border-border p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-[#444A29]" aria-hidden="true" />
                    <span className="text-[12px] font-medium text-text">
                      Placements_Final_Copy.csv
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-[4px] bg-surface-2 text-text-2 text-[11px] font-medium">
                    Manual edit
                  </span>
                </div>

                <div className="mt-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between rounded-[8px] bg-surface-2 px-3 py-2 border border-border">
                    <span className="text-[13px] text-text">Meridian Systems</span>
                    <span className="text-[11px] font-medium text-warning">Check email</span>
                  </div>
                  <div className="flex items-center justify-between rounded-[8px] bg-surface-2 px-3 py-2 border border-border">
                    <span className="text-[13px] text-text">Northstar Labs</span>
                    <span className="text-[11px] font-medium text-danger">Duplicate list</span>
                  </div>
                  <div className="flex items-center justify-between rounded-[8px] bg-surface-2 px-3 py-2 border border-border">
                    <span className="text-[13px] text-text">Vanguard Core</span>
                    <span className="text-[11px] font-medium text-text-2">Pending CGPA</span>
                  </div>
                </div>
              </div>
              <p className="text-[13px] text-text-2">
                Placement tracking sheets disconnected from student attendance, eligibility, and
                department records.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10 rounded-[12px] bg-ink-800 border border-terracotta-600/50 p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="w-10 h-10 rounded-[8px] bg-terracotta-600 text-nav-text flex items-center justify-center shrink-0">
              <Network className="w-5 h-5" aria-hidden="true" />
            </span>
            <p className="font-display text-[22px] font-semibold text-nav-text">
              Bring your campus operations together with CampusOps.
            </p>
          </div>
          <a
            href="#role-views"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[8px] bg-terracotta-600 text-nav-text hover:bg-[#8C4A36] text-[14px] font-medium shrink-0 transition-colors"
          >
            <span>Explore role views</span>
            <ArrowDown className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
