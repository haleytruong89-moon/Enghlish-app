import "server-only";
import { buildBoard } from "@/lib/assigned/board";
import { overdueFacts } from "@/lib/assigned/duplicates";
import type { LearnerSummary } from "@/lib/home/visible";
import { addDays } from "@/lib/inquiries/dates";
import { loadAssignments } from "@/lib/practice/load";
import { isOverdue } from "@/lib/practice/overdue";
import { loadResults } from "@/lib/results/load";
import { buildOverview, overviewRange, worksInRange } from "@/lib/results/overview";
import { byTag } from "@/lib/results/score";
import { sessionDays } from "@/lib/sessions/count";
import { loadSessionFacts } from "@/lib/sessions/load";
import { loadStudioAssigned } from "@/lib/studio/assignedLoad";
import { loadWeekFactsResult } from "@/lib/student/weekLoad";
import { buildWeekView } from "@/lib/student/weekView";
import { createAdminClient } from "@/lib/supabase/admin";
import { ACTIVITY_DAYS, buildFamilyCard, type FamilyCard } from "./card";

async function settle<T>(p: Promise<T | null>): Promise<T | null> {
  try {
    return await p;
  } catch {
    return null;
  }
}

/**
 * The child's OWN sends of the last days (from the start of the VN day ACTIVITY_DAYS-1 days ago): app work the child sent
 * (provenance in_app / pasted — not a tutor's import or live entry) and paper / link work the child sent (not an adult sending for them).
 * Call ONLY after the page gate of that child (admin client). Throws on a read error.
 */
export async function loadRecentSends(learnerId: string, today: string): Promise<string[]> {
  const since = `${addDays(today, -(ACTIVITY_DAYS - 1))}T00:00:00+07:00`;
  const db = createAdminClient();
  const [a, s] = await Promise.all([
    db.from("attempts").select("submitted_at").eq("learner_id", learnerId).in("provenance", ["in_app", "pasted"]).gte("submitted_at", since).returns<{ submitted_at: string }[]>(),
    db.from("submissions").select("created_at").eq("learner_id", learnerId).eq("submitted_by_role", "student").gte("created_at", since).returns<{ created_at: string }[]>(),
  ]);
  if (a.error || s.error) throw new Error("recent sends unreadable");
  return [...(a.data ?? []).map((r) => r.submitted_at), ...(s.data ?? []).map((r) => r.created_at)];
}

/**
 * The last own send ever (for "lần nộp gần nhất" when the 7 days are empty); "never" = none yet. Same rules and gate as loadRecentSends.
 */
export async function loadLastSend(learnerId: string): Promise<string | "never"> {
  const db = createAdminClient();
  const [a, s] = await Promise.all([
    db.from("attempts").select("submitted_at").eq("learner_id", learnerId).in("provenance", ["in_app", "pasted"]).order("submitted_at", { ascending: false }).limit(1).returns<{ submitted_at: string }[]>(),
    db.from("submissions").select("created_at").eq("learner_id", learnerId).eq("submitted_by_role", "student").order("created_at", { ascending: false }).limit(1).returns<{ created_at: string }[]>(),
  ]);
  if (a.error || s.error) throw new Error("last send unreadable");
  const all = [a.data?.[0]?.submitted_at, s.data?.[0]?.created_at].filter((x): x is string => typeof x === "string");
  return all.length === 0 ? "never" : all.reduce((x, y) => (Date.parse(x) > Date.parse(y) ? x : y));
}

/**
 * One card of "Cả nhà". Call ONLY after the page gate of that child (admin-client loaders). Never throws: an unreadable part is null.
 * Lighter than the desk: the assignments are read directly (not the whole loadToday), the tag labels are read once by the page.
 */
export async function loadFamilyCard(learner: LearnerSummary, today: string): Promise<FamilyCard> {
  const [week, studio, practice, facts, recent, last] = await Promise.all([
    settle(loadWeekFactsResult(learner.id)),
    settle(loadStudioAssigned(learner.id, today)),
    settle(loadAssignments(learner.id, { units: false })),
    settle(loadSessionFacts(learner.id)),
    settle(loadRecentSends(learner.id, today)),
    settle<string | "never">(loadLastSend(learner.id)),
  ]);
  const board = studio && practice ? buildBoard(studio, practice, today) : null;
  const results = studio ? await settle(loadResults(learner.id, today, studio)) : null;
  return buildFamilyCard({
    today,
    week: week && week.kind === "ok" ? buildWeekView(week.facts) : null,
    sends: recent,
    last,
    overview: results ? buildOverview(results.works, byTag(worksInRange(results.works, overviewRange("4w", today), today)), results.main, today, board?.counts.need ?? null) : null,
    assigned: board ? board.counts : null,
    overdue: board && studio ? overdueFacts(studio).overdue + board.practice.doing.filter((a) => isOverdue(a, today)).length : null,
    sessions: facts ? sessionDays(facts.notes, [], () => null, facts.marks) : null,
  });
}
