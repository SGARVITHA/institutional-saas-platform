import { useState } from 'react';
import {
  Briefcase,
  GraduationCap,
  Landmark,
  Presentation,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

type PreviewRoleKey = 'student' | 'faculty' | 'hod' | 'placement' | 'admin';

interface RolePreviewConfig {
  key: PreviewRoleKey;
  label: string;
  slug: string;
  user: string;
  roleTitle: string;
  desc: string;
  nav: string[];
  greeting: string;
  subtitle: string;
  metrics: Array<{ label: string; value: string; delta: string; warn?: boolean }>;
  panelTitle: string;
  panelMeta: string;
  listTitle: string;
  listItems: Array<{ title: string; meta: string }>;
}

const ROLE_CONFIGS: RolePreviewConfig[] = [
  {
    key: 'student',
    label: 'Student',
    slug: 'student',
    user: 'Demo Student',
    roleTitle: 'B.Tech CSE · Sem 5',
    desc: 'Track personal attendance with early shortage warnings, view upcoming campus events, apply to open placement drives, and read official club notices.',
    nav: ['Home', 'Attendance', 'Events', 'Placements', 'Clubs'],
    greeting: 'Good Morning, Demo Student',
    subtitle: 'Semester 5 · Roll CS-2041 (Illustrative Preview)',
    metrics: [
      { label: 'Overall Attendance', value: '71.4%', delta: 'Shortage <75%', warn: true },
      { label: 'Registered Events', value: '3', delta: 'This Month' },
      { label: 'Open Drives', value: '6', delta: 'Eligible' },
      { label: 'Active Clubs', value: '2', delta: 'Member' },
    ],
    panelTitle: 'Attendance Shortage Warning',
    panelMeta: 'CS-304 Operating Systems · 68.0% (Minimum 75% required)',
    listTitle: 'Open Placement Drives & Club Notices',
    listItems: [
      { title: 'Meridian Systems · Software Engineer', meta: 'Apply by Oct 28 · Eligible' },
      { title: 'Robotics Club · Hardware Lab Orientation', meta: 'Notice · Friday 4:00 PM' },
      { title: 'Annual Hackathon 2026', meta: 'Registered · Oct 24' },
    ],
  },
  {
    key: 'faculty',
    label: 'Faculty',
    slug: 'faculty',
    user: 'Demo Faculty',
    roleTitle: 'Assistant Professor · CSE',
    desc: 'Mark class attendance in one tap, review pending student or peer leave requests, and stay aligned with today’s timetable and department events.',
    nav: ['Home', 'Classes', 'Attendance', 'Leave Requests', 'Events'],
    greeting: 'Good Morning, Demo Faculty',
    subtitle: 'Today · 3 Scheduled Classes (Illustrative Preview)',
    metrics: [
      { label: 'Classes Today', value: '3', delta: '1 Pending', warn: true },
      { label: 'Avg Class Attendance', value: '91.2%', delta: '+2.4%' },
      { label: 'Leave Approvals', value: '4', delta: 'Pending', warn: true },
      { label: 'Department Events', value: '2', delta: 'This Week' },
    ],
    panelTitle: 'Today’s Classes · One-Tap Attendance',
    panelMeta: 'CS-301 Data Structures · 10:00 AM · Room B-204',
    listTitle: 'Pending Leave Approvals',
    listItems: [
      { title: 'A. Sharma (CS-2041) · Medical Leave', meta: '2 days · Review' },
      { title: 'R. Menon (CS-2088) · Duty Leave', meta: '1 day · Review' },
      { title: 'Department Faculty Review', meta: 'Tomorrow · 3:00 PM' },
    ],
  },
  {
    key: 'hod',
    label: 'HOD',
    slug: 'hod',
    user: 'Demo HOD',
    roleTitle: 'Head of Department · CSE',
    desc: 'Monitor department attendance trends, balance faculty teaching workloads, approve faculty leave requests, and oversee department events.',
    nav: ['Home', 'Faculty', 'Attendance', 'Approvals', 'Events'],
    greeting: 'Good Morning, Demo HOD',
    subtitle: 'Computer Science & Engineering (Illustrative Preview)',
    metrics: [
      { label: 'Total Students', value: '420', delta: 'Sem 1–8' },
      { label: 'Faculty Members', value: '28', delta: 'Active' },
      { label: 'Dept Attendance', value: '88.6%', delta: '+1.5%' },
      { label: 'Pending Leaves', value: '4', delta: 'Faculty', warn: true },
    ],
    panelTitle: 'Department Attendance Trend',
    panelMeta: 'CSE Semesters 3, 5, 7 · Steady above 85% threshold',
    listTitle: 'Faculty Workload & Leave Approvals',
    listItems: [
      { title: 'Demo Faculty · 16 hrs/week', meta: 'Leave request · Oct 25' },
      { title: 'Prof. K. Iyer · 18 hrs/week', meta: 'On schedule' },
      { title: 'CSE Technical Symposium', meta: 'Upcoming · Nov 02' },
    ],
  },
  {
    key: 'placement',
    label: 'Placement Officer',
    slug: 'placements',
    user: 'Placement Officer',
    roleTitle: 'Training & Placement Cell',
    desc: 'Track institution placement rates, manage active recruitment drives, review top hiring companies in plain text, and compare yearly placement outcomes.',
    nav: ['Dashboard', 'Drives', 'Recruiters', 'Eligibility', 'Reports'],
    greeting: 'Placements Dashboard',
    subtitle: 'Graduating Batch 2026 (Illustrative Preview)',
    metrics: [
      { label: 'Placement Rate', value: '78.2%', delta: '+4.6%' },
      { label: 'Active Drives', value: '14', delta: 'This Month' },
      { label: 'Offers Extended', value: '612', delta: 'Verified' },
      { label: 'Participating Depts', value: '6', delta: 'All Active' },
    ],
    panelTitle: 'Yearly Placement Outcomes',
    panelMeta: '2023 (68%) · 2024 (72%) · 2025 (74%) · 2026 (78.2%)',
    listTitle: 'Top Recruiters',
    listItems: [
      { title: 'Meridian Systems', meta: '48 Offers · Software & Data' },
      { title: 'Northstar Labs', meta: '36 Offers · Core Engineering' },
      { title: 'Vanguard Core', meta: '29 Offers · Systems' },
    ],
  },
  {
    key: 'admin',
    label: 'Admin',
    slug: 'admin',
    user: 'Demo Admin',
    roleTitle: 'Institution Admin',
    desc: 'See institution-wide enrollment, faculty headcount, semester attendance trends, upcoming campus events, and recent administrative activity from one unified command view.',
    nav: ['Overview', 'Students', 'Faculty', 'Analytics', 'Events', 'Placements'],
    greeting: 'Good Morning, Demo Admin',
    subtitle: 'Fall Semester · Institution Overview (Illustrative Preview)',
    metrics: [
      { label: 'Total Students', value: '4,280', delta: '+4.2%' },
      { label: 'Faculty Members', value: '312', delta: '+2.0%' },
      { label: 'Attendance', value: '89.4%', delta: '+1.8%' },
      { label: 'Placement Rate', value: '78.2%', delta: '+4.6%' },
    ],
    panelTitle: 'Institution Performance',
    panelMeta: 'Aug – Dec · All Departments',
    listTitle: 'Recent Activity',
    listItems: [
      { title: 'CSE Semester 5 roster verified', meta: '10:14 AM · Demo HOD' },
      { title: 'Annual Hackathon 2026 published', meta: '09:30 AM · Events Office' },
      { title: 'Meridian Systems drive opened', meta: 'Yesterday · Placements' },
    ],
  },
];

function RoleIcon({ roleKey }: { roleKey: PreviewRoleKey }) {
  switch (roleKey) {
    case 'student':
      return <GraduationCap className="w-5 h-5" aria-hidden="true" />;
    case 'faculty':
      return <Presentation className="w-5 h-5" aria-hidden="true" />;
    case 'hod':
      return <UserCheck className="w-5 h-5" aria-hidden="true" />;
    case 'placement':
      return <Briefcase className="w-5 h-5" aria-hidden="true" />;
    case 'admin':
      return <ShieldCheck className="w-5 h-5" aria-hidden="true" />;
  }
}

export function RoleViewsSection() {
  const [activeKey, setActiveKey] = useState<PreviewRoleKey>('admin');
  const activeRole = ROLE_CONFIGS.find((r) => r.key === activeKey) ?? ROLE_CONFIGS[4];

  return (
    <section id="role-views" className="scroll-mt-16 bg-surface-2 py-16 border-b border-border">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[4px] bg-terracotta-600 text-nav-text text-[11px] font-medium mb-3">
              <span>Illustrative Preview</span>
            </div>
            <h2 className="font-display text-[36px] leading-[44px] font-semibold text-text text-balance">
              A view for everyone who uses it.
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="CampusOps Role Views"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-[12px] bg-surface border border-border"
          >
            {ROLE_CONFIGS.map((role) => {
              const isSelected = role.key === activeKey;
              return (
                <button
                  key={role.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveKey(role.key)}
                  className={
                    isSelected
                      ? 'px-4 py-2 rounded-[8px] text-[14px] font-medium transition-colors bg-terracotta-600 text-nav-text'
                      : 'px-4 py-2 rounded-[8px] text-[14px] font-medium transition-colors text-text-2 hover:text-text'
                  }
                >
                  {role.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Browser-Style Application Mockup */}
        <div className="rounded-[12px] bg-surface border border-border shadow-[0_24px_48px_-12px_rgba(48,42,39,0.14),0_4px_16px_-4px_rgba(48,42,39,0.08)] overflow-hidden">
          <div className="bg-ink-900 text-nav-text px-5 py-3 flex items-center justify-between border-b border-ink-800">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-rose" />
              <span className="w-3 h-3 rounded-full bg-gold" />
              <span className="w-3 h-3 rounded-full bg-olive" />
            </div>
            <div className="px-4 py-1 rounded-[4px] bg-ink-800 text-[12px] font-medium text-nav-muted">
              workspace / {activeRole.slug}
            </div>
            <span className="px-2 py-0.5 rounded-[4px] bg-terracotta-600 text-nav-text text-[11px] font-medium">
              Demo Data
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[440px]">
            <aside className="lg:col-span-3 bg-ink-900 text-nav-text p-5 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-ink-800">
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-2 pb-4 border-b border-ink-800">
                  <Landmark className="w-5 h-5 text-rose" aria-hidden="true" />
                  <span className="font-display text-[20px] font-semibold text-nav-text">
                    CampusOps
                  </span>
                </div>
                <nav className="flex flex-wrap lg:flex-col gap-1" aria-label="Preview sidebar">
                  {activeRole.nav.map((item, idx) => (
                    <div
                      key={item}
                      className={
                        idx === 0
                          ? 'px-3 py-2 rounded-[8px] bg-terracotta-600 text-nav-text text-[13px] font-medium'
                          : 'px-3 py-2 rounded-[8px] text-nav-muted text-[13px] font-medium'
                      }
                    >
                      {item}
                    </div>
                  ))}
                </nav>
              </div>
              <div className="pt-4 mt-4 border-t border-ink-800 flex items-center gap-3">
                <span className="w-8 h-8 rounded-full bg-terracotta-600 text-nav-text flex items-center justify-center text-[11px] font-medium">
                  CO
                </span>
                <div>
                  <p className="text-[12px] font-medium text-nav-text">{activeRole.user}</p>
                  <p className="text-[11px] text-nav-muted">{activeRole.roleTitle}</p>
                </div>
              </div>
            </aside>

            <div className="lg:col-span-9 bg-bg p-6 flex flex-col gap-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-[28px] sm:text-[32px] leading-[38px] font-semibold text-text">
                    {activeRole.greeting}
                  </h3>
                  <p className="text-[13px] text-text-2">{activeRole.subtitle}</p>
                </div>
                <span className="px-4 py-2 rounded-[8px] bg-terracotta-600 text-nav-text text-[12px] font-medium self-start sm:self-auto">
                  Primary Action
                </span>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {activeRole.metrics.map((m) => (
                  <div key={m.label} className="rounded-[8px] bg-surface border border-border p-4">
                    <span className="text-[11px] font-medium text-text-2">{m.label}</span>
                    <div className="flex items-baseline justify-between gap-2 mt-2">
                      <span className="text-[24px] leading-[30px] font-semibold text-text tabular-nums">
                        {m.value}
                      </span>
                      <span
                        className={
                          m.warn
                            ? 'px-2 py-0.5 rounded-[4px] text-[11px] font-medium bg-[#FFEED9] text-[#281900]'
                            : 'px-2 py-0.5 rounded-[4px] text-[11px] font-medium bg-[#EFF5C8] text-[#191E03]'
                        }
                      >
                        {m.delta}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-6 rounded-[8px] bg-surface border border-border p-4 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-[16px] font-semibold text-text">{activeRole.panelTitle}</p>
                    <p className="text-[13px] text-text-2 mt-1">{activeRole.panelMeta}</p>
                  </div>
                  <svg
                    viewBox="0 0 280 72"
                    className="w-full h-16 overflow-visible"
                    aria-hidden="true"
                  >
                    <line x1="0" y1="62" x2="280" y2="62" stroke="#EAE4DA" strokeWidth="1" />
                    <path
                      d="M 4 50 L 60 40 L 116 44 L 172 26 L 228 22 L 276 14"
                      fill="none"
                      stroke="#777D58"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 4 56 L 60 48 L 116 36 L 172 32 L 228 28 L 276 20"
                      fill="none"
                      stroke="#A35A44"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
                <div className="lg:col-span-6 rounded-[8px] bg-surface border border-border p-4">
                  <p className="text-[16px] font-semibold text-text mb-2">{activeRole.listTitle}</p>
                  <div>
                    {activeRole.listItems.map((item) => (
                      <div
                        key={item.title}
                        className="flex items-center justify-between gap-3 py-2 border-b border-border last:border-b-0"
                      >
                        <span className="text-[13px] text-text">{item.title}</span>
                        <span className="text-[11px] font-medium text-text-2 shrink-0">
                          {item.meta}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Role Description Strip */}
        <div className="mt-6 rounded-[12px] bg-surface border border-border p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-4 flex items-center gap-3">
            <span className="w-10 h-10 rounded-[8px] bg-[#FBF2EC] border border-terracotta-600/25 text-terracotta-600 flex items-center justify-center shrink-0">
              <RoleIcon roleKey={activeRole.key} />
            </span>
            <div>
              <span className="text-[11px] font-medium text-terracotta-600 uppercase">
                Role View
              </span>
              <h3 className="text-[20px] font-semibold text-text">{activeRole.roleTitle}</h3>
            </div>
          </div>
          <p className="md:col-span-8 text-[16px] leading-[24px] text-text-2 text-pretty">
            {activeRole.desc}
          </p>
        </div>
      </div>
    </section>
  );
}
