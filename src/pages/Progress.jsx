import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useCourse } from "../context/CourseContext";
import { useProgress } from "../context/ProgressContext";
import { loadWeekExercises } from "../data/weeks";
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
    loading: progressLoading,
    error: progressError,
  } = useProgress();
  const { weeks, loading: weeksLoading } = useCourse();

  // stats: [{ id, title, total }] — total = exercises in that week's JSON
  const [stats, setStats] = useState(null);

  useEffect(() => {
    if (weeks.length === 0) {
      return;
    }

    let cancelled = false;

    Promise.all(
      weeks.map(async (week) => {
        try {
          const data = await loadWeekExercises(week.id);
          return {
            id: week.id,
            title: week.title,
            total: (data.exercises ?? []).length,
          };
        } catch {
          return { id: week.id, title: week.title, total: 0 };
        }
      })
    ).then((loaded) => {
      if (!cancelled) {
        setStats(loaded);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [weeks]);

  if (
    progressLoading ||
    weeksLoading ||
    (weeks.length > 0 && stats === null)
  ) {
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

  const countCompleted = (weekId) => {
    const prefix = `${weekId}/`;
    return Object.keys(completed).filter((key) => key.startsWith(prefix))
      .length;
  };

  const rows = (stats ?? []).map((week) => ({
    ...week,
    completed: countCompleted(week.id),
  }));

  const totalExercises = rows.reduce((sum, row) => sum + row.total, 0);
  const totalCompleted = rows.reduce((sum, row) => sum + row.completed, 0);

  return (
    <section className="page">

      <div className="page-header">
        <p className="page-eyebrow">Overview</p>
        <h1 className="page-title">My Progress</h1>
        <p className="page-subtitle">
          Track how many exercises you have completed in each week.
        </p>
      </div>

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
            style={{ width: `${percent(totalCompleted, totalExercises)}%` }}
          />
        </div>
      </div>

      <ul className="progress-weeks">
        {rows.map((row) => (
          <li key={row.id} className="progress-week">
            <div className="progress-week-top">
              <Link to={`/week/${row.id}`} className="progress-week-link">
                Week {row.id} - {row.title}
              </Link>
              <span className="progress-week-count">
                {row.total === 0
                  ? "No exercises yet"
                  : `${row.completed} / ${row.total} completed`}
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

    </section>
  );
}

export default Progress;
