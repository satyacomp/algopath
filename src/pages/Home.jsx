import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCourse } from "../context/CourseContext";
import "../styles/layout.css";

function Home() {
  const { user } = useAuth();
  const { courses, isAdmin, loading, error } = useCourse();

  // Everyone sees active courses; instructors/admins also see their own
  // inactive courses (marked with an "Inactive" badge).
  const visibleCourses = courses.filter(
    (course) =>
      course.is_active || course.instructor_id === user?.id || isAdmin
  );

  return (
    <section className="page">

      <div className="page-header">
        <h1 className="page-title">Welcome to AlgoPath</h1>
        <p className="page-subtitle">
          Pick a course and start your DSA learning journey.
        </p>
      </div>

      {loading && <p className="page-message">Loading courses…</p>}

      {!loading && error && (
        <p className="page-error" role="alert">{error}</p>
      )}

      {!loading && !error && visibleCourses.length === 0 && (
        <p className="page-message">
          No active courses yet — check back soon.
        </p>
      )}

      {!loading && !error && visibleCourses.length > 0 && (
        <div className="course-grid">
          {visibleCourses.map((course) => (
            <Link
              key={course.id}
              to={`/course/${course.id}`}
              className="course-card"
            >
              <h3 className="course-card-title">{course.title}</h3>

              {!course.is_active && (
                <span className="admin-badge inactive">Inactive</span>
              )}

              {course.description && (
                <p className="course-card-desc">{course.description}</p>
              )}

              {course.instructor_email && (
                <p className="course-card-instructor">
                  Instructor: {course.instructor_email}
                </p>
              )}

              <p className="course-card-cta">Open course →</p>
            </Link>
          ))}
        </div>
      )}

    </section>
  );
}

export default Home;
