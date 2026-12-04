import type { ReactNode, TextareaHTMLAttributes } from 'react';
import { AlertCircle, RotateCw } from 'lucide-react';
import { Badge } from '../../../shared/components/Badge';
import { Button } from '../../../shared/components/Button';
import { Card } from '../../../shared/components/Card';
import { Skeleton } from '../../../shared/components/Skeleton';
import { cn } from '../../../shared/utils/cn';
import type { LeaveStatus } from '../facultyWorkflowApi';
import { LEAVE_STATUS_BADGE, LEAVE_STATUS_LABEL } from '../format';

export function ErrorBanner({
  message,
  onRetry,
  className,
}: {
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'rounded-(--radius-card) border border-danger/30 bg-ivory p-4 flex items-start gap-3',
        className
      )}
    >
      <AlertCircle className="h-5 w-5 text-danger shrink-0 mt-0.5" aria-hidden="true" />
      <p className="text-[14px] text-text flex-1">{message}</p>
      {onRetry && (
        <Button
          variant="secondary"
          size="sm"
          onClick={onRetry}
          leftIcon={<RotateCw className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Retry
        </Button>
      )}
    </div>
  );
}

export function FormError({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="rounded-(--radius-control) border border-danger/30 bg-ivory px-3 py-2 text-[13px] text-danger font-medium"
    >
      {message}
    </div>
  );
}

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export function TextArea({ hasError = false, className, ...props }: TextAreaProps) {
  return (
    <textarea
      aria-invalid={hasError || undefined}
      className={cn(
        'w-full min-h-24 bg-surface text-text placeholder:text-text-2 px-3 py-2',
        'text-[16px] md:text-[14px] rounded-(--radius-control) border resize-y',
        'transition-colors duration-150 ease-out',
        hasError
          ? 'border-danger'
          : 'border-input-border hover:border-text focus:border-terracotta-600',
        className
      )}
      {...props}
    />
  );
}

export function LeaveStatusBadge({ status }: { status: LeaveStatus }) {
  return (
    <Badge variant={LEAVE_STATUS_BADGE[status]} dot>
      {LEAVE_STATUS_LABEL[status]}
    </Badge>
  );
}

export function StatTile({
  label,
  value,
  hint,
  icon,
  loading,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon: ReactNode;
  loading?: boolean;
}) {
  return (
    <Card padding="md" className="flex items-start gap-3">
      <span className="h-9 w-9 rounded-(--radius-control) bg-ivory border border-border flex items-center justify-center text-terracotta-600 shrink-0">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[12px] font-medium text-text-2">{label}</p>
        {loading ? (
          <Skeleton className="h-7 w-12 mt-1" />
        ) : (
          <p className="text-[24px] leading-8 font-semibold text-text num">{value}</p>
        )}
        {hint && <p className="text-[12px] text-text-2">{hint}</p>}
      </div>
    </Card>
  );
}

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-9 w-9 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-8 w-20" />
        </div>
      ))}
    </div>
  );
}

export function SectionHeading({
  title,
  description,
  actions,
  badge,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-[16px] font-semibold text-text">{title}</h2>
          {badge}
        </div>
        {description && <p className="text-[13px] text-text-2">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}
