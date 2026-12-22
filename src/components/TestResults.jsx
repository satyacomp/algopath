import "../styles/components.css";

function formatValue(value) {
  const text = JSON.stringify(value);
  return text === undefined ? String(value) : text;
}

function TestResults({ report, functionName }) {
  const { results, passedCount, total, allPassed } = report;

  return (
    <div className="test-results">

      <p className={`test-results-summary ${allPassed ? "passed" : "failed"}`}>
        {allPassed
          ? `All ${total} tests passed!`
          : `${passedCount} / ${total} tests passed`}
      </p>

      <ul className="test-results-list">
        {results.map((test, index) => (
          <li
            key={index}
            className={`test-result ${test.passed ? "passed" : "failed"}`}
          >
            <span className="test-result-status">
              {test.passed ? "✓" : "✗"}
            </span>

            <div className="test-result-info">
              <p className="test-result-line">
                <strong>Test {index + 1}:</strong>{" "}
                {functionName}({(test.args ?? []).map(formatValue).join(", ")})
              </p>

              <p className="test-result-line">
                Expected: {formatValue(test.expected)}
              </p>

              {!test.passed && (
                <p className="test-result-line test-result-error">
                  {test.error
                    ? `Error: ${test.error}`
                    : `Got: ${formatValue(test.actual)}`}
                </p>
              )}
            </div>

          </li>
        ))}
      </ul>

    </div>
  );
}

export default TestResults;

