import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { OffAppFacts } from "./view";

/** The fallback when the setting is missing or malformed (the same default as eng_reading_skills, 0018). */
const READING_MIN_QUESTIONS = 4;

/**
 * PL4: the paper / link / reading work of one child. Call ONLY after the page gate (tutorwork:read) of that child (admin client).
 * Reads every row of the child, with no date filter: which row of a chain is current must be decided before the period is applied (a
 * correction may move the day out of the period), and "the child sent this work" holds across periods. buildOffApp applies the period.
 * Studio results (attempt_id set) are left out: they are app work, already in the first-try rate. Never throws: unreadable → null.
 */
export async function loadOffApp(learnerId: string): Promise<OffAppFacts | null> {
  try {
    const db = createAdminClient();
    const [subs, res, rep, min] = await Promise.all([
      db.from("submissions").select("assignment_id, submitted_by_role, created_at").eq("learner_id", learnerId)
        .returns<{ assignment_id: string; submitted_by_role: string; created_at: string }[]>(),
      db.from("results").select("id, title, taken_on, correct, total_items, source, attempt, used_hint, supersedes_id").eq("learner_id", learnerId).is("attempt_id", null)
        .returns<{ id: string; title: string; taken_on: string; correct: number; total_items: number; source: string; attempt: string; used_hint: boolean; supersedes_id: string | null }[]>(),
      db.from("reading_reports").select("id, month, source, rows, supersedes_id").eq("learner_id", learnerId)
        .returns<{ id: string; month: string; source: string; rows: unknown; supersedes_id: string | null }[]>(),
      db.from("tutorwork_settings").select("value").eq("key", "reading_min_questions").maybeSingle<{ value: unknown }>(),
    ]);
    if (subs.error || res.error || rep.error) return null;
    return {
      sends: (subs.data ?? []).map((r) => ({ assignmentId: r.assignment_id, byChild: r.submitted_by_role === "student", at: r.created_at })),
      results: (res.data ?? []).map((r) => ({
        id: r.id, title: r.title, takenOn: r.taken_on, correct: r.correct, total: r.total_items, test: r.source === "test", retry: r.attempt === "retry", hint: r.used_hint, supersedes: r.supersedes_id,
      })),
      reports: (rep.data ?? []).map((r) => ({ id: r.id, month: r.month, source: r.source, rows: parseRows(r.rows), supersedes: r.supersedes_id })),
      minQuestions: parseMin(min.error ? null : min.data?.value),
    };
  } catch {
    return null;
  }
}

function parseMin(v: unknown): number {
  const n = typeof v === "number" ? v : typeof v === "string" && /^\d{1,4}$/.test(v) ? Number(v) : NaN;
  return Number.isInteger(n) && n >= 0 ? n : READING_MIN_QUESTIONS;
}

function parseRows(raw: unknown): { tag: string; questions: number; pct: number }[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((x) => {
    const o = x as { tag_key?: unknown; questions?: unknown; correct_pct?: unknown };
    return typeof o.tag_key === "string" && typeof o.questions === "number" && typeof o.correct_pct === "number" ? [{ tag: o.tag_key, questions: o.questions, pct: o.correct_pct }] : [];
  });
}
