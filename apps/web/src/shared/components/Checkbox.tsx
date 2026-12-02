import type { InputHTMLAttributes } from 'react';
import { cn } from '../utils/cn';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
}

export function Checkbox({ id, label, className, disabled, ...props }: CheckboxProps) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'inline-flex items-center gap-2.5 text-[14px] text-text select-none',
        disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer',
        className
      )}
    >
      <input
        id={id}
        type="checkbox"
        disabled={disabled}
        className={cn(
          'h-4 w-4 rounded-sm border border-input-border accent-terracotta-600',
          'cursor-pointer disabled:cursor-not-allowed'
        )}
        {...props}
      />
      <span>{label}</span>
    </label>
  );
}
