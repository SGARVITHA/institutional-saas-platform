import { describe, expect, it } from 'vitest';
import {
  buildCsvContent,
  formatLpa,
  formatStipend,
  labelize,
  statusBadgeVariant,
} from '../placementHelpers';

describe('placementHelpers', () => {
  it('formats LPA and monthly stipends consistently', () => {
    expect(formatLpa(12.5)).toBe('12.50 LPA');
    expect(formatStipend(null)).toBe('—');
    expect(formatStipend(35000)).toContain('35,000');
  });

  it('maps status badge variants and humanizes labels', () => {
    expect(labelize('under_review')).toBe('Under Review');
    expect(statusBadgeVariant('accepted')).toBe('success');
    expect(statusBadgeVariant('under_review')).toBe('warning');
    expect(statusBadgeVariant('rejected')).toBe('danger');
  });

  it('escapes CSV values containing commas and quotes', () => {
    const csv = buildCsvContent(
      ['Company', 'Notes'],
      [['Acme, Inc.', 'He said "Hello"']]
    );
    expect(csv).toBe('Company,Notes\n"Acme, Inc.","He said ""Hello"""');
  });
});
