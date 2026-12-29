// Supabase Edge Function: "hint"
// Generates a short AI hint for a student, based on their current code.
// The maxHints limit is enforced here (server-side), not just in the UI.

import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // 0) Who is calling? (the client sends the user's session token)
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: {
          headers: { Authorization: req.headers.get("Authorization") ?? "" },
        },
      }
    );

    const { data: userData, error: userError } = await supabase.auth.getUser();

    if (userError || !userData?.user) {
      return json({ error: "You must be signed in to get hints." }, 401);
    }

    const body = await req.json();
    const courseId = typeof body?.courseId === "string" ? body.courseId : "";
    const weekId = Number(body?.weekId);
    const exerciseId =
      typeof body?.exerciseId === "string" ? body.exerciseId : "";
    const code = typeof body?.code === "string" ? body.code : "";

    if (!courseId || !Number.isInteger(weekId) || !exerciseId) {
      return json({ error: "Missing courseId, weekId or exerciseId." }, 400);
    }

    // 1) Find the exercise (RLS lets students read active courses' files)
    const { data: courseFile, error: courseError } = await supabase
      .from("course_files")
      .select("content")
      .eq("course_id", courseId)
      .eq("file_key", `week${weekId}`)
      .maybeSingle();

    if (courseError) {
      return json(
        { error: "Could not load the exercise: " + courseError.message },
        500
      );
    }

    const exercises = courseFile?.content?.exercises ?? [];
    const exercise = exercises.find(
      (item: { id?: string }) => item?.id === exerciseId
    );

    if (!exercise) {
      return json({ error: "Exercise not found." }, 404);
    }

    // Admin-configured limit; default 3 when the field is missing
    const maxHints =
      Number.isInteger(exercise.maxHints) && exercise.maxHints >= 0
        ? exercise.maxHints
        : 3;

    // 2) How many hints has this user already taken?
    const { data: history, error: historyError } = await supabase
      .from("hint_history")
      .select("hints")
      .eq("course_id", courseId)
      .eq("week_id", weekId)
      .eq("exercise_id", exerciseId)
      .maybeSingle();

    if (historyError) {
      return json(
        { error: "Could not load your hints: " + historyError.message },
        500
      );
    }

    const hints: string[] = Array.isArray(history?.hints) ? history.hints : [];

    if (hints.length >= maxHints) {
      return json({ error: "No hints left for this exercise." }, 409);
    }

    // 3) Ask the LLM for the next hint
    // (.trim() guards against stray spaces pasted into the secrets)
    const apiKey = (Deno.env.get("LLM_API_KEY") ?? "").trim();
    const baseUrl = (Deno.env.get("LLM_BASE_URL") ?? "https://api.openai.com/v1")
      .trim()
      .replace(/\/+$/, "");
    const model = (Deno.env.get("LLM_MODEL") ?? "gpt-4o-mini").trim();

    if (!apiKey) {
      return json(
        { error: "Hint service is not configured (missing LLM_API_KEY)." },
        500
      );
    }

    const hintNumber = hints.length + 1;

    const systemPrompt = [
      "You are a patient programming tutor helping a beginner solve Python exercises.",
      "Give ONE short hint (2-3 sentences) that nudges the student toward the next step.",
      "STRICT RULES:",
      "- Do NOT write code, code snippets, or pseudocode.",
      "- Do NOT name exact library methods or give exact syntax answers.",
      "- Explain the idea or approach in plain English only.",
      "- Base the hint on the student's current code: what is missing, what is wrong, or what to try next.",
      `- This is hint number ${hintNumber} of at most ${maxHints}; make it progress deeper, but NEVER reveal the full solution.`,
    ].join("\n");

    const userPrompt = [
      `Exercise title: ${exercise.title ?? exerciseId}`,
      "",
      "Problem description:",
      exercise.description ?? "(no description available)",
      "",
      "Student's current code:",
      "```python",
      code || "(empty)",
      "```",
      "",
      `This is hint request number ${hintNumber}.`,
    ].join("\n");

    let llmResponse: Response;

    try {
      llmResponse = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.4,
          max_tokens: 180,
        }),
      });
    } catch (fetchError) {
      console.error("LLM fetch failed", fetchError);
      const reason =
        fetchError instanceof Error ? fetchError.message : String(fetchError);
      return json(
        {
          error: `Could not reach the LLM API at ${baseUrl} (${reason}) — check the LLM_BASE_URL secret.`,
        },
        502
      );
    }

    if (!llmResponse.ok) {
      const errorText = await llmResponse.text();
      console.error("LLM error", llmResponse.status, errorText);
      return json(
        { error: `The hint service failed (LLM HTTP ${llmResponse.status}).` },
        502
      );
    }

    const llmData = (await llmResponse.json().catch(() => null)) as
      | { choices?: { message?: { content?: string } }[] }
      | null;

    if (!llmData) {
      return json(
        {
          error:
            "The LLM API returned a non-JSON response — check LLM_BASE_URL and LLM_MODEL.",
        },
        502
      );
    }

    const hint = String(llmData?.choices?.[0]?.message?.content ?? "").trim();

    if (!hint) {
      return json({ error: "The hint service returned an empty answer." }, 502);
    }

    // 4) Save the hint for this user (same RLS-protected table the client reads)
    const updatedHints = [...hints, hint];

    const { error: saveError } = await supabase.from("hint_history").upsert(
      {
        course_id: courseId,
        week_id: weekId,
        exercise_id: exerciseId,
        hints: updatedHints,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,course_id,week_id,exercise_id" }
    );

    if (saveError) {
      return json(
        { error: "Could not save the hint: " + saveError.message },
        500
      );
    }

    return json({
      hint,
      hints: updatedHints,
      hintsUsed: updatedHints.length,
      maxHints,
    });
  } catch (error) {
    console.error("hint function error", error);
    const detail = error instanceof Error ? error.message : String(error);
    return json(
      { error: `Unexpected error in hint function: ${detail}` },
      500
    );
  }
});
