import { describe, expect, it } from "vitest";
import { weeklySummaryCopy as c } from "@/lib/copy/vi";
import type { ActivityFacts } from "@/lib/activity/shape";
import type { WorkScore } from "@/lib/results/score";
import type { SessionDay } from "@/lib/sessions/types";
import type { GoalRow } from "@/lib/student/goal";
import type { WeekFacts } from "@/lib/student/weekView";
import { buildWeekSummary } from "@/lib/weekly/summary";
import { summaryLines, weekText } from "@/lib/weekly/text";

const W = "2026-11-30";
const goal = (pieces: number): GoalRow => ({ id: "g", kind: "set", pieces, appliesFrom: W, respondsTo: null, byRole: "parent", createdAt: "2026-11-30T03:00:00Z" });
const facts = (goals: GoalRow[], works: { k: string; w: string }[]) => ({ goals, works } as unknown as WeekFacts);
const work = (submittedAt: string, correct: number, decided: number, tag = "tense", counted = true): WorkScore =>
  ({ submittedAt, counted, tally: { correct, decided, pending: 0 }, tags: [{ key: tag, tally: { correct, decided, pending: 0 } }] }) as unknown as WorkScore;
const lesson = (date: string, sessions = 1) => ({ date, sessions }) as SessionDay;

describe("week summary (Đợt 4, PL3)", () => {
  const activity: ActivityFacts = {
    done: [
      { src: "attempt", ref: "1", title: "a", kind: "app", submittedAt: "2026-11-30T03:00:00Z", first: true, offline: false, seenAt: "2026-12-01T03:00:00Z", retracted: false, replaced: false },
      { src: "attempt", ref: "2", title: "b", kind: "app", submittedAt: "2026-12-02T03:00:00Z", first: true, offline: false, seenAt: null, retracted: false, replaced: false },
      { src: "attempt", ref: "3", title: "c", kind: "app", submittedAt: "2026-12-03T03:00:00Z", first: true, offline: true, seenAt: "2026-12-03T04:00:00Z", retracted: false, replaced: false },
    ],
    drafts: [{ activityId: "d", title: "d", savedAt: "2026-12-04T03:00:00Z", hasText: false, total: 5, filled: 2 }],
  };
  const s = buildWeekSummary({
    week: W,
    facts: facts([goal(3)], [{ k: "a:1", w: W }, { k: "a:2", w: W }, { k: "a:3", w: W }]),
    activity,
    works: [work("2026-11-30T03:00:00Z", 3, 4), work("2026-12-02T03:00:00Z", 1, 4, "articles"), work("2026-11-20T03:00:00Z", 0, 10)],
    sessions: [lesson("2026-12-01"), lesson("2026-12-03", 2), lesson("2026-11-25")],
    need: 2,
    unit: "U5",
  });
  it("counts the week only (VN days), with the goal rule of the app", () => {
    expect(s.goal).toEqual({ count: 3, goal: 3, met: true });
    expect(s.activeDays).toBe(5); // 30/11, 02/12 sends + 04/12 draft + lessons 01/12, 03/12; the adult's entry on 03/12 is not a send of the child
    expect(s.firstTry).toEqual({ pct: 50, works: 2 });
    expect(s.weakest).toEqual({ key: "articles", pct: 25 });
    expect(s.seen).toBe(1); // the look at the adult's own entry is not counted
    expect(s.sessions).toBe(3);
  });
  it("lines: a label never shown as a code; unknown parts say so", () => {
    const lines = summaryLines(s, (k) => (k === "articles" ? "Mạo từ" : null));
    expect(lines).toContain(c.goal(3, 3, true));
    expect(lines).toContain(c.weakest("Mạo từ", 25));
    expect(lines).toContain(c.waitingNow(2));
    expect(summaryLines(s, () => null).some((l) => l.includes("articles"))).toBe(false);
    const unknown = buildWeekSummary({ week: W, facts: null, activity: null, works: null, sessions: null, need: null, unit: null });
    const u = summaryLines(unknown, () => null);
    expect(u).toContain(c.unknown(c.unknownWhat.goal));
    expect(u.every((l) => !/: 0\b/.test(l))).toBe(true);
  });
  it("the copied text: a title, then one block per child; no comparing words", () => {
    const t = weekText(c.range("30/11", "06/12"), [{ heading: "An · Track A", lines: ["x", "y"] }, { heading: "Nguyên · Track B", lines: ["z"] }]);
    expect(t.split("\n\n")).toHaveLength(3);
    expect(t).toContain("• x");
    expect(t.toLowerCase()).not.toMatch(/xếp hạng|so với|hơn em/);
  });
});
