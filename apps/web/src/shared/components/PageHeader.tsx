import type { ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({ title, subtitle, eyebrow, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        'flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6',
        className
      )}
    >
      <div>
        {eyebrow && (
          <p className="text-[12px] font-medium text-text-2 mb-1 num">{eyebrow}</p>
        )}
        <h1 className="font-display text-[28px] leading-8.5 lg:text-[36px] lg:leading-11 font-semibold tracking-[-0.25px] lg:tracking-[-0.4px] text-text">
          {title}
        </h1>
        {subtitle && <p className="text-[14px] text-text-2 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </header>
  );
}
