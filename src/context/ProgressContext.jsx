import { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import {
  fetchProgress,
  deleteCourseProgress,
  progressKey,
  saveCompletion,
} from "../services/progressService";
import {
  fetchScores,
  recordScore as saveScoreRequest,
  deleteCourseScores,
} from "../services/scoreService";

const ProgressContext = createContext(null);

const EMPTY = {};

function scoresFromRows(rows) {
  const scores = {};
  for (const row of rows) {
    scores[progressKey(row.course_id, row.week_id, row.exercise_id)] =
      row.best_passed;
  }
  return scores;
}

export function ProgressProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  // The last loaded progress, tagged with the userId it belongs to.
  // result = { userId, completed, scores, error }
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!userId) {
      return;
    }

    let cancelled = false;

    Promise.all([
      fetchProgress(),
      // Points are best-effort: if the scores table is missing the
      // progress list still loads (just without points).
      fetchScores().catch(() => []),
    ])
      .then(([rows, scoreRows]) => {
        if (cancelled) {
          return;
        }

        const completed = {};
        for (const row of rows) {
          completed[
            progressKey(row.course_id, row.week_id, row.exercise_id)
          ] = true;
        }

        setResult({
          userId,
          completed,
          scores: scoresFromRows(scoreRows),
          error: null,
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setResult({ userId, completed: {}, scores: {}, error: err.message });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const ready = Boolean(userId) && result !== null && result.userId === userId;
  const completed = ready ? result.completed : EMPTY;
  const scores = ready ? result.scores : EMPTY;
  const loading = Boolean(userId) && !ready;
  const error = ready ? result.error : null;

  // Re-read both tables and replace the state (used after failed actions)
  function reloadFromServer(userIdAtCall) {
    Promise.all([fetchProgress(), fetchScores().catch(() => [])])
      .then(([rows, scoreRows]) => {
        const completed = {};
        for (const row of rows) {
          completed[
            progressKey(row.course_id, row.week_id, row.exercise_id)
          ] = true;
        }

        setResult((previous) =>
          previous && previous.userId === userIdAtCall
            ? { ...previous, completed, scores: scoresFromRows(scoreRows) }
            : previous
        );
      })
      .catch(() => {});
  }

  async function markCompleted(courseId, weekId, exerciseId) {
    if (!userId) {
      return;
    }

    const key = progressKey(courseId, weekId, exerciseId);

    // Optimistic update: show it as completed right away
    setResult((previous) => {
      if (!previous || previous.userId !== userId || previous.completed[key]) {
        return previous;
      }
      return {
        ...previous,
        completed: { ...previous.completed, [key]: true },
      };
    });

    try {
      await saveCompletion(courseId, weekId, exerciseId);
    } catch (err) {
      // Roll back the optimistic update if saving failed
      setResult((previous) => {
        if (!previous || previous.userId !== userId) {
          return previous;
        }
        const nextCompleted = { ...previous.completed };
        delete nextCompleted[key];
        return { ...previous, completed: nextCompleted };
      });
      throw err;
    }
  }

  // Keeps the best passed-test count per exercise (points are derived from it)
  async function recordScore(courseId, weekId, exerciseId, passed) {
    if (!userId || passed <= 0) {
      return;
    }

    const key = progressKey(courseId, weekId, exerciseId);

    setResult((previous) => {
      if (!previous || previous.userId !== userId) {
        return previous;
      }
      const current = previous.scores[key] ?? 0;
      if (passed <= current) {
        return previous;
      }
      return { ...previous, scores: { ...previous.scores, [key]: passed } };
    });

    try {
      await saveScoreRequest(courseId, weekId, exerciseId, passed);
    } catch {
      reloadFromServer(userId);
    }
  }

  // Clears all completed marks + scores of one course for this user
  async function resetCourseProgress(courseId) {
    if (!userId) {
      return;
    }

    const prefix = `${courseId}/`;

    setResult((previous) => {
      if (!previous || previous.userId !== userId) {
        return previous;
      }

      const nextCompleted = {};
      for (const [key, value] of Object.entries(previous.completed)) {
        if (!key.startsWith(prefix)) {
          nextCompleted[key] = value;
        }
      }

      const nextScores = {};
      for (const [key, value] of Object.entries(previous.scores)) {
        if (!key.startsWith(prefix)) {
          nextScores[key] = value;
        }
      }

      return { ...previous, completed: nextCompleted, scores: nextScores };
    });

    try {
      await Promise.all([
        deleteCourseProgress(courseId),
        deleteCourseScores(courseId),
      ]);
    } catch (err) {
      reloadFromServer(userId);
      throw err;
    }
  }

  const value = {
    completed,
    scores,
    loading,
    error,
    markCompleted,
    recordScore,
    resetCourseProgress,
  };

  return (
    <ProgressContext.Provider value={value}>
      {children}
    </ProgressContext.Provider>
  );
}

export function useProgress() {
  const context = useContext(ProgressContext);

  if (!context) {
    throw new Error("useProgress must be used inside <ProgressProvider>");
  }

  return context;
}
