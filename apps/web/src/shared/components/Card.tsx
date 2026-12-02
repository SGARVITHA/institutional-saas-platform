import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'elevated' | 'tinted' | 'interactive';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  children: ReactNode;
}

const PADDING_CLASSES = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export function Card({
  variant = 'elevated',
  padding = 'md',
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        'rounded-(--radius-card) border border-border',
        variant === 'elevated' && 'bg-surface shadow-(--shadow-card)',
        variant === 'tinted' && 'bg-ivory shadow-(--shadow-card)',
        variant === 'interactive' &&
          'bg-surface shadow-(--shadow-card) transition-colors duration-150 ease-out hover:border-champagne-200 hover:bg-ivory',
        PADDING_CLASSES[padding],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
