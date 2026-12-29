import { supabase } from "./supabase";

// App-level key for one completed exercise in the "completed" map
export function progressKey(courseId, weekId, exerciseId) {
  return `${courseId}/${weekId}/${exerciseId}`;
}

// The signed-in user's completed exercises (RLS limits rows to their own)
export async function fetchProgress() {
  const { data, error } = await supabase
    .from("progress")
    .select("course_id, week_id, exercise_id");

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

// Saves that the signed-in user completed an exercise.
// Safe to call again for the same exercise (duplicates are ignored).
export async function saveCompletion(courseId, weekId, exerciseId) {
  const { error } = await supabase.from("progress").upsert(
    {
      course_id: courseId,
      week_id: Number(weekId),
      exercise_id: exerciseId,
    },
    {
      onConflict: "user_id,course_id,week_id,exercise_id",
      ignoreDuplicates: true,
    }
  );

  if (error) {
    throw new Error(error.message);
  }
}

// Remove all completed-exercise rows of one course for the signed-in user
export async function deleteCourseProgress(courseId) {
  const { error } = await supabase
    .from("progress")
    .delete()
    .eq("course_id", courseId);

  if (error) {
    throw new Error(error.message);
  }
}
