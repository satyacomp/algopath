// Runs inside a Web Worker: loads Pyodide (Python compiled to WebAssembly)
// from a CDN and executes user code + tests off the main thread.

const PYODIDE_VERSION = "v314.0.8";
const PYODIDE_BASE = `https://cdn.jsdelivr.net/pyodide/${PYODIDE_VERSION}/full/`;

let pyodidePromise = null;

function getPyodide() {
  if (!pyodidePromise) {
    pyodidePromise = import(/* @vite-ignore */ `${PYODIDE_BASE}pyodide.mjs`).then(
      (pyodideModule) => pyodideModule.loadPyodide({ indexURL: PYODIDE_BASE })
    );
  }
  return pyodidePromise;
}

const PYTHON_HELPERS = `
import io
import json
import sys
import traceback


def _error_message(error):
    return f"{type(error).__name__}: {error}"


def run_user_code(code):
    buffer = io.StringIO()
    old_stdout, old_stderr = sys.stdout, sys.stderr
    sys.stdout = buffer
    sys.stderr = buffer
    error = None
    try:
        exec(compile(code, "<exercise>", "exec"), {"__name__": "__main__"})
    except BaseException:
        error = traceback.format_exc()
    finally:
        sys.stdout, sys.stderr = old_stdout, old_stderr
    return json.dumps({"stdout": buffer.getvalue(), "error": error})


def run_tests(code, function_name, tests_json):
    tests = json.loads(tests_json)
    namespace = {"__name__": "__main__"}
    load_error = None

    try:
        exec(compile(code, "<exercise>", "exec"), namespace)
    except BaseException as exc:
        load_error = _error_message(exc)

    fn = namespace.get(function_name)
    results = []

    for index, test in enumerate(tests):
        args = test.get("args", [])
        expected = test.get("expected")
        entry = {
            "index": index,
            "args": args,
            "expected": expected,
            "actual": None,
            "passed": False,
            "error": None,
        }

        if load_error is not None:
            entry["error"] = load_error
        elif not callable(fn):
            entry["error"] = f"Function '{function_name}' is not defined."
        else:
            try:
                actual = fn(*args)
                try:
                    entry["actual"] = json.loads(json.dumps(actual))
                except (TypeError, ValueError):
                    entry["actual"] = repr(actual)
                entry["passed"] = entry["actual"] == expected
            except BaseException as exc:
                entry["error"] = _error_message(exc)

        results.append(entry)

    return json.dumps({"results": results})
`;

let helpersReady = false;

self.onmessage = async (event) => {
  const { id, action, payload } = event.data;

  try {
    const pyodide = await getPyodide();

    if (!helpersReady) {
      pyodide.runPython(PYTHON_HELPERS);
      helpersReady = true;
    }

    if (action === "run") {
      const resultJson = pyodide.globals.get("run_user_code")(payload.code);
      self.postMessage({ id, ok: true, result: JSON.parse(resultJson) });
      return;
    }

    if (action === "test") {
      const resultJson = pyodide
        .globals.get("run_tests")(
          payload.code,
          payload.functionName,
          JSON.stringify(payload.tests)
        );
      self.postMessage({ id, ok: true, result: JSON.parse(resultJson) });
      return;
    }

    throw new Error(`Unknown action: ${action}`);
  } catch (error) {
    self.postMessage({ id, ok: false, error: String(error?.message ?? error) });
  }
};

