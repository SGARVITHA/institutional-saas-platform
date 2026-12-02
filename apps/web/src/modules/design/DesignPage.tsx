import { useState } from 'react';
import { Calendar, CheckCircle2, Mail, Plus } from 'lucide-react';
import { ActivityRow } from '../../shared/components/ActivityRow';
import { Avatar } from '../../shared/components/Avatar';
import { Badge } from '../../shared/components/Badge';
import { BarChart } from '../../shared/components/BarChart';
import { Breadcrumb } from '../../shared/components/Breadcrumb';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { Checkbox } from '../../shared/components/Checkbox';
import { DataTable, type DataTableColumn } from '../../shared/components/DataTable';
import { DonutChart } from '../../shared/components/DonutChart';
import { EmptyState } from '../../shared/components/EmptyState';
import { EventCard } from '../../shared/components/EventCard';
import { FormField } from '../../shared/components/FormField';
import { LineAreaChart } from '../../shared/components/LineAreaChart';
import { MetricCard } from '../../shared/components/MetricCard';
import { Modal } from '../../shared/components/Modal';
import { PageHeader } from '../../shared/components/PageHeader';
import { SearchInput } from '../../shared/components/SearchInput';
import { Select } from '../../shared/components/Select';
import { Skeleton } from '../../shared/components/Skeleton';
import { Tabs } from '../../shared/components/Tabs';
import { TextInput } from '../../shared/components/TextInput';
import { Toast } from '../../shared/components/Toast';
import {
  ADMIN_ACTIVITIES,
  ADMIN_EVENTS,
  ADMIN_METRICS,
  ADMIN_PERFORMANCE_SERIES,
  HOD_FACULTY_ROSTER,
  PLACEMENT_YEARLY_TRENDS,
} from '../../shared/fakeData';
import type { FacultyRosterItem } from '../../shared/types';

const TOKEN_SWATCHES = [
  { name: 'bg', varName: '--color-bg', className: 'bg-bg' },
  { name: 'surface', varName: '--color-surface', className: 'bg-surface' },
  { name: 'surface-2', varName: '--color-surface-2', className: 'bg-surface-2' },
  { name: 'ivory', varName: '--color-ivory', className: 'bg-ivory' },
  { name: 'champagne-100', varName: '--color-champagne-100', className: 'bg-champagne-100' },
  { name: 'ink-900', varName: '--color-ink-900', className: 'bg-ink-900' },
  { name: 'terracotta-600', varName: '--color-terracotta-600', className: 'bg-terracotta-600' },
  { name: 'terracotta-500', varName: '--color-terracotta-500', className: 'bg-terracotta-500' },
  { name: 'olive', varName: '--color-olive', className: 'bg-olive' },
  { name: 'sage', varName: '--color-sage', className: 'bg-sage' },
  { name: 'gold', varName: '--color-gold', className: 'bg-gold' },
  { name: 'danger', varName: '--color-danger', className: 'bg-danger' },
];

const DEMO_COLUMNS: DataTableColumn<FacultyRosterItem>[] = [
  { key: 'name', header: 'Faculty', render: (r) => <span className="font-medium">{r.name}</span> },
  { key: 'courses', header: 'Courses', render: (r) => <span className="num">{r.courses}</span> },
  { key: 'weeklyLoad', header: 'Load', render: (r) => <span className="num">{r.weeklyLoad}</span> },
  {
    key: 'status',
    header: 'Status',
    render: (r) => (
      <Badge variant={r.status === 'Balanced' ? 'success' : 'warning'}>{r.status}</Badge>
    ),
  },
];

export function DesignPage() {
  const [searchValue, setSearchValue] = useState('');
  const [selectValue, setSelectValue] = useState('cse');
  const [checked, setChecked] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedRows, setSelectedRows] = useState<string[]>(['fac-a']);
  const [modalOpen, setModalOpen] = useState(false);
  const [showToast, setShowToast] = useState(true);

  const toggleRow = (key: string) => {
    setSelectedRows((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  return (
    <div className="space-y-8 pb-12">
      <div>
        <Breadcrumb items={[{ label: 'Dashboard', href: '/' }, { label: 'Design System' }]} />
        <PageHeader
          title="CampusOps Design System"
          subtitle="Canonical tokens, typography, and interactive component states sourced from docs/design/tokens.css."
        />
      </div>

      {/* 1. Typography */}
      <Card padding="lg" className="space-y-4">
        <h2 className="text-[16px] font-semibold text-text">Typography</h2>
        <div className="space-y-3 border-t border-divider pt-4">
          <div>
            <span className="text-[12px] text-text-2">
              Display (Cormorant Garamond · Page Titles Only)
            </span>
            <p className="font-display text-[36px] leading-11 font-semibold text-text">
              Good Morning, Demo Admin
            </p>
          </div>
          <div>
            <span className="text-[12px] text-text-2">Title Large (DM Sans 20px / 600)</span>
            <p className="text-[20px] leading-7 font-semibold text-text">
              Institution Performance Overview
            </p>
          </div>
          <div>
            <span className="text-[12px] text-text-2">Metric Large (DM Sans 28px / 600 · tabular-nums)</span>
            <p className="text-[28px] leading-8.5 font-semibold text-text num">
              4,862 · 92.4% · 12.8k
            </p>
          </div>
          <div>
            <span className="text-[12px] text-text-2">Body Medium (DM Sans 14px / 400)</span>
            <p className="text-[14px] leading-5 text-text">
              Primary copy uses deep espresso (#302A27) on warm ivory (#FFFCF7) for 13.8:1 contrast.
            </p>
          </div>
          <div>
            <span className="text-[12px] text-text-2">Metadata (DM Sans 12px / 500)</span>
            <p className="text-[12px] leading-4 font-medium text-text-2 num">
              Mon, 1 Dec 2026 · 118 / 163 classes attended
            </p>
          </div>
        </div>
      </Card>

      {/* 2. Colour Tokens */}
      <Card padding="lg" className="space-y-4">
        <h2 className="text-[16px] font-semibold text-text">Colour Tokens</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {TOKEN_SWATCHES.map((swatch) => (
            <div
              key={swatch.name}
              className="rounded-(--radius-control) border border-border overflow-hidden bg-surface"
            >
              <div className={`h-12 w-full border-b border-border ${swatch.className}`} />
              <div className="p-2">
                <p className="text-[12px] font-medium text-text">{swatch.name}</p>
                <p className="text-[11px] text-text-2 truncate">{swatch.varName}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* 3. Buttons & Badges & Avatars */}
      <Card padding="lg" className="space-y-6">
        <div>
          <h2 className="text-[16px] font-semibold text-text mb-3">Buttons</h2>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}>
              Primary Action
            </Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <Button variant="primary" loading>
              Loading
            </Button>
            <Button variant="secondary" disabled>
              Disabled
            </Button>
            <Button variant="secondary" size="icon" aria-label="Calendar">
              <Calendar className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="pt-4 border-t border-divider">
          <h2 className="text-[16px] font-semibold text-text mb-3">Badges &amp; Avatars</h2>
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="neutral">Neutral</Badge>
            <Badge variant="terracotta" dot>
              3 Pending
            </Badge>
            <Badge variant="success" dot>
              Balanced
            </Badge>
            <Badge variant="warning">Shortage Warning</Badge>
            <Badge variant="danger">Action Required</Badge>
            <span className="mx-2 text-divider">|</span>
            <Avatar initials="DA" name="Demo Admin" size="sm" tone="terracotta" />
            <Avatar initials="DH" name="Demo HOD" size="md" tone="ink" />
            <Avatar initials="DS" name="Demo Student" size="lg" tone="champagne" />
          </div>
        </div>
      </Card>

      {/* 4. Form Controls */}
      <Card padding="lg" className="space-y-4">
        <h2 className="text-[16px] font-semibold text-text">Form Controls</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <FormField
            id="demo-email"
            label="Institutional Email"
            helperText="Use your @rmkec.ac.in address."
            required
          >
            <TextInput
              id="demo-email"
              type="email"
              placeholder="faculty@rmkec.ac.in"
              leftIcon={<Mail className="h-4 w-4" aria-hidden="true" />}
            />
          </FormField>

          <FormField
            id="demo-error"
            label="Course Code (Error State)"
            error="Course code must follow CS301 format."
          >
            <TextInput id="demo-error" defaultValue="INVALID" hasError />
          </FormField>

          <FormField id="demo-search" label="Search Input">
            <SearchInput
              id="demo-search"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              onClear={() => setSearchValue('')}
              placeholder="Search students or faculty..."
            />
          </FormField>

          <FormField id="demo-dept" label="Department Select">
            <Select
              id="demo-dept"
              value={selectValue}
              onChange={(e) => setSelectValue(e.target.value)}
              options={[
                { value: 'cse', label: 'Computer Science & Engineering' },
                { value: 'ece', label: 'Electronics & Communication' },
                { value: 'mech', label: 'Mechanical Engineering' },
              ]}
            />
          </FormField>
        </div>

        <div className="pt-2 flex flex-wrap gap-6">
          <Checkbox
            id="demo-check"
            label="Include verified attendance records"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
          />
          <Checkbox id="demo-check-disabled" label="Disabled option" disabled />
        </div>
      </Card>

      {/* 5. Metric Cards */}
      <div className="space-y-3">
        <h2 className="text-[16px] font-semibold text-text">Metric Cards</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {ADMIN_METRICS.map((m) => (
            <MetricCard key={m.id} metric={m} />
          ))}
        </div>
      </div>

      {/* 6. Tabs & DataTable */}
      <Card padding="lg" className="space-y-4">
        <h2 className="text-[16px] font-semibold text-text">Tabs &amp; Selectable DataTable</h2>
        <Tabs
          activeId={activeTab}
          onChange={setActiveTab}
          items={[
            { id: 'overview', label: 'Overview' },
            {
              id: 'roster',
              label: 'Faculty Roster',
              icon: <CheckCircle2 className="h-4 w-4" aria-hidden="true" />,
            },
            { id: 'schedule', label: 'Schedule' },
          ]}
        />
        <DataTable
          columns={DEMO_COLUMNS}
          rows={HOD_FACULTY_ROSTER}
          getRowKey={(r) => r.id}
          selectable
          selectedKeys={selectedRows}
          onToggleRow={toggleRow}
        />
      </Card>

      {/* 7. ActivityRow & EventCard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="lg">
          <h2 className="text-[16px] font-semibold text-text mb-4">Event Cards</h2>
          <div className="divide-y divide-divider">
            {ADMIN_EVENTS.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        </Card>
        <Card padding="lg">
          <h2 className="text-[16px] font-semibold text-text mb-4">Activity Rows</h2>
          <div className="divide-y divide-divider">
            {ADMIN_ACTIVITIES.map((act) => (
              <ActivityRow key={act.id} item={act} />
            ))}
          </div>
        </Card>
      </div>

      {/* 8. Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="lg">
          <h2 className="text-[16px] font-semibold text-text mb-4">Line Area Chart</h2>
          <LineAreaChart
            labels={ADMIN_PERFORMANCE_SERIES.labels}
            highlightLabel="12.8k"
            series={[
              {
                name: 'Students',
                data: ADMIN_PERFORMANCE_SERIES.students,
                color: 'var(--color-olive)',
              },
              {
                name: 'Faculty',
                data: ADMIN_PERFORMANCE_SERIES.faculty,
                color: 'var(--color-terracotta-500)',
              },
            ]}
          />
        </Card>

        <Card padding="lg" className="space-y-6">
          <div>
            <h2 className="text-[16px] font-semibold text-text mb-4">Bar Chart</h2>
            <BarChart
              items={PLACEMENT_YEARLY_TRENDS.map((t) => ({
                label: t.year,
                value: t.value,
                tone: t.tone,
              }))}
            />
          </div>
          <div className="pt-4 border-t border-divider">
            <h2 className="text-[16px] font-semibold text-text mb-4">Donut Chart</h2>
            <DonutChart
              centerValue="92.4%"
              centerLabel="Attendance"
              segments={[
                { label: 'Present', value: 118, color: 'var(--color-olive)' },
                { label: 'On Duty', value: 12, color: 'var(--color-gold)' },
                { label: 'Absent', value: 33, color: 'var(--color-terracotta-500)' },
              ]}
            />
          </div>
        </Card>
      </div>

      {/* 9. Feedback & Overlays */}
      <Card padding="lg" className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-text">Feedback, Skeleton &amp; Modal</h2>
          <Button variant="primary" size="sm" onClick={() => setModalOpen(true)}>
            Open Modal
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {showToast ? (
            <Toast
              tone="success"
              title="Attendance register saved"
              description="CS301 · 64 student records updated."
              onDismiss={() => setShowToast(false)}
            />
          ) : (
            <Button variant="secondary" size="sm" onClick={() => setShowToast(true)}>
              Show Toast Again
            </Button>
          )}
          <Toast
            tone="warning"
            title="Shortage notice threshold"
            description="Students below 75.0% require dean approval."
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2 p-4 rounded-(--radius-control) border border-border">
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-16 w-full" />
          </div>
          <EmptyState
            title="No pending approvals"
            description="All leave requests for this week have been processed."
            action={<Button variant="secondary" size="sm">View Archive</Button>}
          />
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Confirm Semester Verification"
        description="This action marks the CSE attendance register as verified."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => setModalOpen(false)}>
              Confirm
            </Button>
          </>
        }
      >
        <p className="text-[14px] text-text-2">
          All 64 enrolled students in CS301 have been accounted for. You can press Escape or click
          Cancel to close this dialog.
        </p>
      </Modal>
    </div>
  );
}
