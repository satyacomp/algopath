import { fetchWeekExercisesFile } from "../services/courseService";

// Fallback course structure, used until an admin publishes weeks.json
export const defaultWeeks = [
  {
    id: 1,
    title: "Python & Efficiency",
    description: "Python fundamentals, Big-O analysis and writing efficient code.",
  },
  {
    id: 2,
    title: "Searching & Sorting",
    description: "Linear and binary search, plus the classic sorting algorithms.",
  },
  {
    id: 3,
    title: "Data Structures",
    description: "Linked lists, stacks, queues and hash maps.",
  },
  {
    id: 4,
    title: "Graph Algorithms",
    description: "Graph representations and traversals: BFS, DFS, topological sort.",
  },
  {
    id: 5,
    title: "Shortest Paths & MST",
    description: "Dijkstra, Bellman-Ford and minimum spanning trees.",
  },
  {
    id: 6,
    title: "Trees & Heaps",
    description: "Binary trees, binary search trees, heaps and priority queues.",
  },
  {
    id: 7,
    title: "AVL & Greedy",
    description: "Self-balancing trees and greedy algorithm design.",
  },
  {
    id: 8,
    title: "Divide & Conquer",
    description: "Recursion and divide-and-conquer problem solving.",
  },
  {
    id: 9,
    title: "Dynamic Programming",
    description: "Memoization, tabulation and classic DP problems.",
  },
  {
    id: 11,
    title: "Complexity & Flow Networks",
    description: "Asymptotic analysis and maximum flow networks.",
  },
];

// Find one week by its id inside a weeks array (URL params arrive as strings)
export function getWeek(weeks, weekId) {
  return weeks.find((week) => week.id === Number(weekId));
}

// Load the exercises JSON for a week:
// 1. from the file an admin uploaded (Supabase course_files)
// 2. fallback: the static file in /public/exercises/
export async function loadWeekExercises(weekId) {
  const uploaded = await fetchWeekExercisesFile(weekId);

  if (uploaded) {
    return uploaded;
  }

  const response = await fetch(`/exercises/week${weekId}.json`);

  if (!response.ok) {
    throw new Error(
      `Failed to load exercises for week ${weekId} (HTTP ${response.status})`
    );
  }

  return response.json();
}
