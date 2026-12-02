import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '../utils/cn';

export type ToastTone = 'info' | 'success' | 'warning' | 'danger';

export interface ToastProps {
  title: string;
  description?: string;
  tone?: ToastTone;
  onDismiss?: () => void;
  className?: string;
}

const TONE_CLASSES: Record<ToastTone, string> = {
  info: 'border-border bg-surface text-text',
  success: 'border-border bg-ivory text-text',
  warning: 'border-champagne-200 bg-champagne-100 text-text',
  danger: 'border-danger/40 bg-ivory text-text',
};

function ToastIcon({ tone }: { tone: ToastTone }) {
  switch (tone) {
    case 'success':
      return <CheckCircle2 className="h-4 w-4 text-success shrink-0 mt-0.5" aria-hidden="true" />;
    case 'warning':
      return <AlertCircle className="h-4 w-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />;
    case 'danger':
      return <AlertCircle className="h-4 w-4 text-danger shrink-0 mt-0.5" aria-hidden="true" />;
    case 'info':
      return <Info className="h-4 w-4 text-terracotta-600 shrink-0 mt-0.5" aria-hidden="true" />;
  }
}

export function Toast({
  title,
  description,
  tone = 'info',
  onDismiss,
  className,
}: ToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'rounded-(--radius-control) border px-4 py-3 shadow-(--shadow-card) flex items-start gap-3',
        TONE_CLASSES[tone],
        className
      )}
    >
      <ToastIcon tone={tone} />
      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-medium text-text">{title}</p>
        {description && <p className="text-[13px] text-text-2 mt-0.5">{description}</p>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="p-1 rounded text-text-2 hover:text-text cursor-pointer shrink-0"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
