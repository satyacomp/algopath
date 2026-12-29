import { useEffect, useRef, useState } from "react";
import AdminUsers from "../components/AdminUsers";
import { useAuth } from "../context/AuthContext";
import { useCourse } from "../context/CourseContext";
import { loadCourseWeeks } from "../data/weeks";
import {
  createCourse,
  fetchCourseFiles,
  saveCourseFile,
  setCourseActive,
  setCourseInstructor,
} from "../services/courseService";
import "../styles/layout.css";

function readJsonFile(file) {
  return file.text().then((text) => {
    try {
      return JSON.parse(text);
    } catch (error) {
      throw new Error(`Not valid JSON: ${error.message}`);
    }
  });
}

function validateWeeksData(data) {
  const list = Array.isArray(data) ? data : data?.weeks;

  if (!Array.isArray(list)) {
    return { error: 'Expected a JSON array of weeks (or { "weeks": [...] }).' };
  }
  if (list.length === 0) {
    return { error: "The file contains no weeks." };
  }

  const seen = new Set();

  for (const [index, week] of list.entries()) {
    if (!week || typeof week !== "object") {
      return { error: `Week #${index + 1} is not an object.` };
    }
    if (!Number.isInteger(week.id)) {
      return { error: `Week #${index + 1}: "id" must be an integer.` };
    }
    if (typeof week.title !== "string" || week.title.trim() === "") {
      return { error: `Week ${week.id}: "title" is required.` };
    }
    if (seen.has(week.id)) {
      return { error: `Duplicate week id ${week.id}.` };
    }
    seen.add(week.id);
  }

  return { list };
}

function validateWeekData(data, weekId) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { error: "The week file must be a JSON object." };
  }
  if (!Array.isArray(data.exercises)) {
    return { error: '"exercises" must be an array.' };
  }

  const seen = new Set();

  for (const [index, exercise] of data.exercises.entries()) {
    const label = `Exercise #${index + 1}${exercise?.id ? ` (${exercise.id})` : ""}`;

    if (!exercise || typeof exercise !== "object") {
      return { error: `${label} is not an object.` };
    }
    if (typeof exercise.id !== "string" || exercise.id.trim() === "") {
      return { error: `${label}: "id" is required (string).` };
    }
    if (seen.has(exercise.id)) {
      return { error: `Duplicate exercise id "${exercise.id}".` };
    }
    if (typeof exercise.title !== "string" || exercise.title.trim() === "") {
      return { error: `${label}: "title" is required.` };
    }
    if (
      typeof exercise.functionName !== "string" ||
      exercise.functionName.trim() === ""
    ) {
      return { error: `${label}: "functionName" is required.` };
    }
    if (!Array.isArray(exercise.tests) || exercise.tests.length === 0) {
      return { error: `${label}: "tests" must be a non-empty array.` };
    }
    if (
      exercise.maxHints != null &&
      (!Number.isInteger(exercise.maxHints) || exercise.maxHints < 0)
    ) {
      return { error: `${label}: "maxHints" must be a non-negative integer.` };
    }

    seen.add(exercise.id);
  }

  if (data.week != null && Number(data.week) !== weekId) {
    return {
      error: `File says "week": ${data.week}, but you selected Week ${weekId}.`,
    };
  }

  return {};
}

function Admin() {
  const { user } = useAuth();
  const { courses, isAdmin, loading: courseLoading, reload } = useCourse();

  // ---- Create-course form (admins only)
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newInstructor, setNewInstructor] = useState("");
  const [createMessage, setCreateMessage] = useState(null); // { ok, text }
  const [manageMessage, setManageMessage] = useState(null); // { ok, text }

  // Inline instructor editor: id of the course being edited + input value
  const [editingCourseId, setEditingCourseId] = useState(null);
  const [instructorInput, setInstructorInput] = useState("");
  // Course awaiting a second click on "Remove instructor"
  const [confirmRemoveId, setConfirmRemoveId] = useState(null);

  const [busy, setBusy] = useState(false);

  const filesRef = useRef(null);

  // Which Admin sub-menu is open: "courses" (default) or "users"
  const [activeTab, setActiveTab] = useState("courses");

  async function handleCreateCourse(event) {
    event.preventDefault();
    setCreateMessage(null);

    if (newTitle.trim() === "") {
      setCreateMessage({ ok: false, text: "Course title is required." });
      return;
    }

    setBusy(true);

    try {
      await createCourse(
        newTitle.trim(),
        newDescription.trim(),
        newInstructor.trim()
      );
      setNewTitle("");
      setNewDescription("");
      setNewInstructor("");
      setCreateMessage({ ok: true, text: "Course created." });
      reload();
    } catch (err) {
      setCreateMessage({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(course) {
    setConfirmRemoveId(null);
    setManageMessage(null);
    setBusy(true);

    try {
      await setCourseActive(course.id, !course.is_active);
      reload();
    } catch (err) {
      setManageMessage({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function applyInstructor(course, instructorEmail) {
    setManageMessage(null);
    setBusy(true);

    try {
      await setCourseInstructor(course.id, instructorEmail);
      reload();

      const cleaned = instructorEmail.trim().toLowerCase();
      setManageMessage({
        ok: true,
        text:
          cleaned === ""
            ? `Instructor removed from "${course.title}".`
            : `Instructor of "${course.title}" set to ${cleaned}.`,
      });
      return true;
    } catch (err) {
      setManageMessage({ ok: false, text: err.message });
      return false;
    } finally {
      setBusy(false);
    }
  }

  function startEditInstructor(course) {
    setConfirmRemoveId(null);
    setEditingCourseId(course.id);
    setInstructorInput(course.instructor_email ?? "");
  }

  function cancelEditInstructor() {
    setEditingCourseId(null);
    setInstructorInput("");
  }

  async function saveInstructor(course) {
    const ok = await applyInstructor(course, instructorInput);
    if (ok) {
      cancelEditInstructor();
    }
  }

  async function handleRemoveInstructor(course) {
    // Two-click confirmation instead of a browser confirm dialog
    if (confirmRemoveId !== course.id) {
      setConfirmRemoveId(course.id);
      return;
    }
    setConfirmRemoveId(null);
    await applyInstructor(course, "");
  }

  function handleManageFiles(course) {
    setConfirmRemoveId(null);
    setSelectedCourseId(course.id);
    requestAnimationFrame(() => {
      filesRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  // ---- Courses this user may manage
  const manageable = isAdmin
    ? courses
    : courses.filter((course) => course.instructor_id === user?.id);

  const [selectedCourseId, setSelectedCourseId] = useState("");
  const activeCourse =
    manageable.find((course) => course.id === selectedCourseId) ??
    manageable[0] ??
    null;
  const activeCourseId = activeCourse?.id ?? "";

  // ---- Files of the selected course
  // courseWeeks = { courseId, weeks } | null
  const [courseWeeks, setCourseWeeks] = useState(null);
  // uploads = { courseId, rows } | null
  const [uploads, setUploads] = useState(null);

  useEffect(() => {
    if (!activeCourseId) {
      return;
    }

    let cancelled = false;

    loadCourseWeeks(activeCourseId)
      .then((weeks) => {
        if (!cancelled) {
          setCourseWeeks({ courseId: activeCourseId, weeks });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCourseWeeks({ courseId: activeCourseId, weeks: [] });
        }
      });

    fetchCourseFiles(activeCourseId)
      .then((rows) => {
        if (!cancelled) {
          setUploads({ courseId: activeCourseId, rows });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setUploads({ courseId: activeCourseId, rows: [] });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeCourseId]);

  const weeks =
    courseWeeks !== null && courseWeeks.courseId === activeCourseId
      ? courseWeeks.weeks
      : null;
  const publishedRows =
    uploads !== null && uploads.courseId === activeCourseId
      ? uploads.rows
      : null;

  const [selectedWeekId, setSelectedWeekId] = useState("");
  const activeWeekId = selectedWeekId || String(weeks?.[0]?.id ?? "");

  const [weeksMessage, setWeeksMessage] = useState(null); // { ok, text }
  const [weekMessage, setWeekMessage] = useState(null); // { ok, text }

  function refreshCourseFiles() {
    if (!activeCourseId) {
      return;
    }

    loadCourseWeeks(activeCourseId)
      .then((loaded) =>
        setCourseWeeks({ courseId: activeCourseId, weeks: loaded })
      )
      .catch(() => {});

    fetchCourseFiles(activeCourseId)
      .then((rows) => setUploads({ courseId: activeCourseId, rows }))
      .catch(() => {});
  }

  async function handleWeeksUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !activeCourseId) {
      return;
    }

    setBusy(true);
    setWeeksMessage(null);

    try {
      const data = await readJsonFile(file);
      const { list, error } = validateWeeksData(data);

      if (error) {
        setWeeksMessage({ ok: false, text: error });
        return;
      }

      await saveCourseFile(activeCourseId, "weeks", list);
      setWeeksMessage({
        ok: true,
        text: `Published weeks.json (${list.length} weeks).`,
      });
      refreshCourseFiles();
    } catch (err) {
      setWeeksMessage({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleWeekUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !activeCourseId) {
      return;
    }

    const weekId = Number(activeWeekId);
    if (!weekId) {
      setWeekMessage({ ok: false, text: "Pick a week first." });
      return;
    }

    setBusy(true);
    setWeekMessage(null);

    try {
      const data = await readJsonFile(file);
      const { error } = validateWeekData(data, weekId);

      if (error) {
        setWeekMessage({ ok: false, text: error });
        return;
      }

      await saveCourseFile(activeCourseId, `week${weekId}`, data);
      setWeekMessage({
        ok: true,
        text: `Published Week ${weekId} (${data.exercises.length} exercises).`,
      });
      refreshCourseFiles();
    } catch (err) {
      setWeekMessage({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  if (courseLoading) {
    return (
      <section className="page">
        <p className="page-message">Loading…</p>
      </section>
    );
  }

  if (!isAdmin && manageable.length === 0) {
    return (
      <section className="page">
        <p className="page-error" role="alert">
          Admins and instructors only — your account is not an admin or a
          course instructor.
        </p>
      </section>
    );
  }

  return (
    <section className="page">

      <div className="page-header">
        <p className="page-eyebrow">Admin</p>
        <h1 className="page-title">Admin</h1>
        <p className="page-subtitle">
          {isAdmin
            ? "Manage courses, instructors and files — or view any user's progress."
            : "Upload weeks.json and week exercise files for the course you teach."}
        </p>
      </div>

      {isAdmin && (
        <div className="admin-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "courses"}
            className={
              activeTab === "courses" ? "admin-tab active" : "admin-tab"
            }
            onClick={() => setActiveTab("courses")}
          >
            Course Admin
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "users"}
            className={activeTab === "users" ? "admin-tab active" : "admin-tab"}
            onClick={() => setActiveTab("users")}
          >
            View users
          </button>
        </div>
      )}

      {isAdmin && activeTab === "courses" && (
        <div className="admin-card">
          <h2 className="admin-card-title">Create a course</h2>
          <p className="admin-desc">
            The instructor is assigned by their IITM email (they must have
            signed in to AlgoPath at least once).
          </p>
          <form onSubmit={handleCreateCourse}>
            <div className="admin-form-row">
              <input
                className="admin-input"
                type="text"
                placeholder="Course title"
                value={newTitle}
                onChange={(event) => setNewTitle(event.target.value)}
                disabled={busy}
              />
              <input
                className="admin-input"
                type="text"
                placeholder="Description (optional)"
                value={newDescription}
                onChange={(event) => setNewDescription(event.target.value)}
                disabled={busy}
              />
              <input
                className="admin-input"
                type="text"
                placeholder="Instructor email (@study.iitm.ac.in, optional)"
                value={newInstructor}
                onChange={(event) => setNewInstructor(event.target.value)}
                disabled={busy}
              />
              <button
                type="submit"
                className="exercise-action primary"
                disabled={busy}
              >
                Create course
              </button>
            </div>
          </form>
          {createMessage && (
            <p
              className={
                createMessage.ok ? "admin-message ok" : "admin-message error"
              }
            >
              {createMessage.text}
            </p>
          )}
        </div>
      )}

      {activeTab === "courses" && (
      <div className="admin-card">
        <h2 className="admin-card-title">Courses</h2>
        <p className="admin-desc">
          Pick a course to manage its files. Only active courses are shown to
          students.
        </p>
        {manageMessage && (
          <p
            className={
              manageMessage.ok ? "admin-message ok" : "admin-message error"
            }
          >
            {manageMessage.text}
          </p>
        )}
        {manageable.length === 0 && (
          <p className="admin-desc">No courses yet.</p>
        )}
        {manageable.map((course) => (
          <div
            key={course.id}
            className={
              course.id === activeCourseId
                ? "admin-course-row active"
                : "admin-course-row"
            }
          >
            <div>
              <p className="admin-course-title">{course.title}</p>
              <p className="admin-course-meta">
                {course.instructor_email
                  ? `Instructor: ${course.instructor_email}`
                  : "No instructor assigned"}
              </p>
            </div>
            <div className="admin-row">
              <span
                className={
                  course.is_active
                    ? "admin-badge active"
                    : "admin-badge inactive"
                }
              >
                {course.is_active ? "Active" : "Inactive"}
              </span>

              {isAdmin && (
                <>
                  <button
                    type="button"
                    className="exercise-action"
                    onClick={() => handleToggleActive(course)}
                    disabled={busy}
                  >
                    {course.is_active ? "Deactivate" : "Activate"}
                  </button>

                  {editingCourseId === course.id ? (
                    <>
                      <input
                        className="admin-input admin-input-small"
                        type="text"
                        placeholder="Instructor email (empty = remove)"
                        value={instructorInput}
                        onChange={(event) =>
                          setInstructorInput(event.target.value)
                        }
                        disabled={busy}
                      />
                      <button
                        type="button"
                        className="exercise-action primary"
                        onClick={() => saveInstructor(course)}
                        disabled={busy}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        className="exercise-action"
                        onClick={cancelEditInstructor}
                        disabled={busy}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      {course.instructor_id && (
                        <button
                          type="button"
                          className="exercise-action"
                          onClick={() => handleRemoveInstructor(course)}
                          disabled={busy}
                        >
                          {confirmRemoveId === course.id
                            ? "Confirm remove?"
                            : "Remove instructor"}
                        </button>
                      )}

                      <button
                        type="button"
                        className="exercise-action"
                        onClick={() => startEditInstructor(course)}
                        disabled={busy}
                      >
                        Change instructor
                      </button>
                    </>
                  )}
                </>
              )}

              <button
                type="button"
                className={
                  course.id === activeCourseId
                    ? "exercise-action primary"
                    : "exercise-action"
                }
                onClick={() => handleManageFiles(course)}
              >
                Manage files
              </button>
            </div>
          </div>
        ))}
      </div>
      )}

      {activeTab === "courses" && (
      <div ref={filesRef}>

      {activeCourse && (
        <>
          <p className="admin-managing">
            Managing files for: <strong>{activeCourse.title}</strong>
          </p>

          <div className="admin-card">
            <h2 className="admin-card-title">
              Course structure (weeks.json) — {activeCourse.title}
            </h2>
            <p className="admin-desc">
              JSON array of {"{ id, title, description? }"} weeks — this is the
              list shown in the sidebar and the course page for everyone.
            </p>
            <input
              type="file"
              accept=".json,application/json"
              className="admin-file"
              onChange={handleWeeksUpload}
              disabled={busy}
            />
            {weeksMessage && (
              <p
                className={
                  weeksMessage.ok ? "admin-message ok" : "admin-message error"
                }
              >
                {weeksMessage.text}
              </p>
            )}
            {weeks !== null && weeks.length > 0 && (
              <ul className="admin-weeks">
                {weeks.map((week) => (
                  <li key={week.id}>
                    Week {week.id} - {week.title}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="admin-card">
            <h2 className="admin-card-title">Week exercises (weekN.json)</h2>
            <p className="admin-desc">
              Pick the week, then upload its JSON file with the exercise list.
              Uploading again replaces the previous file. Each exercise may set
              "maxHints" — how many AI hints students can take (default 3).
            </p>
            {weeks === null && <p className="admin-desc">Loading weeks…</p>}
            {weeks !== null && weeks.length === 0 && (
              <p className="admin-desc">Upload weeks.json above first.</p>
            )}
            {weeks !== null && weeks.length > 0 && (
              <div className="admin-row">
                <select
                  className="admin-select"
                  value={activeWeekId}
                  onChange={(event) => setSelectedWeekId(event.target.value)}
                  disabled={busy}
                >
                  {weeks.map((week) => (
                    <option key={week.id} value={String(week.id)}>
                      Week {week.id} - {week.title}
                    </option>
                  ))}
                </select>
                <input
                  type="file"
                  accept=".json,application/json"
                  className="admin-file"
                  onChange={handleWeekUpload}
                  disabled={busy || !activeWeekId}
                />
              </div>
            )}
            {weekMessage && (
              <p
                className={
                  weekMessage.ok ? "admin-message ok" : "admin-message error"
                }
              >
                {weekMessage.text}
              </p>
            )}
          </div>

          <div className="admin-card">
            <h2 className="admin-card-title">Published files</h2>
            {publishedRows === null && <p className="admin-desc">Loading…</p>}
            {publishedRows !== null && publishedRows.length === 0 && (
              <p className="admin-desc">Nothing uploaded yet.</p>
            )}
            {publishedRows !== null && publishedRows.length > 0 && (
              <ul className="admin-published">
                {publishedRows.map((file) => (
                  <li key={file.file_key}>
                    <strong>{file.file_key}</strong>
                    <time>{new Date(file.updated_at).toLocaleString()}</time>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      </div>
      )}

      {isAdmin && activeTab === "users" && <AdminUsers />}

    </section>
  );
}

export default Admin;
