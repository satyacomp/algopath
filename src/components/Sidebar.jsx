import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import logo from "../assets/iitm-logo.svg";
import { useAuth } from "../context/AuthContext";
import { useCourse } from "../context/CourseContext";
import { loadCourseWeeks } from "../data/weeks";
import "../styles/sidebar.css";

// Matches /course/<uuid>/... so the sidebar knows which course we're in
const COURSE_PATH_RE = /^\/course\/([0-9a-fA-F-]{36})/;

function linkClass({ isActive }) {
  return isActive ? "sidebar-link active" : "sidebar-link";
}

function Sidebar() {
  const { user } = useAuth();
  const { courses, isAdmin } = useCourse();
  const location = useLocation();

  const courseMatch = COURSE_PATH_RE.exec(location.pathname);
  const courseId = courseMatch ? courseMatch[1] : null;
  const course = courses.find((item) => item.id === courseId) ?? null;

  // The current course's weeks, loaded from its weeks.json.
  // state = { courseId, weeks } | null
  const [courseWeeks, setCourseWeeks] = useState(null);

  useEffect(() => {
    if (!courseId) {
      return;
    }

    let cancelled = false;

    loadCourseWeeks(courseId)
      .then((weeks) => {
        if (!cancelled) {
          setCourseWeeks({ courseId, weeks });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCourseWeeks({ courseId, weeks: [] });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [courseId]);

  const weeks =
    courseWeeks !== null && courseWeeks.courseId === courseId
      ? courseWeeks.weeks
      : [];

  const isInstructor = courses.some(
    (item) => item.instructor_id === user?.id
  );
  const canManage = isAdmin || isInstructor;

  return (
    <aside className="sidebar">

      {/* Brand section */}
      <div className="sidebar-brand">
        <div className="sidebar-brand-top">
          <img src={logo} alt="IITM logo" className="sidebar-logo" />
          <h2>AlgoPath</h2>
        </div>
        <p>Learn. Code. Master.</p>
      </div>

      {/* Main navigation */}
      <nav className="sidebar-navigation">

        <p className="sidebar-heading">MENU</p>

        <NavLink to="/" end className={linkClass}>
          <span>⌂</span>
          Courses
        </NavLink>

        {course && (
          <>
            <p className="sidebar-heading">COURSE CONTENT</p>
            <p className="sidebar-course-title">{course.title}</p>

            {weeks.map((week) => (
              <NavLink
                key={week.id}
                to={`/course/${course.id}/week/${week.id}`}
                className={linkClass}
              >
                <span className="week-number">{week.id}</span>
                Week {week.id} - {week.title}
              </NavLink>
            ))}
          </>
        )}

      </nav>

      {/* Footer navigation */}
      <div className="sidebar-footer">
        {canManage && (
          <NavLink to="/admin" className={linkClass}>
            <span>⚙</span>
            Admin
          </NavLink>
        )}

        <NavLink to="/progress" className={linkClass}>
          <span>◷</span>
          My Progress
        </NavLink>
      </div>

    </aside>
  );
}

export default Sidebar;
