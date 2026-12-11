import { ArrowRight, Building2, Calendar, ClipboardCheck, ListChecks, Users } from 'lucide-react';
import { Link } from 'react-router-dom';

export function ModulesSection() {
  return (
    <section id="modules" className="scroll-mt-16 bg-bg py-16 border-b border-border">
      <div className="max-w-300 mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-[12px] font-medium text-terracotta-600 uppercase tracking-wider">
              7 Integrated Modules
            </span>
            <h2 className="font-display text-[36px] leading-11 font-semibold text-text mt-2 text-balance">
              Built as one system. Styled with{' '}
              <em className="italic text-terracotta-600 font-semibold">clarity.</em>
            </h2>
          </div>
          <p className="text-[14px] leading-5 text-text-2 max-w-95 text-pretty">
            Every workflow is designed to share the same student, faculty, and department records—no
            duplicate entry or manual syncing.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
          {/* Module 1: Institution Operations */}
          <article className="md:col-span-7 rounded-[12px] bg-ink-900 text-nav-text p-6 border border-ink-800 flex flex-col justify-between gap-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-[11px] font-medium text-rose uppercase">Module 01</span>
                <h3 className="font-display text-[22px] font-semibold text-nav-text mt-1">
                  Institution operations
                </h3>
                <p className="text-[14px] text-nav-muted mt-2 max-w-110">
                  Centralized department structure, academic calendar, and role-scoped member
                  directory.
                </p>
              </div>
              <span className="w-10 h-10 rounded-[8px] bg-ink-800 text-rose flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" aria-hidden="true" />
              </span>
            </div>
            <div className="rounded-[8px] bg-ink-800 border border-nav-text/10 overflow-hidden">
              <div className="grid grid-cols-3 px-4 py-2 border-b border-nav-text/10 text-[11px] font-medium text-nav-muted">
                <span>Department</span>
                <span>Faculty</span>
                <span>Status</span>
              </div>
              <div className="grid grid-cols-3 px-4 py-2 border-b border-nav-text/10 text-[13px] text-nav-text items-center tabular-nums">
                <span>Computer Science</span>
                <span>68</span>
                <span>
                  <span className="px-2 py-0.5 rounded-sm bg-terracotta-600 text-nav-text text-[11px] font-medium">
                    Active
                  </span>
                </span>
              </div>
              <div className="grid grid-cols-3 px-4 py-2 text-[13px] text-nav-text items-center tabular-nums">
                <span>Electronics &amp; Comm.</span>
                <span>54</span>
                <span>
                  <span className="px-2 py-0.5 rounded-sm bg-[#444A29] text-white text-[11px] font-medium">
                    Active
                  </span>
                </span>
              </div>
            </div>
          </article>

          {/* Module 2: Attendance */}
          <article className="md:col-span-5 rounded-[12px] bg-terracotta-600 text-nav-text p-6 flex flex-col justify-between gap-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-[11px] font-medium text-nav-text uppercase">Module 02</span>
                <h3 className="font-display text-[22px] font-semibold text-nav-text mt-1">
                  Attendance
                </h3>
                <p className="text-[14px] text-nav-text/90 mt-2">
                  Class registers for faculty and early shortage visibility for students.
                </p>
              </div>
              <span className="w-10 h-10 rounded-[8px] bg-[#8C4A36] text-nav-text flex items-center justify-center shrink-0">
                <ListChecks className="w-5 h-5" aria-hidden="true" />
              </span>
            </div>
            <div className="rounded-[8px] bg-surface text-text p-4 border border-border flex items-center justify-between gap-3">
              <div>
                <p className="text-[14px] font-semibold text-text">CS-301 · Data Structures</p>
                <p className="text-[13px] text-text-2 tabular-nums">10:00 AM · 54 / 58 Present</p>
              </div>
              <span className="px-3 py-2 rounded-[8px] bg-terracotta-600 text-nav-text text-[11px] font-medium shrink-0">
                Mark Attendance
              </span>
            </div>
          </article>

          {/* Module 3: Events */}
          <article className="md:col-span-4 rounded-[12px] bg-[#FBF0ED] border border-rose/35 p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-medium text-[#561F0D] uppercase">
                  Module 03 · Events
                </span>
                <Calendar className="w-5 h-5 text-terracotta-600" aria-hidden="true" />
              </div>
              <div className="rounded-[8px] overflow-hidden h-28 border border-border mb-3">
                <img
                  src="/images/campus-hackathon.webp"
                  alt="Students collaborating at campus hackathon event"
                  className="w-full h-full object-cover"
                />
              </div>
              <h3 className="text-[16px] font-semibold text-text">Events &amp; Activities</h3>
              <p className="text-[13px] text-text-2 mt-1">
                Technical, Cultural, and Sports calendars with structured date blocks.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-1 rounded-sm bg-terracotta-600 text-nav-text text-[11px] font-medium">
                All
              </span>
              <span className="px-2 py-1 rounded-sm bg-surface border border-border text-[11px] font-medium text-text">
                Technical
              </span>
              <span className="px-2 py-1 rounded-sm bg-surface border border-border text-[11px] font-medium text-text">
                Cultural
              </span>
            </div>
          </article>

          {/* Module 4: Student Activities */}
          <article className="md:col-span-4 rounded-[12px] bg-[#F3F5EC] border border-olive/35 p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-medium text-[#444A29] uppercase">
                  Module 04 · Clubs
                </span>
                <Users className="w-5 h-5 text-[#444A29]" aria-hidden="true" />
              </div>
              <h3 className="text-[16px] font-semibold text-text">Student activities</h3>
              <p className="text-[13px] text-text-2 mt-1">
                Official club notices, registrations, and student participation records.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <div className="rounded-[8px] bg-surface border border-border px-3 py-2 flex items-center justify-between">
                <span className="text-[13px] text-text">Robotics Club Notice</span>
                <span className="text-[11px] font-medium text-[#444A29]">Open</span>
              </div>
              <div className="rounded-[8px] bg-surface border border-border px-3 py-2 flex items-center justify-between">
                <span className="text-[13px] text-text">Literary Society Meet</span>
                <span className="text-[11px] font-medium text-text-2">Fri 4 PM</span>
              </div>
            </div>
          </article>

          {/* Module 5: Faculty Workflow */}
          <article className="md:col-span-4 rounded-[12px] bg-surface-2 border border-border p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-medium text-text-2 uppercase">
                  Module 05 · Faculty
                </span>
                <ClipboardCheck className="w-5 h-5 text-terracotta-600" aria-hidden="true" />
              </div>
              <h3 className="text-[16px] font-semibold text-text">Faculty workflow</h3>
              <p className="text-[13px] text-text-2 mt-1">
                Daily teaching schedules, workload visibility, and leave approvals.
              </p>
            </div>
            <div className="rounded-[8px] bg-surface border border-border p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium text-text">Demo Faculty · Leave</span>
                <span className="px-2 py-0.5 rounded-sm bg-[#FFEED9] text-[#281900] text-[11px] font-medium">
                  Pending
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-sm bg-terracotta-600 text-nav-text text-[11px] font-medium">
                  Approve
                </span>
                <span className="px-3 py-1 rounded-sm border border-border text-[11px] font-medium text-text">
                  Review
                </span>
              </div>
            </div>
          </article>

          {/* Module 6: Placements */}
          <article className="md:col-span-6 rounded-[12px] bg-[#FBF6E9] border border-gold/45 p-6 flex flex-col justify-between gap-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-[11px] font-medium text-[#281900] uppercase">
                  Module 06 · Placements
                </span>
                <h3 className="font-display text-[22px] font-semibold text-text mt-1">
                  Placements
                </h3>
                <p className="text-[14px] text-text-2 mt-2">
                  Track yearly placement rates, active campus drives, and top recruiters in plain
                  text.
                </p>
              </div>
              <span className="text-[28px] leading-8.5 font-semibold text-text tabular-nums">
                78.2%
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div className="rounded-[8px] bg-surface border border-border p-3">
                <span className="text-[11px] font-medium text-text-2">Yearly Placements</span>
                <div className="mt-3 h-16 flex items-end gap-2">
                  <div className="flex-1 bg-sage rounded-t h-[52%]" />
                  <div className="flex-1 bg-olive rounded-t h-[66%]" />
                  <div className="flex-1 bg-rose rounded-t h-[74%]" />
                  <div className="flex-1 bg-terracotta-600 rounded-t h-[92%]" />
                </div>
              </div>
              <div className="rounded-[8px] bg-surface border border-border p-3 flex flex-col gap-1">
                <span className="text-[11px] font-medium text-text-2">Top Recruiters</span>
                <span className="text-[13px] text-text">Meridian Systems</span>
                <span className="text-[13px] text-text">Northstar Labs</span>
                <span className="text-[13px] text-text">Vanguard Core</span>
              </div>
            </div>
            <div className="pt-1">
              <Link
                to="/placements-portal"
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-terracotta-600 hover:underline"
              >
                Open Placements Portal
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </article>

          {/* Module 7: Analytics */}
          <article className="md:col-span-6 rounded-[12px] bg-surface border border-border p-6 flex flex-col justify-between gap-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-[11px] font-medium text-terracotta-600 uppercase">
                  Module 07 · Analytics
                </span>
                <h3 className="font-display text-[22px] font-semibold text-text mt-1">Analytics</h3>
                <p className="text-[14px] text-text-2 mt-2">
                  Department attendance trends filtered by semester and academic unit.
                </p>
              </div>
              <span className="px-3 py-1 rounded-sm bg-surface-2 border border-border text-[11px] font-medium text-text">
                This Semester
              </span>
            </div>
            <div className="rounded-[8px] bg-surface-2 border border-border p-3">
              <svg
                viewBox="0 0 320 72"
                className="w-full h-16 overflow-visible"
                aria-hidden="true"
              >
                <line x1="0" y1="62" x2="320" y2="62" stroke="#EAE4DA" strokeWidth="1" />
                <path
                  d="M 6 52 L 70 42 L 134 46 L 198 28 L 262 24 L 314 14"
                  fill="none"
                  stroke="#777D58"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <path
                  d="M 6 56 L 70 50 L 134 38 L 198 34 L 262 30 L 314 22"
                  fill="none"
                  stroke="#B96E56"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <path
                  d="M 6 48 L 70 46 L 134 42 L 198 40 L 262 36 L 314 32"
                  fill="none"
                  stroke="#211F1D"
                  strokeWidth="1.75"
                  strokeDasharray="4 3"
                />
              </svg>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
