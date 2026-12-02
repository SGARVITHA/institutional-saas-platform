import { cn } from '../utils/cn';

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

export interface DonutChartProps {
  segments: DonutSegment[];
  centerValue: string;
  centerLabel: string;
  size?: number;
  className?: string;
}

export function DonutChart({
  segments,
  centerValue,
  centerLabel,
  size = 160,
  className,
}: DonutChartProps) {
  const total = segments.reduce((acc, s) => acc + s.value, 0) || 1;
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className={cn('inline-flex items-center gap-6 flex-wrap', className)}>
      <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={centerLabel}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--color-surface-2)"
            strokeWidth={strokeWidth}
          />
          {segments.map((seg) => {
            const segLen = (seg.value / total) * circumference;
            const dashArray = `${segLen} ${circumference - segLen}`;
            const dashOffset = -offset;
            offset += segLen;
            return (
              <circle
                key={seg.label}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeDasharray={dashArray}
                strokeDashoffset={dashOffset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-[22px] font-semibold text-text leading-6 num">{centerValue}</span>
          <span className="text-[11px] text-text-2 mt-0.5">{centerLabel}</span>
        </div>
      </div>

      <ul className="flex flex-col gap-2">
        {segments.map((seg) => (
          <li key={seg.label} className="flex items-center gap-2 text-[13px] text-text">
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{ backgroundColor: seg.color }}
              aria-hidden="true"
            />
            <span className="text-text-2">{seg.label}</span>
            <span className="font-medium num ml-auto pl-3">{seg.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
