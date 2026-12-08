import { describe, expect, it } from 'vitest';
import {
  APPLICATION_STATUS_META,
  DRIVE_STATUS_META,
  OFFICER_NEXT_STATUSES,
} from '../placementStatus';
import { isPrototypeSession, protoApi, setPrototypeSession } from '../prototypeStore';

describe('Placements status metadata & transitions', () => {
  it('defines badge metadata for every application and drive status', () => {
    expect(Object.keys(APPLICATION_STATUS_META)).toEqual([
      'applied',
      'shortlisted',
      'assessment',
      'interview',
      'selected',
      'rejected',
      'withdrawn',
    ]);
    expect(Object.keys(DRIVE_STATUS_META)).toEqual(['draft', 'published', 'closed', 'archived']);
  });

  it('prevents officer transitions from terminal statuses', () => {
    expect(OFFICER_NEXT_STATUSES.selected).toEqual([]);
    expect(OFFICER_NEXT_STATUSES.rejected).toEqual([]);
    expect(OFFICER_NEXT_STATUSES.withdrawn).toEqual([]);
    expect(OFFICER_NEXT_STATUSES.applied).toContain('shortlisted');
  });
});

describe('Placements prototype store & student isolation', () => {
  it('toggles prototype session flag cleanly', () => {
    setPrototypeSession(true, 'student');
    expect(isPrototypeSession()).toBe(true);
    setPrototypeSession(false);
    expect(isPrototypeSession()).toBe(false);
  });

  it('loads dashboard and student overview data without Supabase auth', () => {
    const dash = protoApi.getDashboard();
    expect(dash.metrics.totalCompanies).toBeGreaterThan(0);
    expect(dash.metrics.totalDrives).toBeGreaterThan(0);

    const studentView = protoApi.getStudentOverview();
    expect(studentView.student?.studentId).toBe('stu-demo-1');
    expect(studentView.applications.every((a) => a.studentId === 'stu-demo-1')).toBe(true);
    expect(studentView.drives.some((d) => d.eligible)).toBe(true);
    expect(studentView.drives.some((d) => !d.eligible && d.eligibilityReasons.length > 0)).toBe(
      true
    );
    expect(studentView.selectedPlacements.length).toBeGreaterThan(0);
  });

  it('supports student apply and withdraw flows while blocking duplicates', () => {
    const applied = protoApi.applyToDrive('drv-2', 'Excited for Data Engineering');
    expect(applied.status).toBe('applied');
    expect(() => protoApi.applyToDrive('drv-2')).toThrow('already applied');

    const withdrawn = protoApi.withdrawApplication(applied.id, 'Testing withdraw');
    expect(withdrawn.status).toBe('withdrawn');
    expect(withdrawn.history?.some((h) => h.toStatus === 'withdrawn')).toBe(true);
  });
});
