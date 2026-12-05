/**
 * Tiến bộ › Tổng quan (hướng B, 26/11): four numbers, the first-try chart, the weakest / strongest knowledge items. Pure, adults only.
 * Same measure as the rest of Kết quả: counted works (first attempts) only; a % needs at least one decided question; unknown = null.
 * "4 tuần" = the 28 Vietnam days up to today, compared with the 28 days before.
 */
import { addDays, todayVn } from "@/lib/inquiries/dates";
import { RESULT_RULES } from "./actions";
import { add, pct, ratio, type TagAgg, type Tally, type WorkScore } from "./score";

export type MainUnits = { title: string; currentCode: string | null; currentTitle: string | null; done: number; total: number };
export const OVERVIEW_DAYS = 28;
export const CHART_MAX = 20;
export type ChartPoint = { instanceId: string; episodeId: string | null; title: string; unitKey: string | null; day: string; pct: number; correct: number; decided: number };
/**
 * PL4 (audit 01/12): the period of Tổng quan. 4w / 12w compare with the same length just before; "year" = the school year from 01/09
 * (parent chose 05/12), no comparison. Vietnam days.
 */
export type RangeKey = "4w" | "12w" | "year";
export type OverviewRange = { key: RangeKey; start: string; prevStart: string | null };
export const RANGE_KEYS: readonly RangeKey[] = ["4w", "12w", "year"];
export function parseRange(raw: string | null | undefined): RangeKey {
  return raw === "12w" || raw === "year" ? raw : "4w";
}
/** 01/09 of the school year that contains `todayIso` (September to August). */
export function schoolYearStart(todayIso: string): string {
  const [y, m] = [Number(todayIso.slice(0, 4)), Number(todayIso.slice(5, 7))];
  return `${m >= 9 ? y : y - 1}-09-01`;
}
export function overviewRange(key: RangeKey, todayIso: string): OverviewRange {
  if (key === "year") return { key, start: schoolYearStart(todayIso), prevStart: null };
  const days = key === "12w" ? 84 : OVERVIEW_DAYS;
  return { key, start: addDays(todayIso, -(days - 1)), prevStart: addDays(todayIso, -(2 * days - 1)) };
}

export type Overview = {
  range: OverviewRange;
  /** before = the same length just before (null for the school year). */
  sent: { now: number; before: number | null };
  firstTry: { now: number | null; before: number | null; diff: number | null };
  /** works = the "Cần chấm" tab of Bài tập (same number as the Chấm bài button; null = unreadable); oldestDays = the oldest app work waiting. */
  waiting: { works: number | null; oldestDays: number | null };
  main: MainUnits | null;
  points: ChartPoint[];
  weakest: TagAgg[];
  strongest: TagAgg[];
};

const ZERO: Tally = { correct: 0, decided: 0, pending: 0 };
const dayOf = (iso: string) => todayVn(new Date(iso));

/** The counted works (first attempts) sent in the range. The page uses it for the knowledge items of the same period. */
export function worksInRange(works: readonly WorkScore[], range: OverviewRange, todayIso: string): WorkScore[] {
  return works.filter((w) => w.counted && dayOf(w.submittedAt) >= range.start && dayOf(w.submittedAt) <= todayIso);
}

export function buildOverview(works: readonly WorkScore[], tags: readonly TagAgg[], main: MainUnits | null, todayIso: string, need: number | null, range: OverviewRange = overviewRange("4w", todayIso)): Overview {
  const counted = works.filter((w) => w.counted);
  const inNow = worksInRange(works, range, todayIso);
  const inBefore = range.prevStart === null ? null : counted.filter((w) => dayOf(w.submittedAt) >= (range.prevStart as string) && dayOf(w.submittedAt) < range.start);
  const now = pct(inNow.map((w) => w.tally).reduce(add, ZERO));
  const before = inBefore === null ? null : pct(inBefore.map((w) => w.tally).reduce(add, ZERO));
  const waitingWorks = works.filter((w) => w.needsAdult);
  const points = counted
    .filter((w) => w.tally.decided > 0)
    .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt) || a.instanceId.localeCompare(b.instanceId))
    .slice(-CHART_MAX)
    .map((w): ChartPoint => ({ instanceId: w.instanceId, episodeId: w.episodeId, title: w.title, unitKey: w.unitKey, day: dayOf(w.submittedAt), pct: pct(w.tally) ?? 0, correct: w.tally.correct, decided: w.tally.decided }));
  const judged = tags.filter((t) => t.tally.decided >= RESULT_RULES.minItems);
  const asc = [...judged].sort((a, b) => (ratio(a.tally) ?? 0) - (ratio(b.tally) ?? 0) || a.key.localeCompare(b.key));
  const weakest = asc.filter((t) => (ratio(t.tally) ?? 1) < RESULT_RULES.praiseFrom).slice(0, 3);
  const strongest = [...asc].reverse().filter((t) => !weakest.includes(t) && (ratio(t.tally) ?? 0) >= RESULT_RULES.praiseFrom).slice(0, 3);
  return {
    range,
    sent: { now: inNow.length, before: inBefore === null ? null : inBefore.length },
    firstTry: { now, before, diff: now !== null && before !== null ? now - before : null },
    waiting: { works: need, oldestDays: waitingWorks.length ? Math.max(...waitingWorks.map((w) => w.waitingDays)) : null },
    main,
    points,
    weakest,
    strongest,
  };
}
