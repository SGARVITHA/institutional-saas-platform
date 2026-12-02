import { Suspense } from 'react';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { Skeleton } from '../components/Skeleton';
import type { UserRole } from '../types';
import { cn } from '../utils/cn';
import { WidgetErrorBoundary } from './WidgetErrorBoundary';
import { getWidgetsForRole, type WidgetSlotName } from './registry';

export interface WidgetSlotProps {
  role: UserRole;
  slot?: WidgetSlotName;
}

export function WidgetSlot({ role, slot = 'home' }: WidgetSlotProps) {
  const widgets = getWidgetsForRole(role, slot);

  if (widgets.length === 0) {
    return (
      <EmptyState
        title="No widgets configured"
        description="There are no dashboard widgets registered for your role yet."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {widgets.map((widget) => {
        const WidgetComponent = widget.component;
        return (
          <div
            key={widget.id}
            className={cn(widget.size === 'wide' ? 'lg:col-span-12' : 'lg:col-span-6')}
          >
            <WidgetErrorBoundary title={widget.title}>
              <Suspense
                fallback={
                  <Card padding="lg" className="space-y-3">
                    <Skeleton className="h-5 w-1/3" />
                    <Skeleton className="h-32 w-full" />
                  </Card>
                }
              >
                <WidgetComponent />
              </Suspense>
            </WidgetErrorBoundary>
          </div>
        );
      })}
    </div>
  );
}
