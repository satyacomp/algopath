import { supabase } from "./supabase";

// App-level key for one completed exercise in the "completed" map
export function progressKey(weekId, exerciseId) {
  return `${weekId}/${exerciseId}`;
}

// The signed-in user's completed exercises (RLS limits rows to their own)
export async function fetchProgress() {
  const { data, error } = await supabase
    .from("progress")
    .select("week_id, exercise_id");

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

// Saves that the signed-in user completed an exercise.
// Safe to call again for the same exercise (duplicates are ignored).
export async function saveCompletion(weekId, exerciseId) {
  const { error } = await supabase.from("progress").upsert(
    {
      week_id: Number(weekId),
      exercise_id: exerciseId,
    },
    { onConflict: "user_id,week_id,exercise_id", ignoreDuplicates: true }
  );

  if (error) {
    throw new Error(error.message);
  }
}
