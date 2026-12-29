import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "../services/supabase";

const AuthContext = createContext(null);

// Fetch the signup profile row of the signed-in user
// (returns null when the user has not finished signup yet)
async function fetchProfile(userId) {
  const { data, error } = await supabase
    .from("profiles")
    .select("user_id, name, email, created_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data ?? null;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState(null);

  // The last loaded profile, tagged with the userId it belongs to.
  // result = { userId, profile, error } — profile is null while signup is pending
  const [profileResult, setProfileResult] = useState(null);

  // On first load: restore the saved session (if any) and listen for changes
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  const userId = user?.id ?? null;

  // Load this user's profile whenever the signed-in user changes
  useEffect(() => {
    if (!userId) {
      return;
    }

    let cancelled = false;

    fetchProfile(userId)
      .then((row) => {
        if (!cancelled) {
          setProfileResult({ userId, profile: row, error: null });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setProfileResult({ userId, profile: null, error: err.message });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // undefined = still loading, null = signed in but signup not finished yet,
  // object = { user_id, name, email, created_at } after first signup
  const profileReady =
    Boolean(userId) && profileResult !== null && profileResult.userId === userId;
  const profile = profileReady ? profileResult.profile : undefined;
  const profileError = profileReady ? profileResult.error : null;

  // Sends the browser to GitHub's authorize page. When the user comes back,
  // Supabase detects the session in the URL automatically.
  async function signInWithGitHub() {
    setAuthError(null);
    setAuthLoading(true);

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "github",
      options: {
        redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}`,
      },
    });

    if (error) {
      setAuthError(error.message);
      setAuthLoading(false);
    }
  }

  // First signup: saves the student's name + IITM email. The SQL function
  // complete_signup validates both again on the server (domain rule included).
  async function completeSignup(name, email) {
    const { data, error } = await supabase.rpc("complete_signup", {
      p_name: name,
      p_email: email,
    });

    if (error) {
      throw new Error(error.message);
    }

    setProfileResult({ userId, profile: data, error: null });
    return data;
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  const value = {
    user,
    profile,
    profileError,
    authReady,
    authLoading,
    authError,
    signInWithGitHub,
    completeSignup,
    signOut,
  };

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }

  return context;
}
