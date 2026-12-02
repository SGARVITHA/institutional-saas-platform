import type { InputHTMLAttributes } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '../utils/cn';

export interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  onClear?: () => void;
}

export function SearchInput({ value, onClear, className, ...props }: SearchInputProps) {
  const hasValue = typeof value === 'string' && value.length > 0;

  return (
    <div className={cn('relative flex items-center', className)}>
      <Search
        className="h-4 w-4 text-text-2 absolute left-3 pointer-events-none"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        className={cn(
          'w-full h-(--control-height) bg-surface-2 text-text placeholder:text-text-2',
          'text-[16px] md:text-[14px] rounded-(--radius-control) border border-border',
          'pl-9 pr-8 transition-colors duration-150 ease-out',
          'hover:border-input-border focus:bg-surface focus:border-terracotta-600',
          'disabled:opacity-60 disabled:cursor-not-allowed'
        )}
        {...props}
      />
      {hasValue && onClear && (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear search"
          className="absolute right-2 p-1 rounded text-text-2 hover:text-text cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
