import { useState } from 'react';
import { Badge } from '../../shared/components/Badge';
import { BarChart } from '../../shared/components/BarChart';
import { Card } from '../../shared/components/Card';
import { PageHeader } from '../../shared/components/PageHeader';
import { Select } from '../../shared/components/Select';
import {
  PLACEMENT_RECRUITERS,
  PLACEMENT_YEARLY_TRENDS,
  ROLE_META,
} from '../../shared/fakeData';

export function PlacementOfficerDashboard() {
  const meta = ROLE_META.placement_officer;
  const [semester, setSemester] = useState('this-semester');

  return (
    <div className="space-y-6">
      <PageHeader
        title={meta.greetingTitle}
        subtitle={meta.greetingSubtitle}
        actions={
          <Select
            aria-label="Filter placement period"
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            options={[
              { value: 'this-semester', label: 'This Semester' },
              { value: 'academic-year', label: 'Academic Year 2026' },
            ]}
            className="w-42.5"
          />
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card
          variant="tinted"
          padding="lg"
          className="lg:col-span-4 flex flex-col justify-between gap-6"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-text">Placement Rate</h2>
            <Badge variant="success">+3.1%</Badge>
          </div>

          <div>
            <div className="text-[32px] leading-9.5 font-semibold text-text num">93.1%</div>
            <p className="text-[13px] text-text-2 mt-1 num">
              1,142 of 1,226 eligible students placed
            </p>
          </div>

          <svg viewBox="0 0 220 36" className="w-full h-9" aria-hidden="true">
            <line
              x1="6"
              y1="30"
              x2="210"
              y2="8"
              stroke="var(--color-olive)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="210" cy="8" r="4" fill="var(--color-ink-900)" />
          </svg>
        </Card>

        <Card padding="lg" className="lg:col-span-8">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-[16px] font-semibold text-text">Top Recruiters</h2>
            <span className="text-[12px] text-text-2 num">48 total visiting organizations</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {PLACEMENT_RECRUITERS.map((rec) => (
              <div
                key={rec.id}
                className="flex items-center justify-between px-4 py-3 rounded-(--radius-control) bg-surface-2 border border-border"
              >
                <span className="text-[14px] font-medium text-text">{rec.company}</span>
                <span className="text-[13px] text-text-2 num">{rec.offers} offers</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card padding="lg">
        <div className="mb-4">
          <h2 className="text-[16px] font-semibold text-text">Yearly Placement Trends</h2>
          <p className="text-[13px] text-text-2">
            Annual placement percentage across graduating cohorts (2022–2026)
          </p>
        </div>

        <BarChart
          items={PLACEMENT_YEARLY_TRENDS.map((t) => ({
            label: t.year,
            value: t.value,
            tone: t.tone,
          }))}
          max={100}
          yLabels={['25%', '50%', '75%', '100%']}
          unitSuffix="%"
        />
      </Card>
    </div>
  );
}
