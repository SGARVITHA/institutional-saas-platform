import { lazy } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearWidgetsForTest,
  getWidgetsForRole,
  registerWidget,
} from '../widgets/registry';

const DummyWidget = lazy(async () => ({
  default: () => null,
}));

describe('Widget registry', () => {
  beforeEach(() => {
    clearWidgetsForTest();
  });

  it('never returns a faculty-only widget for a student', () => {
    registerWidget({
      id: 'faculty.only.test',
      title: 'Faculty Only',
      roles: ['faculty'],
      slot: 'home',
      order: 1,
      size: 'compact',
      component: DummyWidget,
    });

    expect(getWidgetsForRole('faculty', 'home').map((w) => w.id)).toEqual(['faculty.only.test']);
    expect(getWidgetsForRole('student', 'home')).toEqual([]);
  });

  it('prevents duplicate widget IDs', () => {
    registerWidget({
      id: 'dup.widget',
      title: 'First',
      roles: ['student'],
      slot: 'home',
      order: 1,
      size: 'compact',
      component: DummyWidget,
    });

    expect(() =>
      registerWidget({
        id: 'dup.widget',
        title: 'Duplicate',
        roles: ['student'],
        slot: 'home',
        order: 2,
        size: 'compact',
        component: DummyWidget,
      })
    ).toThrow('Widget "dup.widget" is already registered.');
  });
});
