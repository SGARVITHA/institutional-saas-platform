import type { EventItem } from '../types';
import { cn } from '../utils/cn';

export interface EventCardProps {
  event: EventItem;
}

const THUMB_CLASSES = {
  terracotta: 'bg-champagne-100 border-champagne-200',
  olive: 'bg-surface-2 border-border',
  gold: 'bg-ivory border-champagne-200',
};

export function EventCard({ event }: EventCardProps) {
  return (
    <div className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <div className="w-11 h-12 rounded-(--radius-control) bg-surface-2 border border-border flex flex-col items-center justify-center shrink-0">
        <span className="text-[14px] font-semibold text-text leading-4 num">{event.day}</span>
        <span className="text-[11px] font-medium text-text-2 leading-4">{event.month}</span>
      </div>
      {event.hasThumbnail && (
        <div
          aria-hidden="true"
          className={cn(
            'w-12 h-12 rounded-(--radius-control) border shrink-0 hidden sm:block',
            THUMB_CLASSES[event.thumbnailTone ?? 'terracotta']
          )}
        />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium text-text leading-5 truncate">{event.title}</p>
        <p className="text-[12px] text-text-2 mt-0.5 num">
          {event.time} · {event.location}
        </p>
      </div>
    </div>
  );
}
