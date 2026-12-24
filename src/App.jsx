import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { CourseProvider } from "./context/CourseContext";
import { ProgressProvider } from "./context/ProgressContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import Login from "./pages/Login";
import WeekExercises from "./pages/WeekExercises";
import ExerciseDetails from "./pages/ExerciseDetails";
import Progress from "./pages/Progress";
import Admin from "./pages/Admin";

function AppLayout() {
  return (
    <div style={{ display: "flex" }}>

      <Sidebar />

      <div style={{ flex: 1 }}>

        <Header />

        <main style={{ padding: "30px" }}>
          <Outlet />
        </main>

      </div>

    </div>
  );
}

function DashboardPage() {
  return (
    <>
      <h1>Welcome to AlgoPath</h1>
      <p>Your DSA learning journey starts here.</p>
    </>
  );
}

function LoginRoute() {
  const { user, authReady, signInWithGitHub, authLoading, authError } = useAuth();

  // Still checking the saved session — render nothing to avoid a flash
  if (!authReady) {
    return null;
  }

  // Already signed in → no need for the login page
  if (user) {
    return <Navigate to="/" replace />;
  }

  return (
    <Login
      onGitHubLogin={signInWithGitHub}
      loading={authLoading}
      error={authError}
    />
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CourseProvider>
          <ProgressProvider>
            <Routes>
              <Route path="/login" element={<LoginRoute />} />
              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<DashboardPage />} />
                  <Route path="/week/:weekId" element={<WeekExercises />} />
                  <Route
                    path="/week/:weekId/exercise/:exerciseId"
                    element={<ExerciseDetails />}
                  />
                  <Route path="/progress" element={<Progress />} />
                  <Route path="/admin" element={<Admin />} />
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ProgressProvider>
        </CourseProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
