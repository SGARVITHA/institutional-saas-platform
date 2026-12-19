import { describe, expect, it } from 'vitest';
import { getNavForRole } from '../navigation';

describe('Role navigation table', () => {
  it('returns only institution_admin items', () => {
    expect(getNavForRole('institution_admin').map((i) => i.label)).toEqual([
      'Home',
      'People',
      'Placements',
      'Academic Structure',
      'Modules',
      'Analytics',
      'Settings',
    ]);
  });

  it('returns only hod items', () => {
    expect(getNavForRole('hod').map((i) => i.label)).toEqual([
      'Home',
      'Department',
      'Faculty',
      'Students',
      'Analytics',
    ]);
  });

  it('returns only faculty items', () => {
    expect(getNavForRole('faculty').map((i) => i.label)).toEqual([
      'Home',
      'My Classes',
      'Attendance',
      'Leave',
      'Events',
    ]);
  });

  it('returns only student items while preserving existing navigation', () => {
    const studentItems = getNavForRole('student');
    expect(studentItems.map((i) => i.label)).toEqual([
      'Home',
      'Attendance',
      'Events',
      'Clubs',
      'Placements',
      'Profile',
    ]);
    expect(studentItems.find((i) => i.id === 'student-placements')?.implemented).toBe(true);
    expect(studentItems.find((i) => i.id === 'student-profile')?.implemented).toBe(true);
  });

  it('returns only placement_officer items', () => {
    expect(getNavForRole('placement_officer').map((i) => i.label)).toEqual([
      'Placement Overview',
      'Companies',
      'Placement Drives',
      'Eligibility Pool',
      'Applications',
      'Interviews',
      'Offers',
      'Analytics & Reports',
    ]);
  });
});
