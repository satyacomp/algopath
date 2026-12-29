import { HashRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { CourseProvider } from "./context/CourseContext";
import { ProgressProvider } from "./context/ProgressContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Home from "./pages/Home";
import CourseHome from "./pages/CourseHome";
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
      onGithubLogin={signInWithGitHub}
      loading={authLoading}
      error={authError}
    />
  );
}

function SignupRoute() {
  const { user, profile, authReady } = useAuth();

  // Still checking the saved session — render nothing to avoid a flash
  if (!authReady) {
    return null;
  }

  // Not signed in → go to the login page
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Profile is still loading
  if (profile === undefined) {
    return null;
  }

  // Signup already finished → into the app
  if (profile) {
    return <Navigate to="/" replace />;
  }

  return <Signup />;
}

function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <CourseProvider>
          <ProgressProvider>
            <Routes>
              <Route path="/login" element={<LoginRoute />} />
              <Route path="/signup" element={<SignupRoute />} />
              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<Home />} />
                  <Route path="/course/:courseId" element={<CourseHome />} />
                  <Route
                    path="/course/:courseId/week/:weekId"
                    element={<WeekExercises />}
                  />
                  <Route
                    path="/course/:courseId/week/:weekId/exercise/:exerciseId"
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
    </HashRouter>
  );
}

export default App;
