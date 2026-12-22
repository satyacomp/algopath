import "../styles/components.css";

function ProblemDescription({ exercise }) {
  return (
    <article className="problem">

      <div className="problem-header">
        <h1 className="problem-title">{exercise.title}</h1>
        <span className={`exercise-difficulty ${exercise.difficulty}`}>
          {exercise.difficulty}
        </span>
      </div>

      {exercise.tags?.length > 0 && (
        <p className="problem-tags">{exercise.tags.join(" · ")}</p>
      )}

      <div className="problem-description">
        {(exercise.description ?? "").split("\n\n").map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </div>

      {exercise.examples?.length > 0 && (
        <div className="problem-section">
          <h3 className="problem-section-title">Examples</h3>
          {exercise.examples.map((example, index) => (
            <div key={index} className="problem-example">
              <p><strong>Input:</strong> {example.input}</p>
              <p><strong>Output:</strong> {example.output}</p>
              {example.explanation && (
                <p><strong>Explanation:</strong> {example.explanation}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {exercise.constraints?.length > 0 && (
        <div className="problem-section">
          <h3 className="problem-section-title">Constraints</h3>
          <ul className="problem-constraints">
            {exercise.constraints.map((constraint, index) => (
              <li key={index}>{constraint}</li>
            ))}
          </ul>
        </div>
      )}

      {exercise.hints?.length > 0 && (
        <details className="problem-hints">
          <summary>Show hints ({exercise.hints.length})</summary>
          <ul>
            {exercise.hints.map((hint, index) => (
              <li key={index}>{hint}</li>
            ))}
          </ul>
        </details>
      )}

    </article>
  );
}

export default ProblemDescription;

