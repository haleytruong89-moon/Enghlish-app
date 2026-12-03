/**
 * Đợt 4 (audit 01/12, PL3 + D5): the week summary of one child — a page in the app with a "Sao chép" button for Zalo (no email: no third
 * party gets the child's data). Pure. Every number reuses a rule the app already has: the weekly goal (W4d / D40), the first try of app work
 * (Tiến bộ), lessons as Buổi học counts them (U18), the work waiting for an adult (Bài tập › Cần chấm). Unknown = null, never 0.
 */
import { todayVn } from "@/lib/inquiries/dates";
import { RESULT_RULES } from "@/lib/results/actions";
import { add, byTag, pct, ratio, type Tally, type WorkScore } from "@/lib/results/score";
import type { SessionDay } from "@/lib/sessions/types";
import { addDays, type IsoDate } from "@/lib/student/week";
import { countsByWeek, weekResult } from "@/lib/student/streak";
import type { WeekFacts } from "@/lib/student/weekView";
import type { ActivityFacts } from "@/lib/activity/shape";

export type WeekSummary = {
  goal: { count: number; goal: number | null; met: boolean } | null;
  /** VN days of the week with study: the child's own send, a saved draft, or a counted lesson (parent chose 03/12). */
  activeDays: number | null;
  firstTry: { pct: number | null; works: number } | null;
  weakest: { key: string; pct: number } | null;
  /** Sends of the child that an adult looked at for the first time this week. */
  seen: number | null;
  sessions: number | null;
  /** Now (not at the end of that week): work waiting for an adult. */
  waitingNow: number | null;
  unit: string | null;
};

export type WeekInput = {
  week: IsoDate;
  facts: WeekFacts | null;
  activity: ActivityFacts | null;
  works: readonly WorkScore[] | null;
  sessions: readonly SessionDay[] | null;
  need: number | null;
  unit: string | null;
};

const ZERO: Tally = { correct: 0, decided: 0, pending: 0 };
const dayOf = (iso: string) => todayVn(new Date(iso));

export function buildWeekSummary(i: WeekInput): WeekSummary {
  const end = addDays(i.week, 6);
  const inWeek = (d: string) => d >= i.week && d <= end;
  const r = i.facts ? weekResult(i.facts.goals, countsByWeek(i.facts.works), i.week) : null;
  const active = new Set<string>();
  for (const d of i.activity?.done ?? []) if (!d.offline && inWeek(dayOf(d.submittedAt))) active.add(dayOf(d.submittedAt));
  for (const d of i.activity?.drafts ?? []) if ((d.filled > 0 || d.hasText) && inWeek(dayOf(d.savedAt))) active.add(dayOf(d.savedAt));
  for (const l of i.sessions ?? []) if (l.sessions > 0 && inWeek(l.date)) active.add(l.date);
  const counted = (i.works ?? []).filter((w) => w.counted && inWeek(dayOf(w.submittedAt)));
  const judged = byTag(counted).filter((t) => t.tally.decided >= RESULT_RULES.minItems);
  const weak = [...judged].sort((a, b) => (ratio(a.tally) ?? 0) - (ratio(b.tally) ?? 0) || a.key.localeCompare(b.key)).find((t) => (ratio(t.tally) ?? 1) < RESULT_RULES.praiseFrom);
  return {
    goal: r ? { count: r.count, goal: r.goal, met: r.met } : null,
    activeDays: i.activity && i.sessions ? active.size : null,
    firstTry: i.works ? { pct: pct(counted.map((w) => w.tally).reduce(add, ZERO)), works: counted.length } : null,
    weakest: weak ? { key: weak.key, pct: Math.round((ratio(weak.tally) ?? 0) * 100) } : null,
    seen: i.activity ? i.activity.done.filter((d) => !d.offline && d.seenAt !== null && inWeek(dayOf(d.seenAt))).length : null,
    sessions: i.sessions ? i.sessions.filter((d) => inWeek(d.date)).reduce((n, d) => n + d.sessions, 0) : null,
    waitingNow: i.need,
    unit: i.unit,
  };
}

/**
 * The weeks the page offers: this week and the 4 before. Tied to eng_week_facts_of (0035 / 0048), which keeps the work of at least the
 * 28 days before this week's Monday: do not raise this without widening that read (else an old week would show "0 bài").
 */
export const WEEKS_BACK = 4;
