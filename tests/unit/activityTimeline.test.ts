import { describe, expect, it } from "vitest";
import { parseActivityFacts, type ActivityFacts } from "@/lib/activity/shape";
import { buildTimeline } from "@/lib/activity/timeline";
import type { SessionDay } from "@/lib/sessions/types";

const done = (o: Partial<ActivityFacts["done"][number]>): ActivityFacts["done"][number] => ({
  src: "attempt", ref: Math.random().toString(36), title: "Unit 5 test", kind: "app", submittedAt: "2026-12-02T03:00:00Z", first: true, offline: false, seenAt: null, retracted: false, replaced: false, ...o,
});
const lesson = (date: string, o: Partial<SessionDay> = {}): SessionDay => ({
  date, sessions: 1, regular: true, makeup: false, makeupFor: [], sameDay: false, units: [{ code: "U5", title: null }], authors: ["tutor"], parentOnly: false, privateOnly: false, ...o,
});

describe("activity timeline (Đợt 4, PL2)", () => {
  const facts: ActivityFacts = {
    done: [
      done({ submittedAt: "2026-12-02T03:00:00Z", seenAt: "2026-12-03T02:00:00Z" }), // sent 02/12, seen 03/12
      done({ submittedAt: "2026-12-01T17:30:00Z", kind: "paper", src: "submission" }), // 02/12 00:30 VN
      done({ submittedAt: "2026-12-02T09:00:00Z", offline: true }), // an adult's entry: shown, not counted as the child's
      done({ submittedAt: "2026-11-01T03:00:00Z", seenAt: "2026-12-01T03:00:00Z" }), // only the look is in range
    ],
    drafts: [
      { activityId: "a1", title: "Unit 6", savedAt: "2026-12-03T05:00:00Z", hasText: false, total: 10, filled: 4 },
      { activityId: "a2", title: "Empty", savedAt: "2026-12-03T06:00:00Z", hasText: false, total: 10, filled: 0 },
    ],
  };
  const t = buildTimeline(facts, [lesson("2026-12-01"), lesson("2026-12-03", { sessions: 2, privateOnly: true }), lesson("2026-11-01")], "2026-11-20", "2026-12-03");
  it("days newest first; VN days; events newest first, the lesson after the timed events", () => {
    expect(t.days.map((d) => d.day)).toEqual(["2026-12-03", "2026-12-02", "2026-12-01"]);
    expect(t.days[0]!.events.map((e) => e.kind)).toEqual(["draft", "seen", "session"]);
    expect(t.days[1]!.events.map((e) => e.kind)).toEqual(["sent", "sent", "sent"]);
  });
  it("totals: the child's own sends, active days (sends + real drafts + counted lessons), looks, lessons as Buổi học counts them", () => {
    expect(t.totals).toEqual({ sent: 2, activeDays: 3, seen: 2, drafts: 1, sessions: 3 });
  });
  it("a look at work an adult entered is not counted; a replaced send stays on its own day", () => {
    const x = buildTimeline({ done: [done({ offline: true, seenAt: "2026-12-02T04:00:00Z" }), done({ replaced: true, src: "submission", kind: "paper", submittedAt: "2026-11-30T03:00:00Z" })], drafts: [] }, [], "2026-11-20", "2026-12-03");
    expect(x.totals).toMatchObject({ seen: 0, sent: 1, activeDays: 1 });
    expect(x.days.find((d) => d.day === "2026-11-30")!.events[0]).toMatchObject({ kind: "sent", replaced: true });
  });
  it("an empty draft is not work in progress; a private lesson never shows its Units", () => {
    expect(t.days[0]!.events.some((e) => e.kind === "draft" && e.title === "Empty")).toBe(false);
    const s = t.days[0]!.events.find((e) => e.kind === "session");
    expect(s).toMatchObject({ sessions: 2, units: [] });
  });
  it("unreadable activity: only the lessons, and unknown totals (never 0)", () => {
    const u = buildTimeline(null, [lesson("2026-12-01")], "2026-11-20", "2026-12-03");
    expect(u.days.map((d) => d.day)).toEqual(["2026-12-01"]);
    expect(u.totals).toEqual({ sent: null, activeDays: null, seen: null, drafts: null, sessions: 1 });
    expect(buildTimeline({ done: [], drafts: [] }, null, "2026-11-20", "2026-12-03").totals.activeDays).toBeNull(); // lessons unreadable → days unknown
    expect(buildTimeline(null, null, "2026-11-20", "2026-12-03").totals.sessions).toBeNull();
  });
  it("the parser drops a bad row and never guesses", () => {
    const p = parseActivityFacts({ done: [{ src: "attempt", ref: "r", title: null, kind: "app", submitted_at: "nope" }, { src: "submission", ref: "s", title: "x", kind: "link", submitted_at: "2026-12-01T00:00:00Z", first: null, used_hint: null, offline: null, seen_at: null, retracted: null }], drafts: [] });
    expect(p?.done).toHaveLength(1);
    expect(p?.done[0]).toMatchObject({ ref: "s", first: false, offline: false });
    expect(parseActivityFacts(null)).toBeNull();
    expect(parseActivityFacts({ done: [] })).toBeNull();
  });
});
