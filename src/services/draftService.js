import { supabase } from "./supabase";

// Load the saved code draft for one exercise (null when there is none yet)
export async function fetchDraft(weekId, exerciseId) {
  const { data, error } = await supabase
    .from("drafts")
    .select("code")
    .eq("week_id", Number(weekId))
    .eq("exercise_id", exerciseId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data?.code ?? null;
}

// Save (insert or overwrite) the code draft for one exercise
export async function saveDraft(weekId, exerciseId, code) {
  const { error } = await supabase.from("drafts").upsert(
    {
      week_id: Number(weekId),
      exercise_id: exerciseId,
      code,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,week_id,exercise_id" }
  );

  if (error) {
    throw new Error(error.message);
  }
}

// Remove the saved draft for one exercise (used by "Reset code")
export async function deleteDraft(weekId, exerciseId) {
  const { error } = await supabase
    .from("drafts")
    .delete()
    .eq("week_id", Number(weekId))
    .eq("exercise_id", exerciseId);

  if (error) {
    throw new Error(error.message);
  }
}
