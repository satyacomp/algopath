import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import OutputPanel from "../components/OutputPanel";
import ProblemDescription from "../components/ProblemDescription";
import TestResults from "../components/TestResults";
import { useProgress } from "../context/ProgressContext";
import { loadWeekExercises } from "../data/weeks";
import { runPython } from "../engine/pythonRunner";
import { evaluateExercise } from "../engine/testRunner";
import { deleteDraft, fetchDraft, saveDraft } from "../services/draftService";
import { fetchHints, requestHint } from "../services/hintService";
import { progressKey } from "../services/progressService";
import "../styles/layout.css";

// The editor pulls in CodeMirror, so load it as a separate chunk on demand
const CodeEditor = lazy(() => import("../components/CodeEditor"));

// Everything that resets for each exercise lives here.
// The parent renders it with key="<courseId>/<weekId>/<exerciseId>", so
// switching to another exercise remounts it with fresh state.
function ExerciseWorkspace({ courseId, weekId, exercise }) {
  const { completed, markCompleted, recordScore } = useProgress();
  const isCompleted = Boolean(
    completed[progressKey(courseId, weekId, exercise.id)]
  );
  const starterCode = exercise.starterCode ?? "";

  const [code, setCode] = useState(starterCode);
  const [busy, setBusy] = useState(null); // null | "run" | "test"
  const [runOutput, setRunOutput] = useState(null); // { stdout, error }
  const [testReport, setTestReport] = useState(null);
  const [draftStatus, setDraftStatus] = useState(null); // null | "saving" | "saved" | "restored"
  const [pasteNotice, setPasteNotice] = useState(null);
  const [hints, setHints] = useState([]);
  const [hintBusy, setHintBusy] = useState(false);
  const [hintError, setHintError] = useState(null);

  const maxHints = Number.isInteger(exercise.maxHints) ? exercise.maxHints : 3;
  const hintsLeft = Math.max(0, maxHints - hints.length);

  const saveTimerRef = useRef(null);
  const touchedRef = useRef(false);
  const blockRestoreRef = useRef(false);
  const pasteNoticeTimerRef = useRef(null);

  // On open: restore the saved draft (if any) so you continue where you stopped
  useEffect(() => {
    let cancelled = false;

    fetchDraft(courseId, weekId, exercise.id)
      .then((savedCode) => {
        if (
          cancelled ||
          savedCode === null ||
          touchedRef.current ||
          blockRestoreRef.current
        ) {
          return;
        }
        setCode(savedCode);
        setDraftStatus("restored");
      })
      .catch(() => {
        // Loading the draft is best-effort — the editor still works.
      });

    return () => {
      cancelled = true;
    };
  }, [courseId, weekId, exercise.id]);

  // On open: load the hints this user already received for this exercise
  useEffect(() => {
    let cancelled = false;

    fetchHints(courseId, weekId, exercise.id)
      .then((savedHints) => {
        if (!cancelled) {
          setHints(savedHints);
        }
      })
      .catch(() => {
        // Best-effort — the server also enforces the limit when asking.
      });

    return () => {
      cancelled = true;
    };
  }, [courseId, weekId, exercise.id]);

  // Saves the current code to Supabase shortly after typing stops
  function scheduleDraftSave(nextCode) {
    setDraftStatus("saving");

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      saveDraft(courseId, weekId, exercise.id, nextCode)
        .then(() => setDraftStatus("saved"))
        .catch(() => setDraftStatus(null));
    }, 800);
  }

  // Saves right now (used before running, so the draft is never behind)
  function saveDraftNow() {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    setDraftStatus("saving");
    saveDraft(courseId, weekId, exercise.id, code)
      .then(() => setDraftStatus("saved"))
      .catch(() => setDraftStatus(null));
  }

  function handleCodeChange(nextCode) {
    touchedRef.current = true;
    setCode(nextCode);
    scheduleDraftSave(nextCode);
  }

  // Shown briefly when a paste from outside the editor is blocked
  function handlePasteBlocked() {
    setPasteNotice(
      "Paste blocked — only text copied inside the editor can be pasted."
    );

    if (pasteNoticeTimerRef.current) {
      clearTimeout(pasteNoticeTimerRef.current);
    }

    pasteNoticeTimerRef.current = setTimeout(() => setPasteNotice(null), 4000);
  }

  async function handleGetHint() {
    setHintBusy(true);
    setHintError(null);

    try {
      const data = await requestHint(courseId, weekId, exercise.id, code);
      setHints(data.hints ?? [...hints, data.hint]);
    } catch (error) {
      setHintError(error.message);
    } finally {
      setHintBusy(false);
    }
  }

  async function handleRun() {
    if (touchedRef.current) {
      saveDraftNow();
    }

    setBusy("run");
    setRunOutput(null);
    setTestReport(null);

    try {
      const output = await runPython(code);
      setRunOutput(output);
    } catch (error) {
      setRunOutput({ stdout: "", error: error.message });
    } finally {
      setBusy(null);
    }
  }

  async function handleRunTests() {
    if (touchedRef.current) {
      saveDraftNow();
    }

    setBusy("test");
    setRunOutput(null);
    setTestReport(null);

    try {
      const report = await evaluateExercise(code, exercise);
      setTestReport(report);

      // Points are based on how many test cases are satisfied (best run counts)
      if (report.passedCount > 0) {
        recordScore(courseId, weekId, exercise.id, report.passedCount).catch(
          () => {
            // Saving the score failed (e.g. network) — results still show.
          }
        );
      }

      if (report.allPassed) {
        try {
          await markCompleted(courseId, weekId, exercise.id);
        } catch {
          // Saving progress failed (e.g. network) — results still show.
        }
      }
    } catch (error) {
      setRunOutput({ stdout: "", error: error.message });
    } finally {
      setBusy(null);
    }
  }

  // Back to the starter code: cancels pending saves, clears output, deletes the draft
  function handleReset() {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    blockRestoreRef.current = true;
    touchedRef.current = false;
    setCode(starterCode);
    setRunOutput(null);
    setTestReport(null);
    setDraftStatus(null);

    deleteDraft(courseId, weekId, exercise.id).catch(() => {
      // Best-effort — the editor is already reset locally.
    });
  }

  const running = busy !== null;

  return (
    <div className="exercise-workspace">

      <Suspense
        fallback={
          <div className="code-editor-loading">Loading editor…</div>
        }
      >
        <CodeEditor
          value={code}
          onChange={handleCodeChange}
          onPasteBlocked={handlePasteBlocked}
        />
      </Suspense>

      <div className="exercise-actions">
        <button
          type="button"
          className="exercise-action primary"
          onClick={handleRun}
          disabled={running}
        >
          {busy === "run" ? "Running…" : "Run code"}
        </button>

        <button
          type="button"
          className="exercise-action"
          onClick={handleRunTests}
          disabled={running}
        >
          {busy === "test" ? "Testing…" : "Run tests"}
        </button>

        <button
          type="button"
          className="exercise-action"
          onClick={handleReset}
          disabled={running || code === starterCode}
        >
          Reset code
        </button>

        <button
          type="button"
          className="exercise-action"
          onClick={handleGetHint}
          disabled={hintBusy || hintsLeft === 0}
        >
          {hintBusy ? "Thinking…" : `Get hint (${hintsLeft} left)`}
        </button>

        {isCompleted && (
          <span className="exercise-done-badge">✓ Completed</span>
        )}

        {draftStatus === "saving" && (
          <span className="exercise-draft-status">Saving draft…</span>
        )}
        {draftStatus === "saved" && (
          <span className="exercise-draft-status saved">Draft saved ✓</span>
        )}
        {draftStatus === "restored" && (
          <span className="exercise-draft-status saved">Draft restored ✓</span>
        )}
      </div>

      {pasteNotice && (
        <p className="exercise-paste-notice" role="alert">
          {pasteNotice}
        </p>
      )}

      {hintError && (
        <p className="exercise-paste-notice" role="alert">
          {hintError}
        </p>
      )}

      {hints.length > 0 && (
        <div className="hint-panel">
          <div className="hint-panel-header">
            AI hints ({hints.length} / {maxHints})
          </div>
          <ol className="hint-list">
            {hints.map((hint, index) => (
              <li key={index} className="hint-item">{hint}</li>
            ))}
          </ol>
        </div>
      )}

      {runOutput && <OutputPanel output={runOutput} />}

      {testReport && (
        <TestResults report={testReport} functionName={exercise.functionName} />
      )}

    </div>
  );
}

function ExerciseDetails() {
  const { courseId, weekId, exerciseId } = useParams();

  // The last loaded result, tagged with the params it belongs to.
  // result = { courseId, weekId, exerciseId, exercise, error }
  const [result, setResult] = useState(null);

  useEffect(() => {
    let cancelled = false;

    loadWeekExercises(courseId, weekId)
      .then((data) => {
        if (cancelled) {
          return;
        }

        const found = (data.exercises ?? []).find(
          (item) => item.id === exerciseId
        );

        setResult({
          courseId,
          weekId,
          exerciseId,
          exercise: found ?? null,
          error: found ? null : "Exercise not found.",
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setResult({
            courseId,
            weekId,
            exerciseId,
            exercise: null,
            error: err.message,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [courseId, weekId, exerciseId]);

  // Still loading if we have no result for the current params yet
  const loading =
    result === null ||
    result.courseId !== courseId ||
    result.weekId !== weekId ||
    result.exerciseId !== exerciseId;

  if (loading) {
    return (
      <section className="page">
        <p className="page-message">Loading exercise…</p>
      </section>
    );
  }

  if (result.error || result.exercise === null) {
    return (
      <section className="page">
        <p className="page-error" role="alert">
          {result.error ?? "Exercise not found."}
        </p>
        <Link to={`/course/${courseId}/week/${weekId}`} className="page-back-link">
          ← Back to Week {weekId}
        </Link>
      </section>
    );
  }

  return (
    <section className="page">

      <Link to={`/course/${courseId}/week/${weekId}`} className="page-back-link">
        ← Back to Week {weekId}
      </Link>

      <div className="exercise-details">
        <ProblemDescription exercise={result.exercise} />
        <ExerciseWorkspace
          key={`${courseId}/${weekId}/${exerciseId}`}
          courseId={courseId}
          weekId={weekId}
          exercise={result.exercise}
        />
      </div>

    </section>
  );
}

export default ExerciseDetails;
