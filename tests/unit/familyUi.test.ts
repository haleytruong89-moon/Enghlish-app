import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { familyCopy as c, home, learnerWithTrack } from "@/lib/copy/vi";
import type { FamilyCard } from "@/lib/family/card";
import type { LearnerSummary } from "@/lib/home/visible";

vi.mock("next/link", () => ({ default: (p: { href: string; children: React.ReactNode } & Record<string, unknown>) => createElement("a", { ...p, href: p.href }, p.children) }));
import { FamilyView, type FamilyEntry } from "@/components/family/FamilyView";
import { ProgressGlossary } from "@/components/family/ProgressGlossary";

const an: LearnerSummary = { id: "a1", alias: "An", trackId: "A", status: "active", isTest: false, color: "#2a6" };
const ng: LearnerSummary = { id: "n1", alias: "Nguyên", trackId: "B", status: "active", isTest: false, color: null };
const days = ["2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"];
const full: FamilyCard = {
  week: { count: 2, goal: 3, verdict: "on_track" },
  lastSend: { day: "2026-12-03", daysAgo: 0 },
  activity: days.map((day, i) => ({ day, sends: i === 6 ? 2 : 0 })),
  result: { now: 72, before: 65, diff: 7, sent: 6 },
  weakest: { key: "tense", pct: 40 },
  unit: { code: "U5", done: 4, total: 26 },
  child: { doing: 3, overdue: 1 },
  tutor: { need: 2, oldestDays: 5, sessions: 2, lastSession: "2026-12-01" },
};
const empty: FamilyCard = { week: null, lastSend: null, activity: null, result: null, weakest: null, unit: null, child: null, tutor: { need: null, oldestDays: null, sessions: null, lastSession: null } };
const render = (entries: FamilyEntry[]) => renderToStaticMarkup(createElement(FamilyView, { entries, todayIso: "2026-12-03" }));

describe("Cả nhà (Đợt 2, PL1)", () => {
  const h = render([{ learner: an, card: full, tagLabels: { tense: "Thì hiện tại hoàn thành" } }, { learner: ng, card: empty, tagLabels: {} }]);
  it("one card per child, the heading and the family line; each card links to that child's Hôm nay", () => {
    expect(h).toContain(c.title);
    expect(h).toContain(home.parentSummary(2));
    expect(h).toContain('data-testid="family-card-a1"');
    expect(h).toContain('data-testid="family-card-n1"');
    expect(h).toContain(learnerWithTrack("An", "A"));
    expect(h).toContain('href="/?learner=a1"');
    expect(h).toContain('href="/learners/n1/progress"');
  });
  it("what the parent wants first: the week, 7 days, results, who it waits on", () => {
    expect(h).toContain(c.week.count(2, 3));
    expect(h).toContain(c.week.verdict.on_track);
    expect(h).toContain(c.activity.last(0));
    expect(h).toContain(c.activity.dotLabel("T5 03/12", 2));
    expect(h).toContain(c.result.firstTry(72));
    expect(h).toContain(c.result.diff(7));
    expect(h).toContain(c.result.weakest("Thì hiện tại hoàn thành", 40));
    expect(h).toContain(c.result.unit("U5", 4, 26));
    expect(h).toContain(c.waiting.childLine(3, 1));
    expect(h).toContain(c.waiting.tutorNeed(2, 5));
    expect(h).toContain(c.waiting.sessions(2, "01/12"));
  });
  it("an unreadable part says so; never a made-up 0", () => {
    const card = h.slice(h.indexOf('data-testid="family-card-n1"'));
    expect(card).toContain(c.week.unknown);
    expect(card).toContain(c.activity.unknown);
    expect(card).toContain(c.result.unknown);
    expect(card).toContain(c.waiting.unknown);
    expect(card).not.toContain(c.activity.never);
    expect(card).not.toContain(c.week.count(0, null));
  });
  it("'never' and 'unreadable' last send say different things", () => {
    const never = render([{ learner: an, card: { ...full, activity: full.activity, lastSend: "never" }, tagLabels: {} }]);
    expect(never).toContain(c.activity.never);
    const unk = render([{ learner: an, card: { ...full, lastSend: null }, tagLabels: {} }]);
    expect(unk).toContain(c.activity.lastUnknown);
    expect(unk).not.toContain(c.activity.never);
  });
  it("no ranking, no comparing the two children", () => {
    for (const w of ["xếp hạng", "so với An", "so với Nguyên", "hơn em", "hạng"]) expect(h.toLowerCase()).not.toContain(w);
  });
  it("the glossary of Tiến bộ explains the words (PQ2)", () => {
    const g = renderToStaticMarkup(createElement(ProgressGlossary));
    for (const [term] of c.glossary.items) expect(g).toContain(term);
  });
});
