import { runPythonTests } from "./pythonRunner";

// Runs the exercise's tests against the user's code and summarizes the outcome.
export async function evaluateExercise(code, exercise) {
  const raw = await runPythonTests(
    code,
    exercise.functionName,
    exercise.tests ?? []
  );

  const results = raw.results ?? [];
  const passedCount = results.filter((test) => test.passed).length;

  return {
    results,
    passedCount,
    total: results.length,
    allPassed: results.length > 0 && passedCount === results.length,
  };
}

