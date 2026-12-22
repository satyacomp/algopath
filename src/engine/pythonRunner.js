import PyodideWorker from "./pyodideWorker.js?worker";

const REQUEST_TIMEOUT_MS = 180000;

let worker = null;
let nextRequestId = 1;
const pendingRequests = new Map();

function createWorker() {
  const instance = new PyodideWorker();

  instance.onmessage = (event) => {
    const { id, ok, result, error } = event.data;
    const request = pendingRequests.get(id);

    if (!request) {
      return;
    }

    pendingRequests.delete(id);
    clearTimeout(request.timer);

    if (ok) {
      request.resolve(result);
    } else {
      request.reject(new Error(error));
    }
  };

  instance.onerror = (event) => {
    const error = new Error(event.message || "The Python worker failed to start.");

    for (const [id, request] of pendingRequests) {
      clearTimeout(request.timer);
      request.reject(error);
      pendingRequests.delete(id);
    }

    instance.terminate();
    worker = null;
  };

  return instance;
}

function sendRequest(action, payload, timeoutMs = REQUEST_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const id = nextRequestId;
    nextRequestId += 1;

    const timer = setTimeout(() => {
      pendingRequests.delete(id);
      reject(new Error("Python is taking too long to respond."));
    }, timeoutMs);

    pendingRequests.set(id, { resolve, reject, timer });

    if (!worker) {
      worker = createWorker();
    }

    worker.postMessage({ id, action, payload });
  });
}

// Runs arbitrary Python code: resolves { stdout, error }
export function runPython(code) {
  return sendRequest("run", { code });
}

// Runs the exercise's JSON tests against a function in the code:
// resolves { results: [{ args, expected, actual, passed, error }] }
export function runPythonTests(code, functionName, tests) {
  return sendRequest("test", { code, functionName, tests });
}

