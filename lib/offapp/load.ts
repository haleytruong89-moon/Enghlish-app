import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { OffAppFacts } from "./view";

/**
 * PL4: the paper / link / reading work of one child from `from` (VN day) to today. Call ONLY after the page gate (tutorwork:read) of that
 * child (admin client). Current rows only (a superseded result / report is left out). Never throws: unreadable → null.
 */
export async function loadOffApp(learnerId: string, from: string): Promise<OffAppFacts | null> {
  try {
    const db = createAdminClient();
    const since = `${from}T00:00:00+07:00`;
    const [subs, res, rep] = await Promise.all([
      db.from("submissions").select("assignment_id, submitted_by_role, created_at").eq("learner_id", learnerId).gte("created_at", since)
        .returns<{ assignment_id: string; submitted_by_role: string; created_at: string }[]>(),
      db.from("results").select("id, title, taken_on, correct, total_items, source, attempt, supersedes_id, created_at").eq("learner_id", learnerId).gte("taken_on", from)
        .returns<{ id: string; title: string; taken_on: string; correct: number; total_items: number; source: string; attempt: string; supersedes_id: string | null; created_at: string }[]>(),
      db.from("reading_reports").select("id, month, source, rows, supersedes_id, recorded_at").eq("learner_id", learnerId).gte("month", `${from.slice(0, 7)}-01`)
        .returns<{ id: string; month: string; source: string; rows: unknown; supersedes_id: string | null; recorded_at: string }[]>(),
    ]);
    if (subs.error || res.error || rep.error) return null;
    return {
      sends: (subs.data ?? []).map((r) => ({ assignmentId: r.assignment_id, byChild: r.submitted_by_role === "student", at: r.created_at })),
      results: (res.data ?? []).map((r) => ({ id: r.id, title: r.title, takenOn: r.taken_on, correct: r.correct, total: r.total_items, test: r.source === "test", retry: r.attempt === "retry", supersedes: r.supersedes_id })),
      reports: (rep.data ?? []).map((r) => ({ id: r.id, month: r.month, source: r.source, rows: parseRows(r.rows), supersedes: r.supersedes_id })),
    };
  } catch {
    return null;
  }
}

function parseRows(raw: unknown): { tag: string; questions: number; pct: number }[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((x) => {
    const o = x as { tag_key?: unknown; questions?: unknown; correct_pct?: unknown };
    return typeof o.tag_key === "string" && typeof o.questions === "number" && typeof o.correct_pct === "number" ? [{ tag: o.tag_key, questions: o.questions, pct: o.correct_pct }] : [];
  });
}
