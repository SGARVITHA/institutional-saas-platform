import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './modules/auth/AuthProvider';
import { ClaimPage } from './modules/auth/ClaimPage';
import { ForgotPasswordPage } from './modules/auth/ForgotPasswordPage';
import { LoginPage } from './modules/auth/LoginPage';
import { ResetPasswordPage } from './modules/auth/ResetPasswordPage';
import { RouteGuard } from './modules/auth/RouteGuard';
import { PlatformAdminPage } from './modules/admin/PlatformAdminPage';
import { ClubDetailPage } from './modules/clubs/ClubDetailPage';
import { ClubsPage } from './modules/clubs/ClubsPage';
import { EventBridgePage } from './modules/clubs/EventBridgePage';
import { DashboardPage } from './modules/dashboard/DashboardPage';
import { ForbiddenPage } from './modules/dashboard/ForbiddenPage';
import { DesignPage } from './modules/design/DesignPage';
import { LandingPage } from './modules/marketing/LandingPage';
import { RequestAccessPage } from './modules/marketing/RequestAccessPage';
import { AcademicCalendarPage } from './modules/ops/AcademicCalendarPage';
import { AcademicStructurePage } from './modules/ops/AcademicStructurePage';
import { OperationsOverviewPage } from './modules/ops/OperationsOverviewPage';
import { CsvImportPage } from './modules/people/CsvImportPage';
import { PeoplePage } from './modules/people/PeoplePage';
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
          path="/admin/academic"
          element={
            <RoleRoute allowedRole="institution_admin">
              <OperationsOverviewPage />
            </RoleRoute>
          }
        />
        <Route path="/operations" element={<OperationsOverviewPage />} />
        <Route path="/operations/structure" element={<AcademicStructurePage />} />
        <Route path="/operations/departments/:id" element={<AcademicStructurePage />} />
        <Route path="/operations/calendar" element={<AcademicCalendarPage />} />
        <Route
          path="/hod"
          element={
            <RoleRoute allowedRole="hod">
              <DashboardPage userRole="hod" />
            </RoleRoute>
          }
        />
        <Route
          path="/hod/department"
          element={
            <RoleRoute allowedRole="hod">
              <AcademicStructurePage />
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
          path="/student/clubs"
          element={
            <RoleRoute allowedRole="student">
              <ClubsPage />
            </RoleRoute>
          }
        />
        <Route path="/clubs" element={<ClubsPage />} />
        <Route path="/clubs/:id" element={<ClubDetailPage />} />
        <Route path="/events/new" element={<EventBridgePage />} />
        <Route
          path="/placements"
          element={
            <RoleRoute allowedRole="placement_officer">
              <DashboardPage userRole="placement_officer" />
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

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PublicHomeRoute />} />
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
