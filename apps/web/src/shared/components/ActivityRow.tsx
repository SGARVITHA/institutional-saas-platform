import {
  Briefcase,
  Calendar,
  CalendarCheck,
  FileText,
  FlaskConical,
  UserCheck,
} from 'lucide-react';
import type { ActivityItem } from '../types';

export interface ActivityRowProps {
  item: ActivityItem;
}

function ActivityIcon({ icon }: { icon: ActivityItem['icon'] }) {
  const cls = 'h-4 w-4 text-text-2';
  switch (icon) {
    case 'placement':
      return <Briefcase className={cls} aria-hidden="true" />;
    case 'attendance':
      return <CalendarCheck className={cls} aria-hidden="true" />;
    case 'faculty':
      return <UserCheck className={cls} aria-hidden="true" />;
    case 'event':
      return <Calendar className={cls} aria-hidden="true" />;
    case 'lab':
      return <FlaskConical className={cls} aria-hidden="true" />;
    case 'exam':
      return <FileText className={cls} aria-hidden="true" />;
  }
}

export function ActivityRow({ item }: ActivityRowProps) {
  return (
    <div className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <div className="h-8 w-8 rounded-(--radius-control) bg-surface-2 border border-border flex items-center justify-center shrink-0 mt-0.5">
        <ActivityIcon icon={item.icon} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] text-text leading-5">{item.title}</p>
        <p className="text-[12px] text-text-2 mt-0.5 num">{item.meta}</p>
      </div>
    </div>
  );
}
