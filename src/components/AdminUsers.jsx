import { useEffect, useRef, useState } from "react";
import { useCourse } from "../context/CourseContext";
import { loadCourseWeeks, loadWeekExercises } from "../data/weeks";
import { fetchAllUsers, fetchUserProgress } from "../services/adminService";
import { POINTS_PER_TEST } from "../services/scoreService";

function percent(done, total) {
  if (total === 0) {
    return 0;
  }
  return Math.round((done / total) * 100);
}

function normalizeQuery(text) {
  return text.trim().replace(/^@/, "").toLowerCase();
}

function AdminUsers() {
  const { courses } = useCourse();

  // usersResult = { users, error } | null (null = still loading)
  const [usersResult, setUsersResult] = useState(null);
  const [query, setQuery] = useState("");
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [selectedCourseId, setSelectedCourseId] = useState("");

  // progressResult = { userId, courseId, rows, weekExercises, error } | null
  const [progressResult, setProgressResult] = useState(null);

  const progressRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    fetchAllUsers()
      .then((users) => {
        if (!cancelled) {
          setUsersResult({ users, error: null });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setUsersResult({ users: [], error: error.message });
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const activeCourseId = selectedCourseId || courses[0]?.id || "";

  useEffect(() => {
    if (!selectedUserId || !activeCourseId) {
      return;
    }

    let cancelled = false;

    Promise.all([
      fetchUserProgress(selectedUserId, activeCourseId),
      loadCourseWeeks(activeCourseId).catch(() => []),
    ])
      .then(([rows, weeks]) =>
        Promise.all(
          weeks.map((week) =>
            loadWeekExercises(activeCourseId, week.id)
              .then((data) => ({ week, exercises: data.exercises ?? [] }))
              .catch(() => ({ week, exercises: [] }))
          )
        ).then((weekExercises) => ({ rows, weekExercises }))
      )
      .then(({ rows, weekExercises }) => {
        if (!cancelled) {
          setProgressResult({
            userId: selectedUserId,
            courseId: activeCourseId,
            rows,
            weekExercises,
            error: null,
          });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setProgressResult({
            userId: selectedUserId,
            courseId: activeCourseId,
            rows: [],
            weekExercises: [],
            error: error.message,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedUserId, activeCourseId]);

  const users = usersResult?.users ?? [];
  const searchTerm = normalizeQuery(query);
  const filteredUsers = users.filter((user) =>
    (user.email ?? "").toLowerCase().includes(searchTerm)
  );

  const selectedUser =
    users.find((user) => user.user_id === selectedUserId) ?? null;

  const progressReady =
    progressResult !== null &&
    progressResult.userId === selectedUserId &&
    progressResult.courseId === activeCourseId;

  function handleSelectUser(user) {
    setSelectedUserId(user.user_id);
    requestAnimationFrame(() => {
      progressRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    });
  }

  // ---- Derived progress for the selected user + course
  const progressError = progressReady ? progressResult.error : null;

  let weekRows = [];

  if (progressReady && !progressResult.error) {
    const rowByKey = {};
    for (const row of progressResult.rows) {
      rowByKey[`${row.week_id}/${row.exercise_id}`] = row;
    }

    weekRows = progressResult.weekExercises.map(({ week, exercises }) => {
      const items = exercises.map((exercise) => {
        const row = rowByKey[`${week.id}/${exercise.id}`];
        const best = row?.best_passed ?? 0;

        return {
          id: exercise.id,
          title: exercise.title,
          testsTotal: exercise.tests?.length ?? 0,
          best,
          isDone: Boolean(row?.completed),
          points: best * POINTS_PER_TEST,
        };
      });

      return {
        id: week.id,
        title: week.title,
        completed: items.filter((item) => item.isDone).length,
        total: items.length,
        points: items.reduce((sum, item) => sum + item.points, 0),
        items,
      };
    });
  }

  const totalExercises = weekRows.reduce((sum, week) => sum + week.total, 0);
  const totalCompleted = weekRows.reduce((sum, week) => sum + week.completed, 0);
  const totalPoints = weekRows.reduce((sum, week) => sum + week.points, 0);

  return (
    <div className="admin-users-layout">

      <div className="admin-card">
        <h2 className="admin-card-title">Users</h2>
        <p className="admin-desc">
          Everyone who has completed signup with their IITM email. Click an
          email to see that user's progress.
        </p>

        <input
          className="admin-input admin-users-search"
          type="search"
          placeholder="Search by email…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />

        {usersResult === null && <p className="admin-desc">Loading users…</p>}

        {usersResult?.error && (
          <p className="admin-message error">{usersResult.error}</p>
        )}

        {usersResult !== null && !usersResult.error && users.length === 0 && (
          <p className="admin-desc">No users yet.</p>
        )}

        {usersResult !== null &&
          !usersResult.error &&
          users.length > 0 &&
          filteredUsers.length === 0 && (
            <p className="admin-desc">
              No email matches "{query.trim()}".
            </p>
          )}

        {filteredUsers.length > 0 && (
          <ul className="admin-users-list">
            {filteredUsers.map((user) => (
              <li
                key={user.user_id}
                className={
                  user.user_id === selectedUserId
                    ? "admin-user-row active"
                    : "admin-user-row"
                }
              >
                <button
                  type="button"
                  className="admin-user-button"
                  onClick={() => handleSelectUser(user)}
                >
                  {user.avatar_url ? (
                    <img
                      className="admin-user-avatar"
                      src={user.avatar_url}
                      alt=""
                    />
                  ) : (
                    <span
                      className="admin-user-avatar admin-user-avatar-empty"
                      aria-hidden="true"
                    >
                      @
                    </span>
                  )}
                  <span>
                    <span className="admin-user-email">
                      {user.email ?? "unknown"}
                    </span>
                    {user.full_name && (
                      <span className="admin-user-name">{user.full_name}</span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="admin-card" ref={progressRef}>
        <h2 className="admin-card-title">User progress</h2>

        {!selectedUser && (
          <p className="admin-desc">
            Select a user from the list to see their progress in a course.
          </p>
        )}

        {selectedUser && (
          <>
            <p className="admin-desc">
              Progress of <strong>{selectedUser.email ?? "unknown"}</strong>
              {selectedUser.full_name ? ` (${selectedUser.full_name})` : ""} in
              the selected course:
            </p>

            <div className="admin-row">
              <select
                className="admin-select"
                value={activeCourseId}
                onChange={(event) => setSelectedCourseId(event.target.value)}
              >
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.title}
                    {course.is_active ? "" : " (inactive)"}
                  </option>
                ))}
              </select>
            </div>

            {!progressReady && <p className="admin-desc">Loading progress…</p>}

            {progressReady && progressError && (
              <p className="admin-message error">{progressError}</p>
            )}

            {progressReady && !progressError && (
              <>
                <div className="progress-summary admin-user-summary">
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
                    ⭐ {totalPoints} points earned
                  </p>
                </div>

                {weekRows.length === 0 && (
                  <p className="admin-desc">
                    No weeks published for this course yet.
                  </p>
                )}

                {weekRows.map((week) => (
                  <div key={week.id} className="admin-user-week">
                    <div className="progress-week-top">
                      <span className="progress-week-link">
                        Week {week.id} - {week.title}
                      </span>
                      <span className="progress-week-count">
                        {week.total === 0
                          ? "No exercises yet"
                          : `${week.completed} / ${week.total} completed · ${week.points} pts`}
                      </span>
                    </div>
                    <div className="progress-bar">
                      <div
                        className="progress-bar-fill"
                        style={{
                          width: `${percent(week.completed, week.total)}%`,
                        }}
                      />
                    </div>

                    {week.items.length > 0 && (
                      <ul className="admin-user-exercises">
                        {week.items.map((item) => (
                          <li key={item.id} className="admin-user-exercise">
                            <span className="admin-user-exercise-title">
                              {item.title}
                            </span>
                            <span className="admin-row">
                              {item.isDone ? (
                                <span className="admin-badge active">
                                  ✓ Completed
                                </span>
                              ) : item.best > 0 ? (
                                <span className="admin-badge partial">
                                  {item.best} / {item.testsTotal} tests
                                </span>
                              ) : (
                                <span className="admin-badge muted">
                                  Not started
                                </span>
                              )}
                              <span className="admin-user-exercise-points">
                                {item.points} pts
                              </span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </>
            )}
          </>
        )}
      </div>

    </div>
  );
}

export default AdminUsers;
