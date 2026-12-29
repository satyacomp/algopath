import { fetchWeekExercisesFile, fetchWeeksFile } from "../services/courseService";

// Accept either [ ...weeks ] or { "weeks": [ ... ] } from the uploaded file
export function normalizeWeeks(content) {
  if (Array.isArray(content)) {
    return content;
  }
  if (content && Array.isArray(content.weeks)) {
    return content.weeks;
  }
  return [];
}

// The weeks list of one course (from its uploaded weeks.json; [] until published)
export async function loadCourseWeeks(courseId) {
  const content = await fetchWeeksFile(courseId);
  return normalizeWeeks(content);
}

// Find one week by its id inside a weeks array (URL params arrive as strings)
export function getWeek(weeks, weekId) {
  return weeks.find((week) => week.id === Number(weekId));
}

// Load the exercises JSON for one week of one course
export async function loadWeekExercises(courseId, weekId) {
  const content = await fetchWeekExercisesFile(courseId, weekId);

  if (content) {
    return content;
  }

  throw new Error(`No exercises published for week ${weekId} yet.`);
}
