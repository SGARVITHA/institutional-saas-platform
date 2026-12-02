import type { ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface TabItem {
  id: string;
  label: string;
  icon?: ReactNode;
}

export interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
  className?: string;
}

export function Tabs({
  items,
  activeId,
  onChange,
  ariaLabel = 'Section tabs',
  className,
}: TabsProps) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn('inline-flex items-center gap-1 border-b border-border w-full', className)}
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            className={cn(
              'inline-flex items-center gap-2 px-3.5 py-2.5 text-[14px] font-medium -mb-px border-b-2',
              'transition-colors duration-150 ease-out cursor-pointer',
              isActive
                ? 'border-terracotta-600 text-terracotta-600'
                : 'border-transparent text-text-2 hover:text-text hover:border-champagne-200'
            )}
          >
            {item.icon && <span className="shrink-0 inline-flex">{item.icon}</span>}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
