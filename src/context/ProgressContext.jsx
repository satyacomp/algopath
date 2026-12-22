import { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import {
  fetchProgress,
  progressKey,
  saveCompletion,
} from "../services/progressService";

const ProgressContext = createContext(null);

const EMPTY = {};

export function ProgressProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  // The last loaded progress, tagged with the userId it belongs to.
  // result = { userId, completed, error }
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!userId) {
      return;
    }

    let cancelled = false;

    fetchProgress()
      .then((rows) => {
        if (cancelled) {
          return;
        }

        const completed = {};
        for (const row of rows) {
          completed[progressKey(row.week_id, row.exercise_id)] = true;
        }

        setResult({ userId, completed, error: null });
      })
      .catch((err) => {
        if (!cancelled) {
          setResult({ userId, completed: {}, error: err.message });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const ready = Boolean(userId) && result !== null && result.userId === userId;
  const completed = ready ? result.completed : EMPTY;
  const loading = Boolean(userId) && !ready;
  const error = ready ? result.error : null;

  async function markCompleted(weekId, exerciseId) {
    if (!userId) {
      return;
    }

    const key = progressKey(weekId, exerciseId);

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
      await saveCompletion(weekId, exerciseId);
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

  const value = { completed, loading, error, markCompleted };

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
