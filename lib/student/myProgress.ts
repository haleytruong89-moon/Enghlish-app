/**
 * CL2 (audit 01/12, D3): "Tiến bộ của mình" on Hành trình — the child's own counts: the work sent each week (the same count as the weekly
 * goal, W4d: the child's sends, and a paper work an adult uploaded for the child in the week the adult chose) and the Units of the main book
 * the child is on or finished lately — read from the SAME merged statuses as the mountain (the app's automatic "Đang học", L2, included).
 * Pure. Never a rate of right answers, never a score, never a comparison with anyone (D3, CLAUDE.md). Clock = the database's `facts.now`.
 */
import type { JourneyNode } from "@/lib/journey/path";
import { countsByWeek, weekResult } from "./streak";
import { addWeeks, weekStartVn, type IsoDate } from "./week";
import type { WeekFacts } from "./weekView";

/** This week and the 4 before: the week facts always hold at least the 28 days before this week's Monday (eng_week_facts_of). */
export const MY_WEEKS = 5;
/** At most this many Unit chips (an adult tidying up many Units at once never floods the card). */
export const MY_UNITS_MAX = 6;

export type MyWeek = { week: IsoDate; count: number; met: boolean; current: boolean };
export type MyUnit = { code: string; title: string; status: "in_progress" | "done" };
export type MyProgress = { weeks: MyWeek[]; total: number; best: number; units: MyUnit[] };

/**
 * Units on the mountain that are "Đang học" now, then "Đã xong" with a done day inside the five weeks (newest first); skipped Units never.
 * Capped at MY_UNITS_MAX.
 */
function recentUnits(nodes: readonly JourneyNode[], from: IsoDate): MyUnit[] {
  const doing = nodes.filter((n) => n.status === "in_progress").sort((a, b) => b.ord - a.ord);
  const done = nodes
    .filter((n) => n.status === "done" && n.doneOn !== null && n.doneOn.slice(0, 10) >= from)
    .sort((a, b) => (b.doneOn ?? "").localeCompare(a.doneOn ?? "") || b.ord - a.ord);
  return [...doing, ...done].slice(0, MY_UNITS_MAX).map((n) => ({ code: n.code, title: n.title, status: n.status as "in_progress" | "done" }));
}

export function buildMyProgress(f: WeekFacts, nodes: readonly JourneyNode[] = []): MyProgress {
  const thisWeek = weekStartVn(f.now);
  const first = addWeeks(thisWeek, -(MY_WEEKS - 1));
  const counts = countsByWeek(f.works);
  const weeks = Array.from({ length: MY_WEEKS }, (_, k) => {
    const week = addWeeks(first, k);
    const r = weekResult(f.goals, counts, week);
    return { week, count: r.count, met: r.met, current: week === thisWeek };
  });
  return {
    weeks,
    total: weeks.reduce((n, w) => n + w.count, 0),
    best: Math.max(0, ...weeks.map((w) => w.count)),
    units: recentUnits(nodes, first),
  };
}
