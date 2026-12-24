import { NavLink } from "react-router-dom";
import { useCourse } from "../context/CourseContext";
import "../styles/sidebar.css";

function Sidebar() {
  const { weeks, isAdmin } = useCourse();

  return (
    <aside className="sidebar">

      {/* Brand section */}
      <div className="sidebar-brand">
        <h2>AlgoPath</h2>
        <p>Learn. Code. Master.</p>
      </div>

      {/* Main navigation */}
      <nav className="sidebar-navigation">

        <p className="sidebar-heading">MENU</p>

        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            isActive ? "sidebar-link active" : "sidebar-link"
          }
        >
          <span>⌂</span>
          Home
        </NavLink>

        <p className="sidebar-heading">COURSE CONTENT</p>

        {weeks.map((week) => (
          <NavLink
            key={week.id}
            to={`/week/${week.id}`}
            className={({ isActive }) =>
              isActive ? "sidebar-link active" : "sidebar-link"
            }
          >
            <span className="week-number">{week.id}</span>
            Week {week.id} - {week.title}
          </NavLink>
        ))}

      </nav>

      {/* Footer navigation */}
      <div className="sidebar-footer">
        {isAdmin && (
          <NavLink
            to="/admin"
            className={({ isActive }) =>
              isActive ? "sidebar-link active" : "sidebar-link"
            }
          >
            <span>⚙</span>
            Admin
          </NavLink>
        )}

        <NavLink
          to="/progress"
          className={({ isActive }) =>
            isActive ? "sidebar-link active" : "sidebar-link"
          }
        >
          <span>◷</span>
          My Progress
        </NavLink>
      </div>

    </aside>
  );
}

export default Sidebar;
