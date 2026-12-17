import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppLayout } from './components/layout/AppLayout';
import { Login } from './pages/Login';
const Dashboard = React.lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })));
const Employees = React.lazy(() => import('./pages/Employees').then((m) => ({ default: m.Employees })));
const Shops = React.lazy(() => import('./pages/Shops').then((m) => ({ default: m.Shops })));
const Vendors = React.lazy(() => import('./pages/Vendors').then((m) => ({ default: m.Vendors })));
const Shifts = React.lazy(() => import('./pages/Shifts').then((m) => ({ default: m.Shifts })));
const Schedules = React.lazy(() => import('./pages/Schedules').then((m) => ({ default: m.Schedules })));
const BulkShift = React.lazy(() => import('./pages/BulkShift').then((m) => ({ default: m.BulkShift })));
const Attendance = React.lazy(() => import('./pages/Attendance').then((m) => ({ default: m.Attendance })));
const Leaves = React.lazy(() => import('./pages/Leaves').then((m) => ({ default: m.Leaves })));
const Marketing = React.lazy(() => import('./pages/Marketing').then((m) => ({ default: m.Marketing })));
const Notifications = React.lazy(() => import('./pages/Notifications').then((m) => ({ default: m.Notifications })));
const Reports = React.lazy(() => import('./pages/Reports').then((m) => ({ default: m.Reports })));
const AuditLogs = React.lazy(() => import('./pages/AuditLogs').then((m) => ({ default: m.AuditLogs })));
const RolesPermissions = React.lazy(() => import('./pages/RolesPermissions').then((m) => ({ default: m.RolesPermissions })));
const Settings = React.lazy(() => import('./pages/Settings').then((m) => ({ default: m.Settings })));
const Profile = React.lazy(() => import('./pages/Profile').then((m) => ({ default: m.Profile })));
const RoleManagement = React.lazy(() => import('./pages/RoleManagement').then((m) => ({ default: m.RoleManagement })));
const RoleMap = React.lazy(() => import('./pages/RoleMap').then((m) => ({ default: m.RoleMap })));
const WebsiteDashboard = React.lazy(() => import('./pages/website/WebsiteDashboard').then((m) => ({ default: m.WebsiteDashboard })));
const WebsiteJobs = React.lazy(() => import('./pages/website/WebsiteJobs').then((m) => ({ default: m.WebsiteJobs })));
const WebsiteApplications = React.lazy(() => import('./pages/website/WebsiteApplications').then((m) => ({ default: m.WebsiteApplications })));

const ProtectedRoute: React.FC<{ children: React.ReactNode; roles?: string[] }> = ({ children, roles }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter basename="/kvradmin">
        <React.Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-slate-50"><div className="w-8 h-8 border-4 border-[#1b357f] border-t-transparent rounded-full animate-spin"></div></div>}>
        <Routes>
          {/* /kvradmin = admin login. Everything else below requires an authenticated Super Admin. */}
          <Route path="/" element={<Login />} />
          <Route path="/login" element={<Navigate to="/" replace />} />

          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/profile" element={<Profile />} />
            <Route
              path="/role-management"
              element={
                <ProtectedRoute roles={['SUPER_ADMIN']}>
                  <RoleManagement />
                </ProtectedRoute>
              }
            />
            <Route
              path="/role-management/role-map"
              element={
                <ProtectedRoute roles={['SUPER_ADMIN']}>
                  <RoleMap />
                </ProtectedRoute>
              }
            />
            <Route
              path="/website-edit"
              element={
                <ProtectedRoute roles={['SUPER_ADMIN']}>
                  <WebsiteDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/website-edit/jobs"
              element={
                <ProtectedRoute roles={['SUPER_ADMIN']}>
                  <WebsiteJobs />
                </ProtectedRoute>
              }
            />
            <Route
              path="/website-edit/applications"
              element={
                <ProtectedRoute roles={['SUPER_ADMIN']}>
                  <WebsiteApplications />
                </ProtectedRoute>
              }
            />
            <Route path="/employees" element={<Employees />} />
            <Route path="/shops" element={<Shops />} />
            <Route path="/vendors" element={<Vendors />} />
            <Route path="/shifts" element={<Shifts />} />
            <Route path="/schedules" element={<Schedules />} />
            <Route path="/bulk-shift" element={<BulkShift />} />
            <Route path="/attendance" element={<Attendance />} />
            <Route path="/leaves" element={<Leaves />} />
            <Route path="/marketing" element={<Marketing />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/audit-logs" element={<AuditLogs />} />
            <Route path="/roles-permissions" element={<RolesPermissions />} />
            <Route path="/settings" element={<Settings />} />
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
        </React.Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
