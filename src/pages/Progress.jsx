import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useCourse } from "../context/CourseContext";
import { useProgress } from "../context/ProgressContext";
import { loadCourseWeeks, loadWeekExercises } from "../data/weeks";
import { POINTS_PER_TEST } from "../services/scoreService";
import "../styles/layout.css";

function percent(done, total) {
  if (total === 0) {
    return 0;
  }
  return Math.round((done / total) * 100);
}

function Progress() {
  const {
    completed,
    scores,
    loading: progressLoading,
    error: progressError,
    resetCourseProgress,
  } = useProgress();
  const { courses, loading: coursesLoading } = useCourse();

  const [selectedCourseId, setSelectedCourseId] = useState("");
  const activeCourseId = selectedCourseId || courses[0]?.id || "";

  // result = { courseId, rows: [{ id, title, total }] } | null
  const [result, setResult] = useState(null);

  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState(null);

  useEffect(() => {
    if (!activeCourseId) {
      return;
    }

    let cancelled = false;

    loadCourseWeeks(activeCourseId)
      .then(async (weeks) => {
        const rows = await Promise.all(
          weeks.map(async (week) => {
            try {
              const data = await loadWeekExercises(activeCourseId, week.id);
              return {
                id: week.id,
                title: week.title,
                total: (data.exercises ?? []).length,
              };
            } catch {
              return { id: week.id, title: week.title, total: 0 };
            }
          })
        );

        if (!cancelled) {
          setResult({ courseId: activeCourseId, rows });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResult({ courseId: activeCourseId, rows: [] });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeCourseId]);

  async function handleResetProgress() {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }

    setConfirmReset(false);
    setResetting(true);
    setResetError(null);

    try {
      await resetCourseProgress(activeCourseId);
    } catch (err) {
      setResetError(err.message);
    } finally {
      setResetting(false);
    }
  }

  const rows =
    result !== null && result.courseId === activeCourseId ? result.rows : null;

  const countCompleted = (weekId) => {
    const prefix = `${activeCourseId}/${weekId}/`;
    return Object.keys(completed).filter((key) => key.startsWith(prefix))
      .length;
  };

  const pointsFor = (prefix) => {
    let bestSum = 0;
    for (const [key, best] of Object.entries(scores)) {
      if (key.startsWith(prefix)) {
        bestSum += best;
      }
    }
    return bestSum * POINTS_PER_TEST;
  };

  const weekRows = (rows ?? []).map((week) => ({
    ...week,
    completed: countCompleted(week.id),
    points: pointsFor(`${activeCourseId}/${week.id}/`),
  }));

  const totalExercises = weekRows.reduce((sum, row) => sum + row.total, 0);
  const totalCompleted = weekRows.reduce((sum, row) => sum + row.completed, 0);
  const coursePoints = pointsFor(`${activeCourseId}/`);

  if (coursesLoading || progressLoading) {
    return (
      <section className="page">
        <p className="page-message">Loading progress…</p>
      </section>
    );
  }

  if (progressError) {
    return (
      <section className="page">
        <p className="page-error" role="alert">{progressError}</p>
      </section>
    );
  }

  if (courses.length === 0) {
    return (
      <section className="page">
        <p className="page-message">No courses available yet.</p>
      </section>
    );
  }

  return (
    <section className="page">

      <div className="page-header">
        <p className="page-eyebrow">Overview</p>
        <h1 className="page-title">My Progress</h1>
        <p className="page-subtitle">
          Track how many exercises you have completed in each week.
        </p>
      </div>

      <div className="admin-row">
        <select
          className="admin-select"
          value={activeCourseId}
          onChange={(event) => {
            setSelectedCourseId(event.target.value);
            setConfirmReset(false);
          }}
        >
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.title}
              {course.is_active ? "" : " (inactive)"}
            </option>
          ))}
        </select>

        <button
          type="button"
          className="exercise-action"
          onClick={handleResetProgress}
          disabled={resetting || !activeCourseId}
        >
          {resetting ? "Resetting…" : confirmReset ? "Confirm reset?" : "Reset progress"}
        </button>
      </div>

      {resetError && (
        <p className="page-error" role="alert">{resetError}</p>
      )}

      {rows === null && <p className="page-message">Loading progress…</p>}

      {rows !== null && (
        <>
          <div className="progress-summary">
            <div>
              <p className="progress-summary-count">
                {totalCompleted} / {totalExercises}
              </p>
              <p className="progress-summary-label">exercises completed</p>
            </div>
            <div className="progress-bar progress-bar-large">
              <div
                className="progress-bar-fill"
                style={{
                  width: `${percent(totalCompleted, totalExercises)}%`,
                }}
              />
            </div>
            <p className="progress-summary-label">
              ⭐ {coursePoints} points earned
            </p>
          </div>

          <ul className="progress-weeks">
            {weekRows.map((row) => (
              <li key={row.id} className="progress-week">
                <div className="progress-week-top">
                  <Link
                    to={`/course/${activeCourseId}/week/${row.id}`}
                    className="progress-week-link"
                  >
                    Week {row.id} - {row.title}
                  </Link>
                  <span className="progress-week-count">
                    {row.total === 0
                      ? "No exercises yet"
                      : `${row.completed} / ${row.total} completed · ${row.points} pts`}
                  </span>
                </div>
                <div className="progress-bar">
                  <div
                    className="progress-bar-fill"
                    style={{ width: `${percent(row.completed, row.total)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

    </section>
  );
}

export default Progress;
