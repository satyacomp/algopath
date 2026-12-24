import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import ExerciseCard from "../components/ExerciseCard";
import { useCourse } from "../context/CourseContext";
import { getWeek, loadWeekExercises } from "../data/weeks";
import "../styles/layout.css";

function WeekExercises() {
  const { weekId } = useParams();
  const { weeks, loading: weeksLoading } = useCourse();
  const week = getWeek(weeks, weekId);

  // The last loaded result, tagged with the weekId it belongs to.
  // result = { weekId, exercises, error }
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!week) {
      return;
    }

    let cancelled = false;

    loadWeekExercises(weekId)
      .then((data) => {
        if (!cancelled) {
          setResult({ weekId, exercises: data.exercises ?? [], error: null });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setResult({ weekId, exercises: [], error: err.message });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [weekId, week]);

  if (weeksLoading) {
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
          Week {weekId} does not exist.
        </p>
        <Link to="/" className="page-back-link">
          ← Back to home
        </Link>
      </section>
    );
  }

  // Still loading if we have no result for the current weekId yet
  const loading = result === null || result.weekId !== weekId;
  const error = loading ? null : result.error;
  const exercises = loading ? [] : result.exercises;

  return (
    <section className="page">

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
