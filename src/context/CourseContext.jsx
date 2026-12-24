import { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { fetchIsAdmin, fetchWeeksFile } from "../services/courseService";
import { defaultWeeks } from "../data/weeks";

const CourseContext = createContext(null);

// Accept either [ ...weeks ] or { "weeks": [ ... ] } from the uploaded file
function normalizeWeeks(content) {
  if (Array.isArray(content)) {
    return content;
  }
  if (content && Array.isArray(content.weeks)) {
    return content.weeks;
  }
  return null;
}

export function CourseProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  // The last loaded course data, tagged with the userId it belongs to.
  // result = { userId, weeks, isAdmin, error }
  const [result, setResult] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (!userId) {
      return;
    }

    let cancelled = false;

    Promise.all([fetchWeeksFile(), fetchIsAdmin()])
      .then(([weeksFile, admin]) => {
        if (cancelled) {
          return;
        }

        setResult({
          userId,
          weeks: normalizeWeeks(weeksFile) ?? defaultWeeks,
          isAdmin: admin,
          error: null,
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setResult({
            userId,
            weeks: defaultWeeks,
            isAdmin: false,
            error: err.message,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [userId, reloadToken]);

  const ready = Boolean(userId) && result !== null && result.userId === userId;
  const weeks = ready ? result.weeks : [];
  const isAdmin = ready ? result.isAdmin : false;
  const loading = Boolean(userId) && !ready;
  const error = ready ? result.error : null;

  // Call after publishing a file so the new weeks.json is fetched
  function reload() {
    setReloadToken((token) => token + 1);
  }

  const value = { weeks, loading, error, isAdmin, reload };

  return (
    <CourseContext.Provider value={value}>{children}</CourseContext.Provider>
  );
}

export function useCourse() {
  const context = useContext(CourseContext);

  if (!context) {
    throw new Error("useCourse must be used inside <CourseProvider>");
  }

  return context;
}
