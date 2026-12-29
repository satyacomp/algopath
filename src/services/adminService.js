import { supabase } from "./supabase";

// Admin: all IITM users who have signed in (email, name, avatar, joined)
export async function fetchAllUsers() {
  const { data, error } = await supabase.rpc("admin_list_users");

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

// Admin: one user's progress rows in one course:
// [{ week_id, exercise_id, completed, best_passed }]
export async function fetchUserProgress(userId, courseId) {
  const { data, error } = await supabase.rpc("admin_user_progress", {
    p_user_id: userId,
    p_course_id: courseId,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}
