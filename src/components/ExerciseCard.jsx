import { Link } from "react-router-dom";
import { useProgress } from "../context/ProgressContext";
import { progressKey } from "../services/progressService";
import "../styles/components.css";

function ExerciseCard({ courseId, weekId, exercise }) {
  const { completed } = useProgress();
  const isCompleted = Boolean(
    completed[progressKey(courseId, weekId, exercise.id)]
  );

  return (
    <Link
      to={`/course/${courseId}/week/${weekId}/exercise/${exercise.id}`}
      className="exercise-card"
    >
      <div className="exercise-card-top">
        <h3 className="exercise-card-title">{exercise.title}</h3>
        <span className={`exercise-difficulty ${exercise.difficulty}`}>
          {exercise.difficulty}
        </span>
      </div>

      {exercise.tags?.length > 0 && (
        <p className="exercise-card-tags">{exercise.tags.join(" · ")}</p>
      )}

      <p className={isCompleted ? "exercise-card-cta done" : "exercise-card-cta"}>
        {isCompleted ? "✓ Completed — open again →" : "Open exercise →"}
      </p>
    </Link>
  );
}

export default ExerciseCard;
