import { cn } from '../utils/cn';

export interface BarChartItem {
  label: string;
  value: number;
  tone?: 'sage' | 'olive' | 'terracotta-500' | 'terracotta-600' | 'gold';
}

export interface BarChartProps {
  items: BarChartItem[];
  max?: number;
  yLabels?: string[];
  unitSuffix?: string;
  height?: number;
  className?: string;
}

const TONE_FILL: Record<NonNullable<BarChartItem['tone']>, string> = {
  sage: 'var(--color-sage)',
  olive: 'var(--color-olive)',
  'terracotta-500': 'var(--color-terracotta-500)',
  'terracotta-600': 'var(--color-terracotta-600)',
  gold: 'var(--color-gold)',
};

export function BarChart({
  items,
  max = 100,
  yLabels = ['25%', '50%', '75%', '100%'],
  unitSuffix = '%',
  height = 200,
  className,
}: BarChartProps) {
  const width = 640;
  const padLeft = 44;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const slotW = plotW / Math.max(items.length, 1);
  const barW = Math.min(48, slotW * 0.52);

  return (
    <div className={cn('w-full', className)}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Bar chart"
      >
        {yLabels.map((lbl, idx) => {
          const y = padTop + plotH - (idx / Math.max(yLabels.length - 1, 1)) * plotH;
          return (
            <g key={lbl}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="var(--color-divider)"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-text-2 text-[11px] num"
              >
                {lbl}
              </text>
            </g>
          );
        })}

        {items.map((item, idx) => {
          const ratio = Math.max(0, Math.min(1, item.value / max));
          const barH = ratio * plotH;
          const x = padLeft + idx * slotW + (slotW - barW) / 2;
          const y = padTop + plotH - barH;
          const fill = TONE_FILL[item.tone ?? 'olive'];

          return (
            <g key={item.label}>
              <rect x={x} y={y} width={barW} height={barH} rx="6" fill={fill} />
              <text
                x={x + barW / 2}
                y={y - 7}
                textAnchor="middle"
                className="fill-text text-[11px] font-semibold num"
              >
                {item.value}
                {unitSuffix}
              </text>
              <text
                x={x + barW / 2}
                y={height - 6}
                textAnchor="middle"
                className="fill-text-2 text-[11px] num"
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
