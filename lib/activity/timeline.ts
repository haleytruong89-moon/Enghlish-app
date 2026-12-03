/**
 * "Ngày có học" = a day with the child's own send, a saved draft, or a counted lesson (parent chose 03/12).
 * Đợt 4 (audit 01/12, PL2): one child's activity day by day — work the child sent, work an adult looked at, work in progress (a saved draft),
 * lessons the tutor logged. Pure. Every time is bucketed by the Vietnam day. Nothing here is a score: a draft shows questions ANSWERED, never right.
 */
import { todayVn } from "@/lib/inquiries/dates";
import type { SessionDay } from "@/lib/sessions/types";
import type { ActivityFacts } from "./shape";

export type ActivityEvent =
  | { kind: "sent"; at: string; title: string | null; work: string; offline: boolean; first: boolean; retracted: boolean; replaced: boolean }
  | { kind: "seen"; at: string; title: string | null; work: string }
  | { kind: "draft"; at: string; title: string | null; filled: number; total: number }
  | { kind: "session"; at: null; sessions: number; units: string[]; parentOnly: boolean };
export type ActivityDay = { day: string; events: ActivityEvent[] };
export type ActivityTotals = { sent: number; activeDays: number; seen: number; drafts: number; sessions: number };

const dayOf = (iso: string) => todayVn(new Date(iso));
const inRange = (d: string, from: string, to: string) => d >= from && d <= to;

/** null facts = the activity read is unavailable (0049 not applied / fault): only the lessons are shown, the totals say what is unknown. */
export function buildTimeline(facts: ActivityFacts | null, sessions: readonly SessionDay[] | null, from: string, to: string): { days: ActivityDay[]; totals: { [K in keyof ActivityTotals]: number | null } } {
  const byDay = new Map<string, ActivityEvent[]>();
  const push = (day: string, e: ActivityEvent) => byDay.set(day, [...(byDay.get(day) ?? []), e]);
  let sent = 0;
  let seen = 0;
  let drafts = 0;
  const active = new Set<string>();
  for (const d of facts?.done ?? []) {
    const sd = dayOf(d.submittedAt);
    if (inRange(sd, from, to)) {
      push(sd, { kind: "sent", at: d.submittedAt, title: d.title, work: d.kind, offline: d.offline, first: d.first, retracted: d.retracted, replaced: d.replaced });
      if (!d.offline) {
        sent += 1;
        active.add(sd);
      }
    }
    // A look at work an adult entered themselves (a live entry is reviewed at once) is not news about the child's work.
    if (d.seenAt && !d.offline && inRange(dayOf(d.seenAt), from, to)) {
      push(dayOf(d.seenAt), { kind: "seen", at: d.seenAt, title: d.title, work: d.kind });
      seen += 1;
    }
  }
  for (const d of facts?.drafts ?? []) {
    const day = dayOf(d.savedAt);
    if (!inRange(day, from, to) || (d.filled === 0 && !d.hasText)) continue; // an empty draft is not work in progress
    push(day, { kind: "draft", at: d.savedAt, title: d.title, filled: d.filled, total: d.total });
    drafts += 1;
    active.add(day);
  }
  let lessons = 0;
  for (const s of sessions ?? []) {
    if (!inRange(s.date, from, to)) continue;
    // A private note never shows its Units (DOMAIN §5.6): only the day.
    push(s.date, { kind: "session", at: null, sessions: s.sessions, units: s.privateOnly ? [] : s.units.map((u) => u.code), parentOnly: s.parentOnly });
    lessons += s.sessions;
    if (s.sessions > 0) active.add(s.date); // a counted lesson is a day of study (parent chose 03/12)
  }
  const days = [...byDay.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([day, events]) => ({
      day,
      // newest first; the lesson of the day (no time) after the timed events
      events: [...events].sort((x, y) => (x.at === null ? 1 : y.at === null ? -1 : Date.parse(y.at) - Date.parse(x.at))),
    }));
  return {
    days,
    totals: {
      sent: facts ? sent : null,
      activeDays: facts && sessions ? active.size : null,
      seen: facts ? seen : null,
      drafts: facts ? drafts : null,
      sessions: sessions ? lessons : null,
    },
  };
}
