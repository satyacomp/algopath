import UserProfile from "./UserProfile";
import "../styles/header.css";

function Header() {
  return (
    <header className="header">

      {/* Left section: Welcome message */}
      <div className="header-welcome">
        <h2>Welcome back!</h2>
        <p>Continue your DSA learning journey.</p>
      </div>

      {/* Right section: signed-in user + logout */}
      <UserProfile />

    </header>
  );
}

export default Header;
