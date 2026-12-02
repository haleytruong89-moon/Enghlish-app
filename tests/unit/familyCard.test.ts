import { describe, expect, it } from "vitest";
import { buildFamilyCard, weekVerdict, type FamilyFacts } from "@/lib/family/card";
import type { Overview } from "@/lib/results/overview";
import type { SessionDay } from "@/lib/sessions/types";
import type { WeekView } from "@/lib/student/weekView";

const TODAY = "2026-12-03"; // a Thursday
const week = (count: number, goal: number | null) => ({ today: TODAY, week: "2026-11-30", count, goal }) as unknown as WeekView;
const overview = (over: Partial<Overview> = {}): Overview => ({
  sent: { now: 6, before: 4 },
  firstTry: { now: 72, before: 65, diff: 7 },
  waiting: { works: 2, oldestDays: 5 },
  main: { title: "Destination B2", currentCode: "U5", currentTitle: null, done: 4, total: 26 },
  points: [],
  weakest: [{ key: "tense", tally: { correct: 2, decided: 5, pending: 0 }, works: 2, lastAt: "2026-12-01" }],
  strongest: [],
  ...over,
});
const day = (date: string, sessions: number) => ({ date, sessions }) as SessionDay;
const facts = (over: Partial<FamilyFacts> = {}): FamilyFacts => ({
  today: TODAY,
  week: week(2, 3),
  sends: ["2026-12-03T02:00:00Z", "2026-12-03T09:00:00Z", "2026-11-29T17:30:00Z"], // 29/11 17:30 UTC = 30/11 00:30 VN
  overview: overview(),
  assigned: { need: 2, doing: 3, done: 10 },
  studioOverdue: 1,
  sessions: [day("2026-11-10", 1), day("2026-11-25", 1), day("2026-12-01", 2), day("2026-12-02", 0)],
  ...over,
});

describe("buildFamilyCard (Đợt 2, PL1)", () => {
  it("the 7 VN days, oldest first, with the child's sends per day", () => {
    const c = buildFamilyCard(facts());
    expect(c.activity?.map((d) => d.day)).toEqual(["2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"]);
    expect(c.activity?.map((d) => d.sends)).toEqual([0, 0, 0, 1, 0, 0, 2]);
    expect(c.lastSend).toEqual({ day: TODAY, daysAgo: 0 });
  });
  it("an old last send (outside the 7 days) gives the days ago, no dot", () => {
    const c = buildFamilyCard(facts({ sends: ["2026-11-20T03:00:00Z"] }));
    expect(c.activity?.every((d) => d.sends === 0)).toBe(true);
    expect(c.lastSend).toEqual({ day: "2026-11-20", daysAgo: 13 });
  });
  it("never sent: lastSend null, the strip still shows; unreadable: null (never a 0)", () => {
    expect(buildFamilyCard(facts({ sends: [] }))).toMatchObject({ lastSend: null });
    expect(buildFamilyCard(facts({ sends: [] })).activity).toHaveLength(7);
    expect(buildFamilyCard(facts({ sends: null }))).toMatchObject({ lastSend: null, activity: null });
  });
  it("results, weakest item and Unit come from Tiến bộ › Tổng quan", () => {
    const c = buildFamilyCard(facts());
    expect(c.result).toEqual({ now: 72, before: 65, diff: 7, sent: 6 });
    expect(c.weakest).toEqual({ key: "tense", pct: 40 });
    expect(c.unit).toEqual({ code: "U5", done: 4, total: 26 });
    const none = buildFamilyCard(facts({ overview: overview({ weakest: [], main: null }) }));
    expect(none.weakest).toBeNull();
    expect(none.unit).toBeNull();
    expect(buildFamilyCard(facts({ overview: null }))).toMatchObject({ result: null, weakest: null, unit: null });
  });
  it("who the work waits on: the child (doing, overdue) and the tutor (need, oldest, sessions in 14 days)", () => {
    const c = buildFamilyCard(facts());
    expect(c.child).toEqual({ doing: 3, overdue: 1 });
    // 10/11 is outside 14 days; 02/12 is a parent-only day (0 sessions): not counted, not "last".
    expect(c.tutor).toEqual({ need: 2, oldestDays: 5, sessions: 2, lastSession: "2026-12-01" });
    const unread = buildFamilyCard(facts({ assigned: null, sessions: null, overview: null }));
    expect(unread.child).toBeNull();
    expect(unread.tutor).toEqual({ need: null, oldestDays: null, sessions: null, lastSession: null });
  });
  it("the week: count / goal and its verdict (Thursday = day 4)", () => {
    expect(buildFamilyCard(facts()).week).toEqual({ count: 2, goal: 3, verdict: "on_track" });
    expect(buildFamilyCard(facts({ week: week(0, 3) })).week?.verdict).toBe("behind");
    expect(buildFamilyCard(facts({ week: week(1, null) })).week?.verdict).toBe("no_goal");
    expect(buildFamilyCard(facts({ week: null })).week).toBeNull();
  });
});

describe("weekVerdict", () => {
  it("met once the goal is reached, whatever the day", () => {
    expect(weekVerdict(3, 3, 1)).toBe("met");
    expect(weekVerdict(4, 3, 7)).toBe("met");
  });
  it("on track = at least the goal spread over Monday..today", () => {
    expect(weekVerdict(0, 3, 1)).toBe("on_track"); // floor(3·1/7) = 0
    expect(weekVerdict(0, 3, 3)).toBe("behind"); // floor(3·3/7) = 1
    expect(weekVerdict(1, 3, 3)).toBe("on_track");
  });
  it("Sunday needs the whole goal; out-of-range days are clamped; no goal = no_goal", () => {
    expect(weekVerdict(2, 3, 7)).toBe("behind");
    expect(weekVerdict(2, 3, 9)).toBe("behind");
    expect(weekVerdict(0, 3, 0)).toBe("on_track");
    expect(weekVerdict(5, null, 4)).toBe("no_goal");
  });
});
