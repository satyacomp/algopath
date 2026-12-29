import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import ExerciseCard from "../components/ExerciseCard";
import { getWeek, loadCourseWeeks, loadWeekExercises } from "../data/weeks";
import "../styles/layout.css";

function WeekExercises() {
  const { courseId, weekId } = useParams();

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

  const weeks =
    courseWeeks !== null && courseWeeks.courseId === courseId
      ? courseWeeks.weeks
      : null;
  const week = weeks ? getWeek(weeks, weekId) : undefined;

  // The last loaded result, tagged with the params it belongs to.
  // result = { courseId, weekId, exercises, error }
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!week) {
      return;
    }

    let cancelled = false;

    loadWeekExercises(courseId, weekId)
      .then((data) => {
        if (!cancelled) {
          setResult({
            courseId,
            weekId,
            exercises: data.exercises ?? [],
            error: null,
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setResult({
            courseId,
            weekId,
            exercises: [],
            error: err.message,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [courseId, weekId, week]);

  if (weeks === null) {
    return (
      <section className="page">
        <p className="page-message">Loading week…</p>
      </section>
    );
  }

  if (!week) {
    return (
      <section className="page">
        <p className="page-error" role="alert">
          Week {weekId} does not exist in this course.
        </p>
        <Link to={`/course/${courseId}`} className="page-back-link">
          ← Back to the course
        </Link>
      </section>
    );
  }

  // Still loading if we have no result for the current params yet
  const loading =
    result === null ||
    result.courseId !== courseId ||
    result.weekId !== weekId;
  const error = loading ? null : result.error;
  const exercises = loading ? [] : result.exercises;

  return (
    <section className="page">

      <Link to={`/course/${courseId}`} className="page-back-link">
        ← Back to the course
      </Link>

      <div className="page-header">
        <p className="page-eyebrow">Week {week.id}</p>
        <h1 className="page-title">{week.title}</h1>
        <p className="page-subtitle">{week.description}</p>
      </div>

      {loading && <p className="page-message">Loading exercises…</p>}

      {!loading && error && (
        <p className="page-error" role="alert">{error}</p>
      )}

      {!loading && !error && exercises.length === 0 && (
        <p className="page-message">
          No exercises yet for this week — they are coming soon.
        </p>
      )}

      {!loading && !error && exercises.length > 0 && (
        <div className="exercise-grid">
          {exercises.map((exercise) => (
            <ExerciseCard
              key={exercise.id}
              courseId={courseId}
              weekId={week.id}
              exercise={exercise}
            />
          ))}
        </div>
      )}

    </section>
  );
}

export default WeekExercises;
