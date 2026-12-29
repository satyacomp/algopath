import { supabase } from "./supabase";

// Load the saved code draft for one exercise (null when there is none yet)
export async function fetchDraft(courseId, weekId, exerciseId) {
  const { data, error } = await supabase
    .from("drafts")
    .select("code")
    .eq("course_id", courseId)
    .eq("week_id", Number(weekId))
    .eq("exercise_id", exerciseId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data?.code ?? null;
}

// Save (insert or overwrite) the code draft for one exercise
export async function saveDraft(courseId, weekId, exerciseId, code) {
  const { error } = await supabase.from("drafts").upsert(
    {
      course_id: courseId,
      week_id: Number(weekId),
      exercise_id: exerciseId,
      code,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,course_id,week_id,exercise_id" }
  );

  if (error) {
    throw new Error(error.message);
  }
}

// Remove the saved draft for one exercise (used by "Reset code")
export async function deleteDraft(courseId, weekId, exerciseId) {
  const { error } = await supabase
    .from("drafts")
    .delete()
    .eq("course_id", courseId)
    .eq("week_id", Number(weekId))
    .eq("exercise_id", exerciseId);

  if (error) {
    throw new Error(error.message);
  }
}
