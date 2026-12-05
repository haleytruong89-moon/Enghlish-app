/**
 * Đợt 1 giai đoạn 1 (audit 01/12, CL2 + D3): "Tiến bộ của mình" on Hành trình — progress the child sees WITHOUT waiting for an adult to
 * confirm anything: the work the child sent each week (same count as the weekly goal, W4d) and the Units the child worked on lately (the
 * Unit events of the main book, set automatically when a work is sent — L2). Pure. Never a rate of right answers, never a score, never a
 * comparison with anyone (D3, CLAUDE.md). Clock = the database's `facts.now`.
 */
import type { UnitEvent } from "./achievements";
import { countsByWeek, weekResult } from "./streak";
import { addWeeks, weekStartVn, type IsoDate } from "./week";
import type { WeekFacts } from "./weekView";

/** This week and the 4 before: the week facts always hold at least the 28 days before this week's Monday (eng_week_facts_of). */
export const MY_WEEKS = 5;
export const UNIT_DAYS = 28;

export type MyWeek = { week: IsoDate; count: number; met: boolean; current: boolean };
export type MyUnit = { code: string; title: string | null; status: "in_progress" | "done"; at: string };
export type MyProgress = { weeks: MyWeek[]; total: number; best: number; units: MyUnit[] };

/** The newest event per Unit, kept when it is "đang học" / "đã xong" and happened in the last UNIT_DAYS days; newest first. */
function recentUnits(events: readonly UnitEvent[], nowIso: string, titleOf: (code: string) => string | null): MyUnit[] {
  const latest = new Map<string, UnitEvent>();
  for (const e of events) {
    const prev = latest.get(e.u);
    if (!prev || Date.parse(e.at) >= Date.parse(prev.at)) latest.set(e.u, e);
  }
  const from = Date.parse(nowIso) - UNIT_DAYS * 86_400_000;
  return [...latest.values()]
    .filter((e): e is UnitEvent & { s: "in_progress" | "done" } => (e.s === "in_progress" || e.s === "done") && Date.parse(e.at) >= from)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .map((e) => ({ code: e.u, title: titleOf(e.u), status: e.s, at: e.at }));
}

export function buildMyProgress(f: WeekFacts, titleOf: (code: string) => string | null = () => null): MyProgress {
  const thisWeek = weekStartVn(f.now);
  const counts = countsByWeek(f.works);
  const weeks = Array.from({ length: MY_WEEKS }, (_, k) => {
    const week = addWeeks(thisWeek, k - (MY_WEEKS - 1));
    const r = weekResult(f.goals, counts, week);
    return { week, count: r.count, met: r.met, current: week === thisWeek };
  });
  return {
    weeks,
    total: weeks.reduce((n, w) => n + w.count, 0),
    best: Math.max(0, ...weeks.map((w) => w.count)),
    units: recentUnits(f.unitEvents, f.now, titleOf),
  };
}
