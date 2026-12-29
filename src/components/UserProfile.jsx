import { useAuth } from "../context/AuthContext";
import "../styles/userprofile.css";

function UserProfile() {
  const { user, profile, signOut } = useAuth();

  // No user (e.g. right after logout, before the redirect kicks in)
  if (!user) {
    return null;
  }

  // GitHub sends the avatar + name inside user.user_metadata; the IITM email
  // and display name come from the signup profile
  const meta = user.user_metadata ?? {};
  const avatarUrl = meta.avatar_url;
  const displayName = profile?.name || meta.full_name || meta.name || "Student";
  const email = profile?.email || user.email;

  return (
    <div className="user-profile">

      <div className="user-avatar">
        {avatarUrl ? (
          <img src={avatarUrl} alt={displayName} />
        ) : (
          <span>👤</span>
        )}
      </div>

      <div className="user-info">
        <h4>{displayName}</h4>
        <p>{email}</p>
      </div>

      <button type="button" className="user-logout" onClick={signOut}>
        Log out
      </button>

    </div>
  );
}

export default UserProfile;
