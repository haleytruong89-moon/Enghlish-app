/**
 * Đợt 2 (audit 01/12, PL1 + D1): the parent's home "Cả nhà" — one card per child answering what the parent asked to see first (01/12):
 * tình trạng học tập, hoạt động học tập, kết quả, hiệu quả. Pure; every number reuses a measure the app already has (Tiến bộ › Tổng quan,
 * Bài tập tabs, mục tiêu tuần, buổi học). Unknown = null and the card says so, never a 0. No ranking, no comparing column: two separate cards.
 */
import { addDays, daysBetween, todayVn } from "@/lib/inquiries/dates";
import type { Overview } from "@/lib/results/overview";
import { ratio } from "@/lib/results/score";
import type { SessionDay } from "@/lib/sessions/types";
import type { WeekView } from "@/lib/student/weekView";

export const ACTIVITY_DAYS = 7;
export const SESSION_WINDOW = 14;

export type DayDot = { day: string; sends: number };
export type FamilyCard = {
  /** This week (Monday, VN): pieces counted for the weekly goal and the goal; null = unreadable. */
  week: { count: number; goal: number | null; verdict: Verdict } | null;
  /** The child's last own send (any kind) and how many days ago; null = never or unreadable (see `activity`). */
  lastSend: { day: string; daysAgo: number } | null;
  /** The last 7 VN days, oldest first; null = unreadable. */
  activity: DayDot[] | null;
  /** First-try right on app work, last 28 days vs the 28 before (Tiến bộ › Tổng quan); null = unreadable. */
  result: { now: number | null; before: number | null; diff: number | null; sent: number } | null;
  /** The weakest knowledge item with enough questions; null = none yet / unreadable. */
  weakest: { key: string; pct: number } | null;
  /** The book being followed: Unit now and how many done; null = none / unreadable. */
  unit: { code: string | null; done: number; total: number } | null;
  /** Waiting on the child: work being done (Bài tập › Con đang làm) and app tests past due with nothing sent. null = unreadable. */
  child: { doing: number; overdue: number | null } | null;
  /** Waiting on the tutor: work to check (Cần chấm), the oldest wait in days, sessions logged by the tutor in 14 days. Each part null = unreadable. */
  tutor: { need: number | null; oldestDays: number | null; sessions: number | null; lastSession: string | null };
};

export type FamilyFacts = {
  today: string;
  week: WeekView | null;
  /** ISO timestamps of the child's own sends (app work + paper / link), any order; null = unreadable. */
  sends: string[] | null;
  overview: Overview | null;
  /** Bài tập tab counts; null = unreadable. */
  assigned: { need: number; doing: number; done: number } | null;
  studioOverdue: number | null;
  sessions: SessionDay[] | null;
};

export function buildFamilyCard(f: FamilyFacts): FamilyCard {
  const days = Array.from({ length: ACTIVITY_DAYS }, (_, k) => addDays(f.today, k - (ACTIVITY_DAYS - 1)));
  const sendDays = f.sends ? f.sends.map((s) => todayVn(new Date(s))) : null;
  const last = sendDays && sendDays.length > 0 ? sendDays.reduce((a, b) => (a > b ? a : b)) : null;
  const o = f.overview;
  const weak = o?.weakest[0];
  const sessionDays = f.sessions ? f.sessions.filter((d) => d.sessions > 0) : null;
  const from = addDays(f.today, -(SESSION_WINDOW - 1));
  return {
    week: f.week ? { count: f.week.count, goal: f.week.goal, verdict: weekVerdict(f.week.count, f.week.goal, daysBetween(f.week.week, f.week.today) + 1) } : null,
    lastSend: last ? { day: last, daysAgo: daysBetween(last, f.today) } : null,
    activity: sendDays ? days.map((day) => ({ day, sends: sendDays.filter((d) => d === day).length })) : null,
    result: o ? { now: o.firstTry.now, before: o.firstTry.before, diff: o.firstTry.diff, sent: o.sent.now } : null,
    weakest: weak ? { key: weak.key, pct: Math.round((ratio(weak.tally) ?? 0) * 100) } : null,
    unit: o?.main ? { code: o.main.currentCode, done: o.main.done, total: o.main.total } : null,
    child: f.assigned ? { doing: f.assigned.doing, overdue: f.studioOverdue } : null,
    tutor: {
      need: f.assigned ? f.assigned.need : null,
      oldestDays: o ? o.waiting.oldestDays : null,
      sessions: sessionDays ? sessionDays.filter((d) => d.date >= from && d.date <= f.today).length : null,
      lastSession: sessionDays && sessionDays.length > 0 ? sessionDays.map((d) => d.date).reduce((a, b) => (a > b ? a : b)) : null,
    },
  };
}

/**
 * How the week stands against the agreed goal, from what is known (no guessing). "on_track" = at least the goal spread evenly over
 * Monday..today (weekday 1–7, VN); a goal met early stays "met". No goal agreed = "no_goal" (the card says so; never a made-up target).
 */
export type Verdict = "met" | "on_track" | "behind" | "no_goal";
export function weekVerdict(count: number, goal: number | null, weekday: number): Verdict {
  if (goal === null) return "no_goal";
  if (count >= goal) return "met";
  const day = Math.min(7, Math.max(1, weekday));
  return count >= Math.floor((goal * day) / 7) ? "on_track" : "behind";
}
