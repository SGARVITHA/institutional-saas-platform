import { cn } from '../utils/cn';

export interface AvatarProps {
  initials: string;
  name?: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'terracotta' | 'ink' | 'champagne';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'h-8 w-8 text-[12px]',
  md: 'h-9 w-9 text-[13px]',
  lg: 'h-11 w-11 text-[14px]',
};

const TONE_CLASSES = {
  terracotta: 'bg-terracotta-600 text-nav-text',
  ink: 'bg-ink-800 text-nav-text',
  champagne: 'bg-champagne-100 text-text border border-champagne-200',
};

export function Avatar({
  initials,
  name,
  size = 'md',
  tone = 'terracotta',
  className,
}: AvatarProps) {
  return (
    <span
      role="img"
      aria-label={name ?? initials}
      className={cn(
        'inline-flex items-center justify-center rounded-full font-semibold shrink-0 select-none',
        SIZE_CLASSES[size],
        TONE_CLASSES[tone],
        className
      )}
    >
      {initials}
    </span>
  );
}
