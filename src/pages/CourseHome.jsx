import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useCourse } from "../context/CourseContext";
import { loadCourseWeeks } from "../data/weeks";
import "../styles/layout.css";

function CourseHome() {
  const { courseId } = useParams();
  const { courses, loading: coursesLoading } = useCourse();

  const course = courses.find((item) => item.id === courseId) ?? null;

  // The course's weeks: { courseId, weeks } | null
  const [courseWeeks, setCourseWeeks] = useState(null);

  useEffect(() => {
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

  if (coursesLoading) {
    return (
      <section className="page">
        <p className="page-message">Loading course…</p>
      </section>
    );
  }

  if (!course) {
    return (
      <section className="page">
        <p className="page-error" role="alert">
          Course not found (it may be inactive).
        </p>
        <Link to="/" className="page-back-link">
          ← Back to courses
        </Link>
      </section>
    );
  }

  const weeks =
    courseWeeks !== null && courseWeeks.courseId === courseId
      ? courseWeeks.weeks
      : null;

  return (
    <section className="page">

      <Link to="/" className="page-back-link">
        ← All courses
      </Link>

      <div className="page-header">
        <p className="page-eyebrow">Course</p>
        <h1 className="page-title">{course.title}</h1>
        {course.description && (
          <p className="page-subtitle">{course.description}</p>
        )}
        {course.instructor_email && (
          <p className="page-subtitle">
            Instructor: {course.instructor_email}
          </p>
        )}
      </div>

      {weeks === null && <p className="page-message">Loading weeks…</p>}

      {weeks !== null && weeks.length === 0 && (
        <p className="page-message">
          No weeks published in this course yet.
        </p>
      )}

      {weeks !== null && weeks.length > 0 && (
        <ul className="course-weeks">
          {weeks.map((week) => (
            <li key={week.id} className="course-week">
              <Link
                to={`/course/${course.id}/week/${week.id}`}
                className="course-week-link"
              >
                Week {week.id} - {week.title}
              </Link>
              {week.description && (
                <p className="course-week-desc">{week.description}</p>
              )}
            </li>
          ))}
        </ul>
      )}

    </section>
  );
}

export default CourseHome;
