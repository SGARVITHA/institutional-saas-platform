import { useEffect, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './modules/auth/AuthProvider';
import { setDevPreviewRole } from './modules/auth/devPreview';
import { ClaimPage } from './modules/auth/ClaimPage';
import { ForgotPasswordPage } from './modules/auth/ForgotPasswordPage';
import { LoginPage } from './modules/auth/LoginPage';
import { ResetPasswordPage } from './modules/auth/ResetPasswordPage';
import { RouteGuard } from './modules/auth/RouteGuard';
import { PlatformAdminPage } from './modules/admin/PlatformAdminPage';
import { DashboardPage } from './modules/dashboard/DashboardPage';
import { ForbiddenPage } from './modules/dashboard/ForbiddenPage';
import { DesignPage } from './modules/design/DesignPage';
import { LandingPage } from './modules/marketing/LandingPage';
import { RequestAccessPage } from './modules/marketing/RequestAccessPage';
import { CsvImportPage } from './modules/people/CsvImportPage';
import { PeoplePage } from './modules/people/PeoplePage';
import { ApplicationsPage as PlacementsApplicationsPage } from './modules/placements/ApplicationsPage';
import { CompaniesPage as PlacementsCompaniesPage } from './modules/placements/CompaniesPage';
import { DrivesPage as PlacementsDrivesPage } from './modules/placements/DrivesPage';
import { EligibilityPoolPage as PlacementsEligibilityPage } from './modules/placements/EligibilityPoolPage';
import { InterviewsPage as PlacementsInterviewsPage } from './modules/placements/InterviewsPage';
import { OffersPage as PlacementsOffersPage } from './modules/placements/OffersPage';
import { PlacementsEntryPage } from './modules/placements/PlacementsEntryPage';
import { PlacementsDashboardPage } from './modules/placements/PlacementsDashboardPage';
import { ReportsPage as PlacementsReportsPage } from './modules/placements/ReportsPage';
import { StudentPlacementsPage } from './modules/placements/StudentPlacementsPage';
import { ProfilePage } from './modules/profile/ProfilePage';
import { AppShell } from './shared/components/AppShell';
import { Skeleton } from './shared/components/Skeleton';
import { ROLE_HOME_PATH } from './shared/navigation';
import type { UserRole } from './shared/types';

function RoleRoute({
  allowedRole,
  children,
}: {
  allowedRole: UserRole;
  children: ReactNode;
}) {
  const { role } = useAuth();
  if (role !== allowedRole) {
    return <ForbiddenPage />;
  }
  return <>{children}</>;
}

function AuthenticatedShell() {
  const { role } = useAuth();

  if (!role) {
    return null;
  }

  return (
    <AppShell role={role}>
      <Routes>
        <Route path="/" element={<Navigate to={ROLE_HOME_PATH[role]} replace />} />
        <Route
          path="/platform"
          element={
            <RoleRoute allowedRole="platform_admin">
              <PlatformAdminPage />
            </RoleRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <RoleRoute allowedRole="institution_admin">
              <DashboardPage userRole="institution_admin" />
            </RoleRoute>
          }
        />
        <Route
          path="/admin/people"
          element={
            <RoleRoute allowedRole="institution_admin">
              <PeoplePage />
            </RoleRoute>
          }
        />
        <Route
          path="/admin/people/import"
          element={
            <RoleRoute allowedRole="institution_admin">
              <CsvImportPage />
            </RoleRoute>
          }
        />
        <Route
          path="/hod"
          element={
            <RoleRoute allowedRole="hod">
              <DashboardPage userRole="hod" />
            </RoleRoute>
          }
        />
        <Route
          path="/faculty"
          element={
            <RoleRoute allowedRole="faculty">
              <DashboardPage userRole="faculty" />
            </RoleRoute>
          }
        />
        <Route
          path="/student"
          element={
            <RoleRoute allowedRole="student">
              <DashboardPage userRole="student" />
            </RoleRoute>
          }
        />
        <Route
          path="/student/placements"
          element={
            <RoleRoute allowedRole="student">
              <StudentPlacementsPage section="opportunities" />
            </RoleRoute>
          }
        />
        <Route
          path="/student/placements/applications"
          element={
            <RoleRoute allowedRole="student">
              <StudentPlacementsPage section="applications" />
            </RoleRoute>
          }
        />
        <Route
          path="/student/placements/interviews"
          element={
            <RoleRoute allowedRole="student">
              <StudentPlacementsPage section="interviews" />
            </RoleRoute>
          }
        />
        <Route
          path="/student/placements/offers"
          element={
            <RoleRoute allowedRole="student">
              <StudentPlacementsPage section="offers" />
            </RoleRoute>
          }
        />
        <Route
          path="/student/placements/profile"
          element={
            <RoleRoute allowedRole="student">
              <StudentPlacementsPage section="profile" />
            </RoleRoute>
          }
        />
        <Route
          path="/placements"
          element={
            <RoleRoute allowedRole="placement_officer">
              <PlacementsDashboardPage />
            </RoleRoute>
          }
        />
        <Route
          path="/placements/companies"
          element={
            <RoleRoute allowedRole="placement_officer">
              <PlacementsCompaniesPage />
            </RoleRoute>
          }
        />
        <Route
          path="/placements/drives"
          element={
            <RoleRoute allowedRole="placement_officer">
              <PlacementsDrivesPage />
            </RoleRoute>
          }
        />
        <Route
          path="/placements/eligibility"
          element={
            <RoleRoute allowedRole="placement_officer">
              <PlacementsEligibilityPage />
            </RoleRoute>
          }
        />
        <Route
          path="/placements/applications"
          element={
            <RoleRoute allowedRole="placement_officer">
              <PlacementsApplicationsPage />
            </RoleRoute>
          }
        />
        <Route
          path="/placements/interviews"
          element={
            <RoleRoute allowedRole="placement_officer">
              <PlacementsInterviewsPage />
            </RoleRoute>
          }
        />
        <Route
          path="/placements/offers"
          element={
            <RoleRoute allowedRole="placement_officer">
              <PlacementsOffersPage />
            </RoleRoute>
          }
        />
        <Route
          path="/placements/analytics"
          element={
            <RoleRoute allowedRole="placement_officer">
              <PlacementsReportsPage />
            </RoleRoute>
          }
        />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/design" element={<DesignPage />} />
        <Route path="*" element={<Navigate to={ROLE_HOME_PATH[role]} replace />} />
      </Routes>
    </AppShell>
  );
}

function PublicHomeRoute() {
  const { session, role, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-3">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  if (!session) {
    return <LandingPage />;
  }

  if (role && ROLE_HOME_PATH[role]) {
    return <Navigate to={ROLE_HOME_PATH[role]} replace />;
  }

  return <LandingPage />;
}

function DevPreviewEntry() {
  const { target } = useParams<{ target: string }>();
  const navigate = useNavigate();

  useEffect(() => {
    if (!import.meta.env.DEV) {
      navigate('/', { replace: true });
      return;
    }
    if (target === 'student') {
      setDevPreviewRole('student');
      navigate('/student/placements', { replace: true });
      return;
    }
    setDevPreviewRole('placement_officer');
    navigate('/placements', { replace: true });
  }, [navigate, target]);

  return null;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PublicHomeRoute />} />
          <Route path="/placements-portal" element={<PlacementsEntryPage />} />
          {import.meta.env.DEV && (
            <Route path="/dev-preview/:target" element={<DevPreviewEntry />} />
          )}
          <Route path="/request-access" element={<RequestAccessPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/claim" element={<ClaimPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route
            path="/*"
            element={
              <RouteGuard>
                <AuthenticatedShell />
              </RouteGuard>
            }
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
