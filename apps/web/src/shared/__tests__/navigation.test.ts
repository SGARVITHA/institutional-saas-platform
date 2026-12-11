import { describe, expect, it } from 'vitest';
import { getNavForRole, getStudentPlacementNav } from '../navigation';

describe('Role navigation table', () => {
  it('returns only institution_admin items', () => {
    expect(getNavForRole('institution_admin').map((i) => i.label)).toEqual([
      'Home',
      'People',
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

  it('returns only student items', () => {
    expect(getNavForRole('student').map((i) => i.label)).toEqual([
      'Home',
      'Attendance',
      'Events',
      'Clubs',
      'Placements',
      'Profile',
    ]);
  });

  it('returns dedicated placement_officer items', () => {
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

  it('returns placement-only navigation for student placements interface', () => {
    expect(getStudentPlacementNav().map((i) => i.label)).toEqual([
      'Opportunities',
      'My Applications',
      'My Interviews',
      'My Offers',
      'Placement Profile',
    ]);
  });
});
