import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { ProfileData } from '../../modules/profile/useProfile';
import { ROLE_META } from '../fakeData';
import { getNavForRole } from '../navigation';
import { Sidebar } from '../components/Sidebar';

vi.mock('../../modules/auth/AuthProvider', () => ({
  useAuth: () => ({
    signOut: vi.fn(),
  }),
}));

function renderSidebar(role: 'student' | 'placement_officer', route: string, mobileOpen = false) {
  const profile: ProfileData = {
    id: `${role}-user-id`,
    fullName: role === 'student' ? 'Ananya Krishnan' : 'Dr. Meenakshi Sundaram',
    email: role === 'student' ? 'student@rmkec.local' : 'officer@rmkec.local',
    avatarUrl: null,
    initials: role === 'student' ? 'AK' : 'MS',
    role,
    roleLabel: ROLE_META[role].label,
    tenantName: 'RMK Engineering College',
  };

  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[route]}>
      <Sidebar
        navItems={getNavForRole(role)}
        roleMeta={ROLE_META[role]}
        profile={profile}
        collapsed={false}
        onToggleCollapse={() => {}}
        mobileOpen={mobileOpen}
        onCloseMobile={() => {}}
      />
    </MemoryRouter>
  );
}

describe('Sidebar role navigation', () => {
  it('shows only Home, Placements, and Log out for student role', () => {
    const html = renderSidebar('student', '/student/placements', true);

    expect(html).toContain('>Home<');
    expect(html).toContain('href="/student"');
    expect(html).toContain('>Placements<');
    expect(html).toContain('href="/student/placements"');
    expect(html).toContain('>Log out<');

    expect(html).not.toContain('Attendance');
    expect(html).not.toContain('Events');
    expect(html).not.toContain('Clubs');
    expect(html).not.toContain('>Profile<');
    expect(html).not.toContain('href="/profile"');
    expect(html).not.toContain('Design System');
    expect(html).not.toContain('href="/design"');
    expect(html).not.toContain('>Soon<');
  });

  it('preserves all existing Placement Officer menu items and sidebar footer links', () => {
    const html = renderSidebar('placement_officer', '/placements');

    for (const label of [
      'Placement Overview',
      'Companies',
      'Placement Drives',
      'Eligibility Pool',
      'Applications',
      'Interviews',
      'Offers',
      'Analytics &amp; Reports',
      'Design System',
      'Log out',
    ]) {
      expect(html).toContain(label);
    }

    expect(html).toContain('href="/placements"');
    expect(html).toContain('href="/placements/companies"');
    expect(html).toContain('href="/placements/drives"');
    expect(html).toContain('href="/placements/eligibility"');
    expect(html).toContain('href="/placements/applications"');
    expect(html).toContain('href="/placements/interviews"');
    expect(html).toContain('href="/placements/offers"');
    expect(html).toContain('href="/placements/analytics"');
    expect(html).toContain('href="/design"');
    expect(html).toContain('href="/profile"');
  });
});
