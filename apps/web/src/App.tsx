import React, { Suspense, lazy, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Layout } from './components/Layout';
import { IncidentToast } from './components/IncidentToast';
import { useSecurityFeed, type FeedMessage } from './hooks/useSecurityFeed';

// Public Login kept eager for fast unauthenticated First Contentful Paint
import { LoginPage } from './pages/Login';

// Route-level lazy loading for secondary & heavy dashboard routes
const RegisterPage = lazy(() => import('./pages/Register').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('./pages/Register').then((m) => ({ default: m.ForgotPasswordPage })));
const DashboardPage = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.DashboardPage })));
const LiveMonitoringPage = lazy(() => import('./pages/LiveMonitoring').then((m) => ({ default: m.LiveMonitoringPage })));
const IncidentsPage = lazy(() => import('./pages/Incidents').then((m) => ({ default: m.IncidentsPage })));
const IncidentDetailPage = lazy(() => import('./pages/IncidentDetail').then((m) => ({ default: m.IncidentDetailPage })));
const RiskAnalysisPage = lazy(() => import('./pages/RiskAnalysis').then((m) => ({ default: m.RiskAnalysisPage })));
const PoliciesPage = lazy(() => import('./pages/Policies').then((m) => ({ default: m.PoliciesPage })));
const AssetsPage = lazy(() => import('./pages/Assets').then((m) => ({ default: m.AssetsPage })));
const UsersPage = lazy(() => import('./pages/Users').then((m) => ({ default: m.UsersPage })));
const AnalyticsPage = lazy(() => import('./pages/Analytics').then((m) => ({ default: m.AnalyticsPage })));
const ReportsPage = lazy(() => import('./pages/Reports').then((m) => ({ default: m.ReportsPage })));
const SimulationPage = lazy(() => import('./pages/Simulation').then((m) => ({ default: m.SimulationPage })));
const AuditLogsPage = lazy(() => import('./pages/AuditLogs').then((m) => ({ default: m.AuditLogsPage })));
const SettingsPage = lazy(() => import('./pages/Settings').then((m) => ({ default: m.SettingsPage })));

function RouteFallback() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center font-mono-data text-xs text-cyan-400">
      Loading SOC Module...
    </div>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center font-mono-data text-xs text-cyan-400 bg-[#080D18]">
        Authenticating SOC Session...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function SocAppLayout({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<any>(null);

  const { connected } = useSecurityFeed((msg: FeedMessage) => {
    if (
      msg.type === 'security_event' &&
      msg.incident &&
      ['CRITICAL', 'HIGH'].includes(msg.incident.severity)
    ) {
      setToast(msg.incident);
      setTimeout(() => setToast(null), 8000);
    }
  });

  return (
    <Layout connected={connected}>
      <Suspense fallback={<RouteFallback />}>{children}</Suspense>
      <IncidentToast incident={toast} onClose={() => setToast(null)} />
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            {/* Public Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            {/* Protected SOC Routes */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Navigate to="/dashboard" replace />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <SocAppLayout>
                    <DashboardPage />
                  </SocAppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/live-monitoring"
              element={
                <ProtectedRoute>
                  <SocAppLayout>
                    <LiveMonitoringPage />
                  </SocAppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/security-events"
              element={
                <ProtectedRoute>
                  <SocAppLayout>
                    <LiveMonitoringPage />
                  </SocAppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/incidents"
              element={
                <ProtectedRoute>
                  <SocAppLayout>
                    <IncidentsPage />
                  </SocAppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/incidents/:id"
              element={
                <ProtectedRoute>
                  <SocAppLayout>
                    <IncidentDetailPage />
                  </SocAppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/risk-analysis"
              element={
                <ProtectedRoute>
                  <SocAppLayout>
                    <RiskAnalysisPage />
                  </SocAppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/policies"
              element={
                <ProtectedRoute>
                  <SocAppLayout>
                    <PoliciesPage />
                  </SocAppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/assets"
              element={
                <ProtectedRoute>
                  <SocAppLayout>
                    <AssetsPage />
                  </SocAppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/users"
              element={
                <ProtectedRoute>
                  <SocAppLayout>
                    <UsersPage />
                  </SocAppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/analytics"
              element={
                <ProtectedRoute>
                  <SocAppLayout>
                    <AnalyticsPage />
                  </SocAppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute>
                  <SocAppLayout>
                    <ReportsPage />
                  </SocAppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/simulation"
              element={
                <ProtectedRoute>
                  <SocAppLayout>
                    <SimulationPage />
                  </SocAppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/audit-logs"
              element={
                <ProtectedRoute>
                  <SocAppLayout>
                    <AuditLogsPage />
                  </SocAppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <SocAppLayout>
                    <SettingsPage />
                  </SocAppLayout>
                </ProtectedRoute>
              }
            />

            {/* Fallback Catch-all Route */}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
