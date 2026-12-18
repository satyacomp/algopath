import { useAuth } from "../context/AuthContext";
import "../styles/userprofile.css";

function UserProfile() {
  const { user, signOut } = useAuth();

  // No user (e.g. right after logout, before the redirect kicks in)
  if (!user) {
    return null;
  }

  // GitHub sends these profile fields inside user.user_metadata
  const meta = user.user_metadata ?? {};
  const avatarUrl = meta.avatar_url;
  const fullName = meta.full_name || meta.name;
  const userName = meta.user_name || meta.preferred_username;

  const displayName = fullName || userName || user.email || "Student";
  const subtitle = userName ? `@${userName}` : user.email;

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
        <p>{subtitle}</p>
      </div>

      <button type="button" className="user-logout" onClick={signOut}>
        Log out
      </button>

    </div>
  );
}

export default UserProfile;
