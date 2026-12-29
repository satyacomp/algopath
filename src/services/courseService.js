import { supabase } from "./supabase";

// Is the signed-in user a course admin? (checked server-side by the SQL function)
export async function fetchIsAdmin() {
  const { data, error } = await supabase.rpc("is_admin");

  if (error) {
    throw new Error(error.message);
  }

  return Boolean(data);
}

// Courses the user may see (RLS: active ones for students, all for admins,
// own courses for instructors)
export async function fetchCourses() {
  const { data, error } = await supabase
    .from("courses")
    .select(
      "id, title, description, instructor_id, instructor_email, is_active, created_at"
    )
    .order("created_at");

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

// Admin: create a course and assign its instructor by IITM email
export async function createCourse(title, description, instructorEmail) {
  const { data, error } = await supabase.rpc("create_course", {
    p_title: title,
    p_description: description,
    p_instructor_email: instructorEmail,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

// Admin: change the instructor of a course (by IITM email)
export async function setCourseInstructor(courseId, instructorEmail) {
  const { error } = await supabase.rpc("set_course_instructor", {
    cid: courseId,
    p_instructor_email: instructorEmail,
  });

  if (error) {
    throw new Error(error.message);
  }
}

// Admin: activate / deactivate a course
export async function setCourseActive(courseId, isActive) {
  const { error } = await supabase
    .from("courses")
    .update({ is_active: isActive })
    .eq("id", courseId);

  if (error) {
    throw new Error(error.message);
  }
}

// The uploaded course structure (weeks.json) of a course, or null
export async function fetchWeeksFile(courseId) {
  const { data, error } = await supabase
    .from("course_files")
    .select("content")
    .eq("course_id", courseId)
    .eq("file_key", "weeks")
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data?.content ?? null;
}

// The uploaded exercises file for one week of a course, or null
export async function fetchWeekExercisesFile(courseId, weekId) {
  const { data, error } = await supabase
    .from("course_files")
    .select("content")
    .eq("course_id", courseId)
    .eq("file_key", `week${Number(weekId)}`)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data?.content ?? null;
}

// Which files are published in one course (for the admin page list)
export async function fetchCourseFiles(courseId) {
  const { data, error } = await supabase
    .from("course_files")
    .select("file_key, updated_at")
    .eq("course_id", courseId)
    .order("file_key");

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

// Publish (insert or replace) one uploaded file of one course.
// RLS: only admins and the course's instructor can do this.
export async function saveCourseFile(courseId, fileKey, content) {
  const { error } = await supabase.from("course_files").upsert(
    {
      course_id: courseId,
      file_key: fileKey,
      content,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "course_id,file_key" }
  );

  if (error) {
    throw new Error(error.message);
  }
}
