import type { ReactNode } from 'react';
import { cn } from '../utils/cn';

export type BadgeVariant = 'neutral' | 'terracotta' | 'success' | 'warning' | 'danger';

export interface BadgeProps {
  variant?: BadgeVariant;
  dot?: boolean;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-surface-2 text-text-2 border-border',
  terracotta: 'bg-terracotta-600 text-nav-text border-terracotta-600',
  success: 'bg-ivory text-success border-border',
  warning: 'bg-champagne-100 text-warning border-champagne-200',
  danger: 'bg-ivory text-danger border-border',
};

const DOT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-text-2',
  terracotta: 'bg-nav-text',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
};

export function Badge({
  variant = 'neutral',
  dot = false,
  icon,
  children,
  className,
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[12px] font-medium leading-4',
        'rounded-full border num whitespace-nowrap',
        VARIANT_CLASSES[variant],
        className
      )}
    >
      {dot && (
        <span
          className={cn('h-1.5 w-1.5 rounded-full shrink-0', DOT_CLASSES[variant])}
          aria-hidden="true"
        />
      )}
      {icon && <span className="shrink-0 inline-flex">{icon}</span>}
      {children}
    </span>
  );
}
