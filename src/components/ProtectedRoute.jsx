import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function ProtectedRoute() {
  const { user, profile, authReady } = useAuth();

  // Still checking whether a saved session exists — don't redirect yet
  if (!authReady) {
    return <p style={{ padding: "30px" }}>Checking your session…</p>;
  }

  // Not signed in → send the user to the login page
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Profile is still loading from the database
  if (profile === undefined) {
    return <p style={{ padding: "30px" }}>Loading your profile…</p>;
  }

  // Signed in but signup not finished yet → collect name + student email
  if (profile === null) {
    return <Navigate to="/signup" replace />;
  }

  // Signed in with a finished signup → render the child route
  return <Outlet />;
}

export default ProtectedRoute;
