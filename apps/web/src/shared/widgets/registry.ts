import type { ComponentType, LazyExoticComponent } from 'react';
import type { UserRole } from '../types';

export type WidgetSlotName = 'home';

export interface WidgetDefinition {
  id: string;
  title: string;
  roles: UserRole[];
  slot: WidgetSlotName;
  order: number;
  size: 'compact' | 'wide';
  component: LazyExoticComponent<ComponentType>;
}

const registry = new Map<string, WidgetDefinition>();

export function registerWidget(def: WidgetDefinition): void {
  if (registry.has(def.id)) {
    throw new Error(`Widget "${def.id}" is already registered.`);
  }
  registry.set(def.id, def);
}

export function getWidgetsForRole(
  role: UserRole,
  slot: WidgetSlotName = 'home'
): WidgetDefinition[] {
  return Array.from(registry.values())
    .filter((w) => w.slot === slot && w.roles.includes(role))
    .sort((a, b) => a.order - b.order);
}

export function clearWidgetsForTest(): void {
  registry.clear();
}
