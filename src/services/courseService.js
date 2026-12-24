import { supabase } from "./supabase";

// Is the signed-in user a course admin? (checked server-side by the SQL function)
export async function fetchIsAdmin() {
  const { data, error } = await supabase.rpc("is_admin");

  if (error) {
    throw new Error(error.message);
  }

  return Boolean(data);
}

// The uploaded course structure (weeks.json), or null if not uploaded yet
export async function fetchWeeksFile() {
  const { data, error } = await supabase
    .from("course_files")
    .select("content")
    .eq("file_key", "weeks")
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data?.content ?? null;
}

// The uploaded exercises file for one week (weekN.json), or null if none
export async function fetchWeekExercisesFile(weekId) {
  const { data, error } = await supabase
    .from("course_files")
    .select("content")
    .eq("file_key", `week${Number(weekId)}`)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data?.content ?? null;
}

// Which files are published (for the admin page list)
export async function fetchCourseFiles() {
  const { data, error } = await supabase
    .from("course_files")
    .select("file_key, updated_at")
    .order("file_key");

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

// Publish (insert or replace) one uploaded file. Only admins can do this (RLS).
export async function saveCourseFile(fileKey, content) {
  const { error } = await supabase.from("course_files").upsert(
    {
      file_key: fileKey,
      content,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "file_key" }
  );

  if (error) {
    throw new Error(error.message);
  }
}
