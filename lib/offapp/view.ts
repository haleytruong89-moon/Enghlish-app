/**
 * PL4 (audit 01/12, parent chose 05/12): paper / link / reading work on Tiến bộ › Tổng quan, a part of its own. Pure. Kept apart from the
 * first-try rate of app work: a quick result is entered by an adult, a reading report is a monthly figure. Current rows only.
 */
import { todayVn } from "@/lib/inquiries/dates";

export type OffAppFacts = {
  /** Every send of the child (no date filter). */
  sends: { assignmentId: string; byChild: boolean; at: string }[];
  /** Every quick / framed result of the child that is not Studio work (no date filter: chains are resolved before the period). */
  results: { id: string; title: string; takenOn: string; correct: number; total: number; test: boolean; retry: boolean; hint: boolean; supersedes: string | null }[];
  reports: { id: string; month: string; source: string; rows: { tag: string; questions: number; pct: number }[]; supersedes: string | null }[];
  /** tutorwork_settings.reading_min_questions: fewer questions = "chưa đủ dữ liệu" (the same rule as Kỹ năng đọc). */
  minQuestions: number;
};
export type OffAppView = {
  /** Paper / link works the child sent (distinct works) and works an adult sent for the child (distinct, never sent by the child). */
  sends: { child: number; adult: number };
  results: OffAppFacts["results"];
  /** First attempts done without a hint only: support level is never mixed into a score. */
  total: { correct: number; total: number; n: number };
  /** First attempts done with a hint: listed, never in the total. */
  hinted: number;
  reports: { id: string; month: string; source: string; rows: { tag: string; questions: number; pct: number; thin: boolean }[] }[];
};

/** The current row of each chain: one that nothing supersedes. */
function current<T extends { id: string; supersedes: string | null }>(rows: T[]): T[] {
  const replaced = new Set(rows.map((r) => r.supersedes).filter((x): x is string => x !== null));
  return rows.filter((r) => !replaced.has(r.id));
}

export function buildOffApp(f: OffAppFacts, from: string, todayIso: string): OffAppView {
  const inRange = (d: string) => d >= from && d <= todayIso;
  const everByChild = new Set(f.sends.filter((s) => s.byChild).map((s) => s.assignmentId));
  const sends = f.sends.filter((s) => inRange(todayVn(new Date(s.at))));
  const child = new Set(sends.filter((s) => s.byChild).map((s) => s.assignmentId));
  const adult = new Set(sends.filter((s) => !s.byChild && !everByChild.has(s.assignmentId)).map((s) => s.assignmentId));
  const results = current(f.results).filter((r) => inRange(r.takenOn)).sort((a, b) => b.takenOn.localeCompare(a.takenOn) || a.title.localeCompare(b.title));
  // A monthly report counts when its month overlaps the period (its month may start before the first day).
  const reports = current(f.reports)
    .filter((r) => r.month.slice(0, 7) >= from.slice(0, 7) && r.month.slice(0, 7) <= todayIso.slice(0, 7))
    .sort((a, b) => b.month.localeCompare(a.month))
    .map((r) => ({ id: r.id, month: r.month, source: r.source, rows: r.rows.map((x) => ({ ...x, thin: x.questions < f.minQuestions })) }));
  const firsts = results.filter((r) => !r.retry && !r.hint);
  return {
    sends: { child: child.size, adult: adult.size },
    results,
    total: { correct: firsts.reduce((n, r) => n + r.correct, 0), total: firsts.reduce((n, r) => n + r.total, 0), n: firsts.length },
    hinted: results.filter((r) => !r.retry && r.hint).length,
    reports,
  };
}
