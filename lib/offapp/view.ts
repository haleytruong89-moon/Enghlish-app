/**
 * PL4 (audit 01/12, parent chose 05/12): paper / link / reading work on Tiến bộ › Tổng quan, a part of its own. Pure. Kept apart from the
 * first-try rate of app work: a quick result is entered by an adult, a reading report is a monthly figure. Current rows only.
 */
import { todayVn } from "@/lib/inquiries/dates";

export type OffAppFacts = {
  sends: { assignmentId: string; byChild: boolean; at: string }[];
  results: { id: string; title: string; takenOn: string; correct: number; total: number; test: boolean; retry: boolean; supersedes: string | null }[];
  reports: { id: string; month: string; source: string; rows: { tag: string; questions: number; pct: number }[]; supersedes: string | null }[];
};
export type OffAppView = {
  /** Paper / link works the child sent (distinct works) and works an adult sent for the child (distinct, not also sent by the child). */
  sends: { child: number; adult: number };
  results: OffAppFacts["results"];
  total: { correct: number; total: number; n: number };
  reports: OffAppFacts["reports"];
};

export function buildOffApp(f: OffAppFacts, from: string, todayIso: string): OffAppView {
  const inRange = (d: string) => d >= from && d <= todayIso;
  const sends = f.sends.filter((s) => inRange(todayVn(new Date(s.at))));
  const child = new Set(sends.filter((s) => s.byChild).map((s) => s.assignmentId));
  const adult = new Set(sends.filter((s) => !s.byChild && !child.has(s.assignmentId)).map((s) => s.assignmentId));
  // The current row of each chain: one that nothing supersedes.
  const replacedResults = new Set(f.results.map((r) => r.supersedes).filter((x): x is string => x !== null));
  const results = f.results.filter((r) => !replacedResults.has(r.id) && inRange(r.takenOn)).sort((a, b) => b.takenOn.localeCompare(a.takenOn) || a.title.localeCompare(b.title));
  const replacedReports = new Set(f.reports.map((r) => r.supersedes).filter((x): x is string => x !== null));
  const reports = f.reports.filter((r) => !replacedReports.has(r.id) && r.month.slice(0, 7) >= from.slice(0, 7)).sort((a, b) => b.month.localeCompare(a.month));
  const firsts = results.filter((r) => !r.retry);
  return {
    sends: { child: child.size, adult: adult.size },
    results,
    total: { correct: firsts.reduce((n, r) => n + r.correct, 0), total: firsts.reduce((n, r) => n + r.total, 0), n: firsts.length },
    reports,
  };
}
