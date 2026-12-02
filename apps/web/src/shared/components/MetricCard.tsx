import {
  AlertCircle,
  Briefcase,
  CalendarCheck,
  GraduationCap,
  Users,
} from 'lucide-react';
import type { MetricItem } from '../types';
import { cn } from '../utils/cn';

export interface MetricCardProps {
  metric: MetricItem;
  className?: string;
}

const TINT_CLASSES: Record<MetricItem['tint'], string> = {
  terracotta: 'bg-ivory border-border',
  olive: 'bg-surface-2 border-border',
  gold: 'bg-ivory border-champagne-200',
  rose: 'bg-surface border-border',
};

const ICON_TONE: Record<MetricItem['tint'], string> = {
  terracotta: 'text-terracotta-600',
  olive: 'text-olive',
  gold: 'text-warning',
  rose: 'text-terracotta-600',
};

const SPARK_STROKE: Record<MetricItem['tint'], string> = {
  terracotta: 'var(--color-terracotta-500)',
  olive: 'var(--color-olive)',
  gold: 'var(--color-gold)',
  rose: 'var(--color-terracotta-500)',
};

function MetricIcon({ icon, className }: { icon: MetricItem['icon']; className?: string }) {
  switch (icon) {
    case 'students':
      return <Users className={className} aria-hidden="true" />;
    case 'faculty':
      return <GraduationCap className={className} aria-hidden="true" />;
    case 'attendance':
      return <CalendarCheck className={className} aria-hidden="true" />;
    case 'placements':
      return <Briefcase className={className} aria-hidden="true" />;
    case 'alerts':
      return <AlertCircle className={className} aria-hidden="true" />;
  }
}

export function MetricCard({ metric, className }: MetricCardProps) {
  const max = Math.max(...metric.sparkline);
  const min = Math.min(...metric.sparkline);
  const range = max - min || 1;
  const points = metric.sparkline
    .map((val, idx) => {
      const x = (idx / Math.max(metric.sparkline.length - 1, 1)) * 64;
      const y = 22 - ((val - min) / range) * 18;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div
      className={cn(
        'rounded-(--radius-card) border p-4 shadow-(--shadow-card) flex flex-col justify-between gap-3',
        TINT_CLASSES[metric.tint],
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <MetricIcon icon={metric.icon} className={cn('h-4 w-4', ICON_TONE[metric.tint])} />
        <span
          className={cn(
            'text-[12px] font-medium num',
            metric.deltaTone === 'urgent' ? 'text-danger' : 'text-text-2'
          )}
        >
          {metric.delta}
        </span>
      </div>

      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="text-[28px] leading-8.5 font-semibold tracking-[-0.5px] text-text num">
            {metric.value}
          </div>
          <div className="text-[12px] text-text-2 mt-0.5">{metric.label}</div>
        </div>
        <svg
          width="64"
          height="24"
          viewBox="0 0 64 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <polyline
            fill="none"
            stroke={SPARK_STROKE[metric.tint]}
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={points}
          />
        </svg>
      </div>
    </div>
  );
}
