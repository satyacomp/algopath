import { useEffect, useState } from "react";
import { useCourse } from "../context/CourseContext";
import { fetchCourseFiles, saveCourseFile } from "../services/courseService";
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
  const { weeks, isAdmin, loading: courseLoading, reload } = useCourse();

  const [uploads, setUploads] = useState(null);
  const [weeksMessage, setWeeksMessage] = useState(null); // { ok, text }
  const [weekMessage, setWeekMessage] = useState(null); // { ok, text }
  const [selectedWeekId, setSelectedWeekId] = useState("");
  const [busy, setBusy] = useState(null); // null | "weeks" | "week"

  function refreshUploads() {
    fetchCourseFiles()
      .then((rows) => setUploads(rows))
      .catch(() => setUploads([]));
  }

  useEffect(() => {
    if (courseLoading || !isAdmin) {
      return;
    }
    refreshUploads();
  }, [courseLoading, isAdmin]);

  async function handleWeeksUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setBusy("weeks");
    setWeeksMessage(null);

    try {
      const data = await readJsonFile(file);
      const { list, error } = validateWeeksData(data);

      if (error) {
        setWeeksMessage({ ok: false, text: error });
        return;
      }

      await saveCourseFile("weeks", list);
      reload();
      setWeeksMessage({
        ok: true,
        text: `Published weeks.json (${list.length} weeks).`,
      });
      refreshUploads();
    } catch (err) {
      setWeeksMessage({ ok: false, text: err.message });
    } finally {
      setBusy(null);
    }
  }

  const activeWeekId = selectedWeekId || String(weeks[0]?.id ?? "");

  async function handleWeekUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    const weekId = Number(activeWeekId);
    if (!weekId) {
      setWeekMessage({ ok: false, text: "Pick a week first." });
      return;
    }

    setBusy("week");
    setWeekMessage(null);

    try {
      const data = await readJsonFile(file);
      const { error } = validateWeekData(data, weekId);

      if (error) {
        setWeekMessage({ ok: false, text: error });
        return;
      }

      await saveCourseFile(`week${weekId}`, data);
      setWeekMessage({
        ok: true,
        text: `Published Week ${weekId} (${data.exercises.length} exercises).`,
      });
      refreshUploads();
    } catch (err) {
      setWeekMessage({ ok: false, text: err.message });
    } finally {
      setBusy(null);
    }
  }

  if (courseLoading) {
    return (
      <section className="page">
        <p className="page-message">Loading…</p>
      </section>
    );
  }

  if (!isAdmin) {
    return (
      <section className="page">
        <p className="page-error" role="alert">
          Admins only — your account is not a course admin.
        </p>
      </section>
    );
  }

  return (
    <section className="page">

      <div className="page-header">
        <p className="page-eyebrow">Admin</p>
        <h1 className="page-title">Course Admin</h1>
        <p className="page-subtitle">
          Upload the course structure and each week's exercise file.
          Published files are stored in Supabase and shown to all students.
        </p>
      </div>

      <div className="admin-card">
        <h2 className="admin-card-title">Course structure (weeks.json)</h2>
        <p className="admin-desc">
          JSON array of {"{ id, title, description? }"} weeks — this is the
          list shown in the sidebar for everyone.
        </p>
        <input
          type="file"
          accept=".json,application/json"
          className="admin-file"
          onChange={handleWeeksUpload}
          disabled={busy !== null}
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
        <ul className="admin-weeks">
          {weeks.map((week) => (
            <li key={week.id}>
              Week {week.id} - {week.title}
            </li>
          ))}
        </ul>
      </div>

      <div className="admin-card">
        <h2 className="admin-card-title">Week exercises (weekN.json)</h2>
        <p className="admin-desc">
          Pick the week, then upload its JSON file with the exercise list.
          Uploading again replaces the previous file. Each exercise may set
          "maxHints" — how many AI hints students can take (default 3).
        </p>
        <div className="admin-row">
          <select
            className="admin-select"
            value={activeWeekId}
            onChange={(event) => setSelectedWeekId(event.target.value)}
            disabled={busy !== null}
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
            disabled={busy !== null || !activeWeekId}
          />
        </div>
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
        {uploads === null && <p className="admin-desc">Loading…</p>}
        {uploads !== null && uploads.length === 0 && (
          <p className="admin-desc">Nothing uploaded yet.</p>
        )}
        {uploads !== null && uploads.length > 0 && (
          <ul className="admin-published">
            {uploads.map((file) => (
              <li key={file.file_key}>
                <strong>{file.file_key}</strong>
                <time>{new Date(file.updated_at).toLocaleString()}</time>
              </li>
            ))}
          </ul>
        )}
      </div>

    </section>
  );
}

export default Admin;
