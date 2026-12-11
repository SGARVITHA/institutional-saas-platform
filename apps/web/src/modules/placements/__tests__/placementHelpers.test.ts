import { describe, expect, it } from 'vitest';
import {
  buildCsvContent,
  formatLpa,
  formatStipend,
  labelize,
  statusBadgeVariant,
} from '../placementHelpers';

describe('placementHelpers', () => {
  it('maps placement statuses to CampusOps badge variants', () => {
    expect(statusBadgeVariant('open')).toBe('success');
    expect(statusBadgeVariant('accepted')).toBe('success');
    expect(statusBadgeVariant('shortlisted')).toBe('terracotta');
    expect(statusBadgeVariant('interview')).toBe('warning');
    expect(statusBadgeVariant('rejected')).toBe('danger');
    expect(statusBadgeVariant('draft')).toBe('neutral');
  });

  it('formats LPA, stipends, and enum labels', () => {
    expect(formatLpa(12.5)).toBe('12.50 LPA');
    expect(formatStipend(45000)).toContain('45,000');
    expect(formatStipend(null)).toBe('—');
    expect(labelize('super_dream')).toBe('Super Dream');
  });

  it('escapes commas and quotes when generating CSV content', () => {
    const csv = buildCsvContent(
      ['Company', 'Notes'],
      [['Acme, Inc.', 'Quoted "role"']]
    );
    expect(csv).toBe('Company,Notes\n"Acme, Inc.","Quoted ""role"""');
  });
});
