import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function ProtectedRoute() {
  const { user, authReady } = useAuth();

  // Still checking whether a saved session exists — don't redirect yet
  if (!authReady) {
    return <p style={{ padding: "30px" }}>Checking your session…</p>;
  }

  // Not signed in → send the user to the login page
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Signed in → render the child route
  return <Outlet />;
}

export default ProtectedRoute;
