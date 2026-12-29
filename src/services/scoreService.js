import { supabase } from "./supabase";

// Every satisfied test case gives this many points
export const POINTS_PER_TEST = 10;

// The signed-in user's best scores (RLS limits rows to their own)
export async function fetchScores() {
  const { data, error } = await supabase
    .from("scores")
    .select("course_id, week_id, exercise_id, best_passed");

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

// Records a test run; the server keeps the best passed-count for this exercise.
// Returns the best passed count stored on the server.
export async function recordScore(courseId, weekId, exerciseId, passed) {
  const { data, error } = await supabase.rpc("record_score", {
    p_course_id: courseId,
    p_week_id: Number(weekId),
    p_exercise_id: exerciseId,
    p_passed: passed,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

// Remove all scores of one course for the signed-in user (Reset progress)
export async function deleteCourseScores(courseId) {
  const { error } = await supabase
    .from("scores")
    .delete()
    .eq("course_id", courseId);

  if (error) {
    throw new Error(error.message);
  }
}
