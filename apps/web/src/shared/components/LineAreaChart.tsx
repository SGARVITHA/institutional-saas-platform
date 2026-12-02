import { useId } from 'react';
import { cn } from '../utils/cn';

export interface LineAreaSeries {
  name: string;
  data: number[];
  color: string;
}

export interface LineAreaChartProps {
  labels: string[];
  series: LineAreaSeries[];
  yLabels?: string[];
  min?: number;
  max?: number;
  highlightLabel?: string;
  height?: number;
  className?: string;
}

export function LineAreaChart({
  labels,
  series,
  yLabels = ['0', '5k', '10k', '15k'],
  min = 0,
  max,
  highlightLabel,
  height = 200,
  className,
}: LineAreaChartProps) {
  const gradId = useId();
  const width = 640;
  const padLeft = 40;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const allValues = series.flatMap((s) => s.data);
  const computedMax = max ?? (Math.max(...allValues) || 100);
  const range = computedMax - min || 1;

  const toX = (i: number) =>
    padLeft + (i / Math.max(labels.length - 1, 1)) * plotW;
  const toY = (v: number) =>
    padTop + plotH - ((v - min) / range) * plotH;

  const gridRows = yLabels.length;

  return (
    <div className={cn('w-full', className)}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Trend line chart"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-terracotta-500)" stopOpacity="0.16" />
            <stop offset="100%" stopColor="var(--color-terracotta-500)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {yLabels.map((lbl, idx) => {
          const y = padTop + plotH - (idx / Math.max(gridRows - 1, 1)) * plotH;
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

        {series.map((s, sIdx) => {
          const pts = s.data.map((v, i) => `${toX(i).toFixed(1)},${toY(v).toFixed(1)}`);
          const linePath = `M ${pts.join(' L ')}`;
          const areaPath = `${linePath} L ${toX(s.data.length - 1).toFixed(1)},${(padTop + plotH).toFixed(1)} L ${toX(0).toFixed(1)},${(padTop + plotH).toFixed(1)} Z`;

          const lastX = toX(s.data.length - 1);
          const lastY = toY(s.data[s.data.length - 1] ?? min);

          return (
            <g key={s.name}>
              {sIdx === 0 && <path d={areaPath} fill={`url(#${gradId})`} />}
              <path
                d={linePath}
                fill="none"
                stroke={s.color}
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {sIdx === 0 && (
                <>
                  <circle cx={lastX} cy={lastY} r="4" fill="var(--color-ink-900)" />
                  {highlightLabel && (
                    <g transform={`translate(${lastX - 24}, ${lastY - 28})`}>
                      <rect
                        width="48"
                        height="20"
                        rx="6"
                        fill="var(--color-ink-900)"
                      />
                      <text
                        x="24"
                        y="13.5"
                        textAnchor="middle"
                        className="fill-nav-text text-[11px] font-semibold num"
                      >
                        {highlightLabel}
                      </text>
                    </g>
                  )}
                </>
              )}
            </g>
          );
        })}

        {labels.map((lbl, idx) => (
          <text
            key={lbl}
            x={toX(idx)}
            y={height - 6}
            textAnchor="middle"
            className="fill-text-2 text-[11px]"
          >
            {lbl}
          </text>
        ))}
      </svg>
    </div>
  );
}
