import type { SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../utils/cn';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options: SelectOption[];
  hasError?: boolean;
}

export function Select({ options, hasError = false, className, disabled, ...props }: SelectProps) {
  return (
    <div className="relative inline-flex items-center w-full">
      <select
        disabled={disabled}
        aria-invalid={hasError || undefined}
        className={cn(
          'w-full h-(--control-height) appearance-none bg-surface text-text',
          'text-[16px] md:text-[14px] font-medium rounded-(--radius-control) border',
          'pl-3 pr-9 transition-colors duration-150 ease-out cursor-pointer',
          'disabled:bg-surface-2 disabled:opacity-60 disabled:cursor-not-allowed',
          hasError
            ? 'border-danger'
            : 'border-input-border hover:border-text focus:border-terracotta-600',
          className
        )}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="h-4 w-4 text-text-2 absolute right-3 pointer-events-none"
        aria-hidden="true"
      />
    </div>
  );
}
