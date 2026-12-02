import type { InputHTMLAttributes, ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
  leftIcon?: ReactNode;
}

export function TextInput({
  hasError = false,
  leftIcon,
  className,
  disabled,
  ...props
}: TextInputProps) {
  return (
    <div className="relative flex items-center">
      {leftIcon && (
        <span
          className="absolute left-3 text-text-2 pointer-events-none inline-flex"
          aria-hidden="true"
        >
          {leftIcon}
        </span>
      )}
      <input
        disabled={disabled}
        aria-invalid={hasError || undefined}
        className={cn(
          'w-full h-(--control-height) bg-surface text-text placeholder:text-text-2',
          'text-[16px] md:text-[14px] rounded-(--radius-control) border',
          'transition-colors duration-150 ease-out',
          'disabled:bg-surface-2 disabled:opacity-60 disabled:cursor-not-allowed',
          leftIcon ? 'pl-9 pr-3' : 'px-3',
          hasError
            ? 'border-danger'
            : 'border-input-border hover:border-text focus:border-terracotta-600',
          className
        )}
        {...props}
      />
    </div>
  );
}
