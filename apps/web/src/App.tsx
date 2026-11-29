import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/auth";
import { AppLayout } from "@/layouts/AppLayout";
import { LoginPage } from "@/pages/Login";
import { RegisterPage } from "@/pages/Register";
import { DashboardPage } from "@/pages/Dashboard";
import { PlainEnglishAuthoringPage } from "@/pages/PlainEnglishAuthoring";
import { RecorderLocatorPickerPage } from "@/pages/RecorderLocatorPicker";
import { RunSetupPage } from "@/pages/RunSetup";
import { ResultsAiRepairPage } from "@/pages/ResultsAiRepair";
import { ProjectsPage } from "@/pages/Projects";
import { PlaceholderPage } from "@/pages/Placeholder";
import { TestSuitesPage } from "@/pages/TestSuites";
import { SuiteEditorPage } from "@/pages/SuiteEditor";
import { BatchRunDetailPage } from "@/pages/BatchRunDetail";
import { ReportsPage } from "@/pages/Reports";
import { TestHistoryPage } from "@/pages/TestHistory";
import { VisualTestingPage } from "@/pages/VisualTesting";
import { AutomationPage } from "@/pages/Automation";
import { Loader2 } from "lucide-react";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuthStore();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function AuthRedirect({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuthStore();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

export default function App() {
  const checkAuth = useAuthStore((s) => s.checkAuth);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route
            path="/login"
            element={
              <AuthRedirect>
                <LoginPage />
              </AuthRedirect>
            }
          />
          <Route
            path="/register"
            element={
              <AuthRedirect>
                <RegisterPage />
              </AuthRedirect>
            }
          />

          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            {/* Stepwise Core Product Screens */}
            <Route path="/" element={<DashboardPage />} />
            <Route path="/author" element={<PlainEnglishAuthoringPage />} />
            <Route path="/recorder" element={<RecorderLocatorPickerPage />} />
            <Route path="/run-setup" element={<RunSetupPage />} />
            <Route path="/results" element={<ResultsAiRepairPage />} />
            <Route path="/test-runs/:runId" element={<ResultsAiRepairPage />} />

            {/* Extended Project Management & Lab */}
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/projects/:projectId/suites" element={<TestSuitesPage />} />
            <Route path="/projects/:projectId/suites/:suiteId" element={<SuiteEditorPage />} />
            <Route path="/projects/:projectId/suites/:suiteId/run" element={<RunSetupPage />} />
            <Route path="/test-runs/batch/:batchId" element={<BatchRunDetailPage />} />
            <Route path="/browser-lab" element={<PlaceholderPage title="Browser Lab" />} />
            <Route path="/automation" element={<AutomationPage />} />
            <Route path="/test-history" element={<TestHistoryPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/visual-testing" element={<VisualTestingPage />} />
            <Route path="/integrations" element={<PlaceholderPage title="Integrations" />} />
            <Route path="/team" element={<PlaceholderPage title="Team Management" />} />
            <Route path="/settings" element={<PlaceholderPage title="Settings" />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
