import { supabase } from "./supabase";

// Hints this user already received for one exercise
export async function fetchHints(courseId, weekId, exerciseId) {
  const { data, error } = await supabase
    .from("hint_history")
    .select("hints")
    .eq("course_id", courseId)
    .eq("week_id", Number(weekId))
    .eq("exercise_id", exerciseId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data?.hints ?? [];
}

// Ask the edge function for the next AI hint.
// NOTE: the function is deployed in Supabase under this name
// (the dashboard auto-generated it when the function was created).
export async function requestHint(courseId, weekId, exerciseId, code) {
  const { data, error } = await supabase.functions.invoke("bright-handler", {
    body: {
      courseId,
      weekId: Number(weekId),
      exerciseId,
      code,
    },
  });

  if (error) {
    let message = error.message || "Could not get a hint.";

    try {
      const payload = await error.context.json();
      if (payload?.error) {
        message = payload.error;
      }
    } catch {
      // response was not JSON — keep the default message
    }

    throw new Error(message);
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data; // { hint, hints, hintsUsed, maxHints }
}
