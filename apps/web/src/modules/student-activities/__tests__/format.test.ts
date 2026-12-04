import { describe, expect, it } from 'vitest';
import { dueUrgency, formatDate, formatHours, initialsOf, localTodayIso } from '../format';

describe('student activities formatting', () => {
  it('formats dates without timezone drift', () => {
    expect(formatDate('2026-12-04')).toBe('04 Dec 2026');
    expect(formatDate('2026-01-09T12:00:00Z')).toBe('09 Jan 2026');
  });

  it('computes due urgency relative to today', () => {
    expect(dueUrgency(null, '2026-12-04')).toBeNull();
    expect(dueUrgency('2026-12-03', '2026-12-04')).toBe('overdue');
    expect(dueUrgency('2026-12-04', '2026-12-04')).toBe('soon');
    expect(dueUrgency('2026-12-07', '2026-12-04')).toBe('soon');
    expect(dueUrgency('2026-12-08', '2026-12-04')).toBe('normal');
  });

  it('formats hours cleanly', () => {
    expect(formatHours(null)).toBe('—');
    expect(formatHours(undefined)).toBe('—');
    expect(formatHours(4)).toBe('4 hrs');
    expect(formatHours(4.5)).toBe('4.5 hrs');
  });

  it('extracts initials and local ISO date', () => {
    expect(initialsOf('Priya Raman')).toBe('PR');
    expect(initialsOf('Demo Student')).toBe('DS');
    expect(localTodayIso(new Date(2026, 11, 4))).toBe('2026-12-04');
  });
});
