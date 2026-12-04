import { describe, expect, it } from 'vitest';
import {
  currentAcademicTerm,
  formatDate,
  formatDateRange,
  inclusiveDays,
  initialsOf,
  pluralDays,
} from '../format';

describe('faculty workflow formatting', () => {
  it('formats dates without timezone drift', () => {
    expect(formatDate('2026-12-04')).toBe('04 Dec 2026');
    expect(formatDate('2026-01-01T00:00:00Z')).toBe('01 Jan 2026');
  });

  it('formats ranges compactly', () => {
    expect(formatDateRange('2026-12-04', '2026-12-04')).toBe('04 Dec 2026');
    expect(formatDateRange('2026-12-04', '2026-12-05')).toBe('04–05 Dec 2026');
    expect(formatDateRange('2026-11-30', '2026-12-02')).toBe('30 Nov – 02 Dec 2026');
    expect(formatDateRange('2026-12-30', '2027-01-02')).toBe('30 Dec 2026 – 02 Jan 2027');
  });

  it('counts days inclusively and rejects bad ranges', () => {
    expect(inclusiveDays('2026-12-04', '2026-12-04')).toBe(1);
    expect(inclusiveDays('2026-12-30', '2027-01-02')).toBe(4);
    expect(inclusiveDays('2026-12-05', '2026-12-04')).toBeNull();
    expect(inclusiveDays('', '2026-12-04')).toBeNull();
    expect(pluralDays(1)).toBe('1 day');
    expect(pluralDays(3)).toBe('3 days');
  });

  it('derives the academic term', () => {
    expect(currentAcademicTerm(new Date(2026, 11, 4))).toBe('2026-27 Odd');
    expect(currentAcademicTerm(new Date(2027, 1, 10))).toBe('2026-27 Even');
    expect(currentAcademicTerm(new Date(2099, 6, 1))).toBe('2099-00 Odd');
  });

  it('builds initials', () => {
    expect(initialsOf('Priya Raman')).toBe('PR');
    expect(initialsOf('Demo Faculty Member')).toBe('DF');
  });
});
