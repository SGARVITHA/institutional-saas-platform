import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';
import { cn } from '../utils/cn';

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'rounded-(--radius-card) border border-border bg-surface p-8 text-center flex flex-col items-center justify-center gap-3',
        className
      )}
    >
      <div className="h-11 w-11 rounded-full bg-surface-2 border border-border flex items-center justify-center text-text-2">
        {icon ?? <Inbox className="h-5 w-5" aria-hidden="true" />}
      </div>
      <div className="max-w-sm">
        <h3 className="text-[16px] font-semibold text-text">{title}</h3>
        <p className="text-[14px] text-text-2 mt-1">{description}</p>
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
