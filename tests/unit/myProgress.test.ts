import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MyProgressCard } from "@/components/student/journey/MyProgressCard";
import { myProgressCopy as c } from "@/lib/copy/vi";
import type { GoalRow } from "@/lib/student/goal";
import type { JourneyNode } from "@/lib/journey/path";
import { buildMyProgress } from "@/lib/student/myProgress";
import type { WeekFacts } from "@/lib/student/weekView";

const NOW = "2026-12-05T03:00:00Z"; // Saturday; this week starts Monday 30/11 (VN)
const facts = (o: Partial<WeekFacts> = {}): WeekFacts => ({
  now: NOW, range: { min: 2, max: 5 }, goals: [], firstWorkAt: null, writes: [], firstTopicAt: null, firstRevisionAt: null, unitEvents: [],
  works: [
    { k: "a:1", w: "2026-11-30" }, { k: "a:2", w: "2026-11-30" }, { k: "a:2", w: "2026-11-30" }, // the same work twice counts once
    { k: "s:1", w: "2026-11-16" },
    { k: "a:0", w: "2026-10-26" }, // older than 5 weeks: not shown
  ],
  ...o,
} as WeekFacts);
const goal = (pieces: number): GoalRow => ({ id: "g", kind: "set", pieces, appliesFrom: "2026-11-02", respondsTo: null, byRole: "parent", createdAt: "2026-11-02T03:00:00Z" });

describe("Tiến bộ của mình (CL2)", () => {
  it("five weeks, oldest first, this week last; counts as the weekly goal counts them", () => {
    const p = buildMyProgress(facts());
    expect(p.weeks.map((w) => [w.week, w.count, w.current])).toEqual([
      ["2026-11-02", 0, false], ["2026-11-09", 0, false], ["2026-11-16", 1, false], ["2026-11-23", 0, false], ["2026-11-30", 2, true],
    ]);
    expect(p.total).toBe(3);
    expect(p.best).toBe(2);
  });
  it("a week met against the goal of that week", () => {
    const p = buildMyProgress(facts({ goals: [goal(2)] }));
    expect(p.weeks.find((w) => w.week === "2026-11-30")?.met).toBe(true);
    expect(p.weeks.find((w) => w.week === "2026-11-16")?.met).toBe(false);
  });
  it("Units from the mountain's merged statuses: 'đang học' now (the app's automatic one included), then 'đã xong' in the five weeks; never skipped", () => {
    const node = (code: string, ord: number, status: JourneyNode["status"], doneOn: string | null = null) => ({ code, ord, title: `Unit ${ord}`, status, doneOn }) as JourneyNode;
    const p = buildMyProgress(facts(), [
      node("U1", 1, "done", "2026-10-01"), // done before the five weeks
      node("U4", 4, "done", "2026-11-20"),
      node("U5", 5, "in_progress"),
      node("U6", 6, "not_started"),
      node("U7", 7, "skipped"),
      node("U3", 3, "done", "2026-11-03"), // inside (the oldest week starts 02/11)
    ]);
    expect(p.units.map((u) => [u.code, u.status])).toEqual([["U5", "in_progress"], ["U4", "done"], ["U3", "done"]]);
    const many = buildMyProgress(facts(), Array.from({ length: 10 }, (_, i) => node(`U${i + 1}`, i + 1, "done", "2026-12-04")));
    expect(many.units).toHaveLength(6);
  });
  it("the card: every number inside data-count, dates in <time>, no %, no a/b outside counts", () => {
    const h = renderToStaticMarkup(createElement(MyProgressCard, { view: buildMyProgress(facts({ goals: [goal(2)] })) }));
    const outside = h.replace(/<[^>]*data-count="work"[^>]*>[^<]*<\/[^>]+>/g, "").replace(/<time[^>]*>[^<]*<\/time>/g, "").replace(/<[^>]+>/g, " ");
    expect(outside).not.toMatch(/\d/);
    expect(h).not.toContain("%<");
    expect(h).toContain(c.title);
    expect(h.toLowerCase()).not.toMatch(/điểm|đúng \d|sai \d|xếp hạng|so với/);
  });
  it("empty: the friendly lines", () => {
    const h = renderToStaticMarkup(createElement(MyProgressCard, { view: buildMyProgress(facts({ works: [] })) }));
    expect(h).toContain(c.empty);
    expect(h).toContain(c.unitsEmpty);
  });
});
