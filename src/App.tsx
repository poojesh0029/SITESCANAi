import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { ApiStatusProvider } from './context/ApiStatusContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { BatchProcessingPage } from './pages/BatchProcessingPage';
import { DamageAnalysisPage } from './pages/DamageAnalysisPage';
import { InteractiveMapPage } from './pages/InteractiveMapPage';
import { LoginPage } from './pages/LoginPage';
import { MethodologyPage } from './pages/MethodologyPage';
import { ModelPerformancePage } from './pages/ModelPerformancePage';
import { NewAssessmentPage } from './pages/NewAssessmentPage';
import { OverviewPage } from './pages/OverviewPage';
import { PriorityZonesPage } from './pages/PriorityZonesPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <AppLayout>{children}</AppLayout>;
}

function PublicOnlyLogin() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return <LoginPage />;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <ApiStatusProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/login" element={<PublicOnlyLogin />} />
                <Route path="/" element={<ProtectedRoute><OverviewPage /></ProtectedRoute>} />
                <Route path="/assess" element={<ProtectedRoute><NewAssessmentPage /></ProtectedRoute>} />
                <Route path="/analysis" element={<ProtectedRoute><DamageAnalysisPage /></ProtectedRoute>} />
                <Route path="/zones" element={<ProtectedRoute><PriorityZonesPage /></ProtectedRoute>} />
                <Route path="/map" element={<ProtectedRoute><InteractiveMapPage /></ProtectedRoute>} />
                <Route path="/batch" element={<ProtectedRoute><BatchProcessingPage /></ProtectedRoute>} />
                <Route path="/reports" element={<ProtectedRoute><ReportsPage /></ProtectedRoute>} />
                <Route path="/model" element={<ProtectedRoute><ModelPerformancePage /></ProtectedRoute>} />
                <Route path="/methodology" element={<ProtectedRoute><MethodologyPage /></ProtectedRoute>} />
                <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ApiStatusProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
