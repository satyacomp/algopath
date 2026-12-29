import { useState } from "react";
import logo from "../assets/iitm-logo.svg";
import { useAuth } from "../context/AuthContext";
import "../styles/login.css";

// Same rules the SQL function complete_signup enforces on the server
const STUDENT_EMAIL_RE = /^[a-z0-9._%+-]+@ds\.study\.iitm\.ac\.in$/;
const STAFF_EMAIL_RE = /^[a-z0-9._%+-]+@study\.iitm\.ac\.in$/;

// First-signup form: full name + IITM email, shown once after GitHub login
function Signup() {
  const { user, profileError, completeSignup, signOut } = useAuth();

  // GitHub sends the name inside user.user_metadata — prefill the form with it
  const meta = user?.user_metadata ?? {};
  const githubName = meta.full_name || meta.name || "";
  const githubUser = meta.user_name || meta.preferred_username || "";

  const [name, setName] = useState(githubName);
  const [email, setEmail] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setError("Please enter your full name.");
      return;
    }

    if (!STUDENT_EMAIL_RE.test(cleanEmail) && !STAFF_EMAIL_RE.test(cleanEmail)) {
      setError(
        "Enter your IITM email: xxxxx@ds.study.iitm.ac.in (students) or xxxxx@study.iitm.ac.in (staff)."
      );
      return;
    }

    setBusy(true);

    try {
      await completeSignup(cleanName, cleanEmail);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="login-page">

      {/* Signup card */}
      <div className="login-card">

        {/* Brand section */}
        <div className="login-brand">
          <img src={logo} alt="IITM logo" className="login-logo" />
          <h2>AlgoPath</h2>
          <p>Learn. Code. Master.</p>
        </div>

        <h1 className="login-title">Complete your signup</h1>
        <p className="login-subtitle">
          You're signed in with GitHub{githubUser ? ` as @${githubUser}` : ""}.
          Add your name and IITM email to finish creating your AlgoPath
          account.
        </p>

        {profileError && (
          <p className="login-error" role="alert">
            Could not load your profile: {profileError}
          </p>
        )}

        <form className="login-form" onSubmit={handleSubmit}>
          <div>
            <label className="login-label" htmlFor="signup-name">
              Full name
            </label>
            <input
              id="signup-name"
              className="login-input"
              type="text"
              placeholder="Your full name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={busy}
              autoComplete="name"
            />
          </div>

          <div>
            <label className="login-label" htmlFor="signup-email">
              Student email
            </label>
            <input
              id="signup-email"
              className="login-input"
              type="email"
              placeholder="xxxxx@ds.study.iitm.ac.in"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={busy}
              autoComplete="email"
            />
            <p className="login-hint">
              Students: xxxxx@ds.study.iitm.ac.in · Staff / admin:
              xxxxx@study.iitm.ac.in
            </p>
          </div>

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="login-github-button"
            disabled={busy}
          >
            {busy ? "Creating your account…" : "Complete signup"}
          </button>
        </form>

        <p className="login-note">
          Wrong GitHub account?{" "}
          <button type="button" className="login-link-button" onClick={signOut}>
            Log out
          </button>{" "}
          and sign in again.
        </p>

      </div>

    </div>
  );
}

export default Signup;
