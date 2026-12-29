import { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { fetchCourses, fetchIsAdmin } from "../services/courseService";

const CourseContext = createContext(null);

export function CourseProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  // The last loaded course list + admin flag, tagged with the userId.
  // result = { userId, courses, isAdmin, error }
  const [result, setResult] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (!userId) {
      return;
    }

    let cancelled = false;

    Promise.all([fetchCourses(), fetchIsAdmin()])
      .then(([courses, admin]) => {
        if (cancelled) {
          return;
        }

        setResult({ userId, courses, isAdmin: admin, error: null });
      })
      .catch((err) => {
        if (!cancelled) {
          setResult({ userId, courses: [], isAdmin: false, error: err.message });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [userId, reloadToken]);

  const ready = Boolean(userId) && result !== null && result.userId === userId;
  const courses = ready ? result.courses : [];
  const isAdmin = ready ? result.isAdmin : false;
  const loading = Boolean(userId) && !ready;
  const error = ready ? result.error : null;

  // Call after creating/activating courses so the list is fetched again
  function reload() {
    setReloadToken((token) => token + 1);
  }

  const value = { courses, isAdmin, loading, error, reload };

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
