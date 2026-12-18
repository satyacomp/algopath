import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import Login from "./pages/Login";

function DashboardPage() {
  return (
    <div style={{ display: "flex" }}>

      <Sidebar activeItem="Home" />

      <div style={{ flex: 1 }}>

        <Header />

        <main style={{ padding: "30px" }}>
          <h1>Welcome to AlgoPath</h1>
          <p>Your DSA learning journey starts here.</p>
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
        <Routes>
          <Route path="/login" element={<LoginRoute />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<DashboardPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
