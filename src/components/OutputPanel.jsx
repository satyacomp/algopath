import "../styles/components.css";

function OutputPanel({ output }) {
  const hasStdout = output.stdout.length > 0;
  const hasError = output.error !== null;

  return (
    <div className="output-panel">

      <div className="output-panel-header">Output</div>

      {!hasStdout && !hasError && (
        <p className="output-panel-empty">
          No output — use print() to see results.
        </p>
      )}

      {hasStdout && <pre className="output-panel-text">{output.stdout}</pre>}

      {hasError && <pre className="output-panel-error">{output.error}</pre>}

    </div>
  );
}

export default OutputPanel;

