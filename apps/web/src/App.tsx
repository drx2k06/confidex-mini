import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Layout } from './components/Layout';
import { IncidentToast } from './components/IncidentToast';
import { useSecurityFeed, type FeedMessage } from './hooks/useSecurityFeed';

// Pages
import { LoginPage } from './pages/Login';
import { RegisterPage, ForgotPasswordPage } from './pages/Register';
import { DashboardPage } from './pages/Dashboard';
import { LiveMonitoringPage } from './pages/LiveMonitoring';
import { IncidentsPage } from './pages/Incidents';
import { IncidentDetailPage } from './pages/IncidentDetail';
import { RiskAnalysisPage } from './pages/RiskAnalysis';
import { PoliciesPage } from './pages/Policies';
import { AssetsPage } from './pages/Assets';
import { UsersPage } from './pages/Users';
import { AnalyticsPage } from './pages/Analytics';
import { ReportsPage } from './pages/Reports';
import { SimulationPage } from './pages/Simulation';
import { AuditLogsPage } from './pages/AuditLogs';
import { SettingsPage } from './pages/Settings';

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
      {children}
      <IncidentToast incident={toast} onClose={() => setToast(null)} />
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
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
      </BrowserRouter>
    </AuthProvider>
  );
}
