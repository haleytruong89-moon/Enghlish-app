import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ActionCards, cardText } from "@/components/results/ActionCards";
import { HandledList } from "@/components/results/HandledList";
import { parseResultTab, ResultsView } from "@/components/results/ResultsView";
import { StudioAssignedTable } from "@/components/studio/StudioAssignedTable";
import { fallbackLabels, offAppCopy, resultsCopy as c } from "@/lib/copy/vi";
import type { ActionCard } from "@/lib/results/actions";
import { byTag, byUnit, scoreWork, type ItemRow } from "@/lib/results/score";
import type { StudioAssignedRow } from "@/lib/studio/assigned";
import { OverviewView } from "@/components/results/OverviewView";
import { FirstTryChart } from "@/components/results/FirstTryChart";
import type { Overview } from "@/lib/results/overview";
import type { OffAppView } from "@/lib/offapp/view";
import { buildOverview } from "@/lib/results/overview";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {}, push: () => {} }) }));

const L = "f0000000-0000-4000-8000-00000000b001";
const grade: ActionCard = { key: "grade", kind: "grade", tone: "red", facts: { works: 3, pendingItems: 14, feedbackMissing: 5, oldestDays: 10, title: "Review 1" }, href: "/review/studio#studio-t3", evidenceAt: "2026-11-16T03:00:00Z" };
const practise: ActionCard = { key: "tag-dang-tu", kind: "practise", tone: "amber", facts: { tag: "dang-tu", correct: 15, decided: 40, percent: 38, works: 3 }, href: `/learners/${L}/assign`, evidenceAt: "2026-11-24T04:53:00Z" };

describe("Việc nên làm cards", () => {
  it("tutor: each card says why with its numbers and has one button; urgency is a word, not only a colour", () => {
    const h = renderToStaticMarkup(createElement(ActionCards, { learnerId: L, cards: [grade, practise], tagLabels: { "dang-tu": "Dạng từ" }, role: "tutor" }));
    expect(h).toContain(c.cards.grade.title(3, 10));
    expect(h).toContain("14 câu cần thầy/cô chấm · 5 bài chưa góp ý");
    expect(h).toContain(c.tone.red);
    expect(h).toContain('data-testid="action-button-grade"');
    expect(h).toContain('href="/review/studio#studio-t3"');
    expect(h).toContain("Cho con luyện thêm: Dạng từ");
    expect(h).toContain(`href="/learners/${L}/progress"`);
  });
  it("parent: the same cards, no buttons, a line saying they are the tutor's", () => {
    const h = renderToStaticMarkup(createElement(ActionCards, { learnerId: L, cards: [grade], tagLabels: {}, role: "parent" }));
    expect(h).toContain(c.parentNote);
    expect(h).not.toContain("action-button-");
  });
  it("buttons can be turned off (session page); unknown tag → the standard fallback word; unreadable → said", () => {
    expect(renderToStaticMarkup(createElement(ActionCards, { learnerId: L, cards: [grade], tagLabels: {}, role: "tutor", buttons: false }))).not.toContain("action-button-");
    expect(cardText(practise, {}).title).toBe(c.cards.practise.title(fallbackLabels.tag));
    expect(renderToStaticMarkup(createElement(ActionCards, { learnerId: L, cards: null, tagLabels: {}, role: "tutor" }))).toContain(c.actionsUnavailable);
  });
});

describe("Đã làm / Bỏ qua (PR-B)", () => {
  it("the tutor can mark every card but the grade card (it goes away once graded); the parent cannot", () => {
    const t = renderToStaticMarkup(createElement(ActionCards, { learnerId: L, cards: [grade, practise], tagLabels: {}, role: "tutor" }));
    expect(t).toContain('data-testid="card-decision-tag-dang-tu"');
    expect(t).not.toContain('data-testid="card-decision-grade"');
    expect(t).toContain(c.decide.done);
    expect(t).toContain(c.decide.skip);
    const p = renderToStaticMarkup(createElement(ActionCards, { learnerId: L, cards: [practise], tagLabels: {}, role: "parent" }));
    expect(p).not.toContain("card-decision-");
  });
  it("on the session page the link is gone but the marks stay; before 0043 there are no marks and the tutor is told once", () => {
    const s = renderToStaticMarkup(createElement(ActionCards, { learnerId: L, cards: [practise], tagLabels: {}, role: "tutor", buttons: false }));
    expect(s).not.toContain("action-button-");
    expect(s).toContain("card-decision-tag-dang-tu");
    const off = renderToStaticMarkup(createElement(ActionCards, { learnerId: L, cards: [practise], tagLabels: {}, role: "tutor", decisionsReady: false }));
    expect(off).not.toContain("card-decision-");
    expect(off).toContain(c.handled.unavailable);
  });
  it("Đã xử lý: what, who, how long after the work, the reason, and a card brought back by newer work", () => {
    const items = [
      { cardKey: "tag-dang-tu", kind: "practise" as const, label: "Cho con luyện thêm: Dạng từ", decision: "skipped" as const, reason: "đã chữa ngoài app", byRole: "tutor" as const, at: "2026-11-25T17:30:00Z", evidenceAt: "2026-11-22T03:00:00Z", afterDays: 3, reopened: true },
      { cardKey: "unit-U15", kind: "unit_review" as const, label: "Đề nghị con học kỹ lại U15", decision: "done" as const, reason: null, byRole: "tutor" as const, at: "2026-11-24T05:00:00Z", evidenceAt: "2026-11-24T04:53:00Z", afterDays: 0, reopened: false },
    ];
    const h = renderToStaticMarkup(createElement(HandledList, { items, ready: true }));
    expect(h).toContain("Cho con luyện thêm: Dạng từ");
    expect(h).toContain("26/11 · Thầy/cô bỏ qua · sau 3 ngày con nộp"); // 17:30 UTC = 00:30 the next day in Vietnam
    expect(h).toContain(c.handled.reason("đã chữa ngoài app"));
    expect(h).toContain('data-testid="handled-reopened"');
    expect(h).toContain("Thầy/cô đã làm · trong ngày con nộp");
    expect(renderToStaticMarkup(createElement(HandledList, { items: [], ready: true }))).toContain(c.handled.empty);
    expect(renderToStaticMarkup(createElement(HandledList, { items: [], ready: false }))).toContain(c.handled.unavailable);
  });
});

describe("Kết quả page views", () => {
  const items = (spec: string, part: string, tag: string): ItemRow[] => [...spec].map((ch, i) => ({ id: `q${i + 1}`, n: i + 1, part, tag, kind: "gap", state: ch === "1" ? "correct" : ch === "0" ? "incorrect" : "pending" }));
  const w = scoreWork({
    instanceId: "i1", activityId: "a1", title: "Unit 15 - A, B, C, E", units: ["U15"], submittedAt: "2026-11-24T04:53:00Z", attempts: 1, firstAttemptId: "t1", lastAttemptId: "t1",
    episodeId: "e1", feedbackGiven: false, feedbackReady: true, official: null, items: [...items("1111?", "A", "dang-tu"), ...items("0000", "E", "so-sanh")], partNames: new Map([["A", "Adjectives"], ["E", "Comparatives"]]),
  }, "2026-11-26");
  const props = { learnerId: L, works: [w], units: byUnit([w], 4), tags: byTag([w]), tagLabels: { "dang-tu": "Dạng từ" }, overview: buildOverview([w], byTag([w]), null, "2026-11-26", 0) };
  it("Tổng quan › every work on one line that folds out: provisional score, pending questions, each part, missing feedback", () => {
    const h = renderToStaticMarkup(createElement(ResultsView, { ...props, tab: "overview" }));
    expect(h).toMatch(/<li[^>]*data-testid="results-work-i1"[^>]*><details/);
    expect(h).toContain(c.provisional);
    expect(h).toContain(c.score(4, 8));
    expect(h).toContain(c.pending(1));
    expect(h).toContain("Comparatives");
    expect(h).toContain(c.feedbackMissing);
    expect(h).toContain('href="/review/e1"');
  });
  it("Theo Unit and Theo mục kiến thức", () => {
    expect(renderToStaticMarkup(createElement(ResultsView, { ...props, tab: "unit" }))).toContain('data-testid="results-unit-U15"');
    const t = renderToStaticMarkup(createElement(ResultsView, { ...props, tab: "tag" }));
    expect(t).toContain("Dạng từ");
    expect(t).toContain(fallbackLabels.tag); // so-sanh has no label in this map
  });
  it("tab parsing and the empty state", () => {
    expect([parseResultTab("unit"), parseResultTab("tag"), parseResultTab("x"), parseResultTab(undefined), parseResultTab("work")]).toEqual(["unit", "tag", "overview", "overview", "overview"]);
    expect(renderToStaticMarkup(createElement(ResultsView, { ...props, works: [], tab: "unit" }))).toContain(c.empty);
    expect(renderToStaticMarkup(createElement(ResultsView, { ...props, works: [], tab: "overview", overview: buildOverview([], [], null, "2026-11-26", 0) }))).toContain(c.empty);
  });
});

describe("Bài đã giao: provisional score", () => {
  const row = { instanceId: "i1", activityId: "a1", title: "Unit 15", items: 40, startOn: null, dueOn: "2026-11-24", assignedAt: "2026-11-22T00:00:00Z", status: "waiting", lateDays: null, removedReason: null, attempts: 1, lastAttemptId: "t1", lastSubmittedAt: "2026-11-24T04:53:00Z", episodeId: "e1", feedbackGiven: false, feedbackReady: true, units: [], firstResult: null } as StudioAssignedRow;
  it("shows 'tạm: đúng x/y · n câu chờ thầy/cô' only while there is no official result", () => {
    const scores = new Map([["i1", { correct: 16, decided: 39, pending: 1 }]]);
    expect(renderToStaticMarkup(createElement(StudioAssignedTable, { rows: [row], scores }))).toContain(c.provisionalLine(16, 39, 1));
    expect(renderToStaticMarkup(createElement(StudioAssignedTable, { rows: [{ ...row, firstResult: { correct: 7, total: 23 } }], scores }))).not.toContain("studio-assigned-provisional");
    // L1: with the child's id the submission opens "Xong một bài"; without it, the old review page.
    expect(renderToStaticMarkup(createElement(StudioAssignedTable, { rows: [row], learnerId: L }))).toContain(`href="/learners/${L}/finish/${row.lastAttemptId}"`);
    expect(renderToStaticMarkup(createElement(StudioAssignedTable, { rows: [row] }))).toContain(`href="/review/${row.episodeId}"`);
    expect(c.provisionalLine(0, 0, 8)).toBe("8 câu chờ thầy/cô chấm"); // never "đúng 0/0"
  });
});

const ov = (over: Partial<Overview> = {}): Overview => ({
  range: { key: "4w", start: "2026-10-30", prevStart: "2026-10-02" },
  sent: { now: 7, before: 3 }, firstTry: { now: 55, before: 49, diff: 6 }, waiting: { works: 5, oldestDays: 11 },
  main: { title: "Destination B2", currentCode: "U15", currentTitle: "Unit 15", done: 14, total: 26 },
  points: [{ instanceId: "i1", episodeId: "e1", title: "Unit 15 · Bài 1", unitKey: "U15", day: "2026-11-24", pct: 41, correct: 16, decided: 39 }, { instanceId: "i2", episodeId: null, title: "Unit 15 · Bài 2", unitKey: "U15", day: "2026-11-26", pct: 58, correct: 7, decided: 12 }],
  weakest: [{ key: "t1", tally: { correct: 5, decided: 12, pending: 0 }, works: 3, lastAt: "" }], strongest: [], ...over,
});

describe("Tiến bộ › Tổng quan (hướng B)", () => {
  const render = (o: Overview) => renderToStaticMarkup(createElement(OverviewView, { learnerId: "L1", overview: o, works: [], units: [], tagLabels: { t1: "Dạng từ" } }));
  it("four tiles with their words; the change in % points", () => {
    const h = render(ov());
    for (const id of ["tile-sent", "tile-firsttry", "tile-waiting", "tile-unit"]) expect(h).toContain(`data-testid="${id}"`);
    expect(h).toContain(c.overview.sentBeforeIn("4 tuần", 3));
    expect(h).toContain(c.overview.diffIn("4 tuần", 6));
    expect(h).toContain(c.overview.oldest(11));
    expect(h).toContain(c.overview.unitDone(14, 26));
    expect(h).toContain("Dạng từ");
  });
  it("unknown numbers show a dash, never 0", () => {
    const h = render(ov({ firstTry: { now: null, before: null, diff: null }, main: null, waiting: { works: null, oldestDays: null } }));
    expect(h).toContain(c.overview.unknown);
    for (const id of ["tile-firsttry", "tile-waiting", "tile-unit"]) expect(h).toMatch(new RegExp(`data-testid="${id}"[\\s\\S]*?>—<`));
    expect(h).not.toContain(c.percent(0));
    expect(h).not.toContain(c.overview.diffIn("4 tuần", 0));
  });
  it("the chart: one dot per work with an accessible label, the 50 / 80 lines labelled", () => {
    const h = renderToStaticMarkup(createElement(FirstTryChart, { points: ov().points }));
    expect(h).toContain('data-testid="chart-dot-i1"');
    expect(h).toMatch(/<a href="\/review\/e1"[^>]*data-testid="chart-dot-i1"/); // a dot with a work is a link to it
    expect(h).toMatch(/role="img"[^>]*tabindex="0"[^>]*data-testid="chart-dot-i2"|tabindex="0"[^>]*data-testid="chart-dot-i2"/);
    expect(h).toContain('data-testid="chart-live"');
    expect(h).toContain(c.overview.dotLabel("24/11", "Unit 15 · Bài 1", 41, 16, 39));
    expect(h).toContain(c.overview.bandLow);
    expect(h).toContain(c.overview.bandHigh);
  });
  it("no points: the empty line instead of an empty chart", () => {
    expect(renderToStaticMarkup(createElement(FirstTryChart, { points: [] }))).toContain(c.overview.chartEmpty);
  });
  it("old ?tab=work opens Tổng quan", () => {
    expect(parseResultTab("work")).toBe("overview");
  });
});

describe("PL4: the period and the paper / link / reading part of Tổng quan", () => {
  const render = (o: Overview, offApp?: OffAppView | null) =>
    renderToStaticMarkup(createElement(OverviewView, { learnerId: "L1", overview: o, works: [], units: [], tagLabels: { t1: "Dạng từ", r1: "Ý chính" }, offApp }));
  it("three period chips; the school year has no comparison line", () => {
    const h = render(ov({ range: { key: "year", start: "2026-09-01", prevStart: null }, sent: { now: 7, before: null }, firstTry: { now: 55, before: null, diff: null } }));
    expect(h).toContain('data-testid="range-4w"');
    expect(h).toContain('href="/learners/L1/progress?range=12w"');
    expect(h).toMatch(/aria-current="page"[^>]*data-testid="range-year"/);
    expect(h).toContain(c.overview.sentIn("năm học"));
    expect(h).not.toContain("trước đó");
  });
  it("the part of its own: sends, quick results (x/y), monthly reading; never in the % above", () => {
    const view: OffAppView = {
      sends: { child: 2, adult: 1 },
      results: [
        { id: "r", title: "Link U5", takenOn: "2026-12-01", correct: 8, total: 10, test: false, retry: false, hint: false, supersedes: null },
        { id: "h", title: "Link U6", takenOn: "2026-12-02", correct: 10, total: 10, test: false, retry: false, hint: true, supersedes: null },
      ],
      total: { correct: 8, total: 10, n: 1 },
      hinted: 1,
      reports: [{ id: "m", month: "2026-11-01", source: "TOMO", rows: [{ tag: "r1", questions: 30, pct: 72, thin: false }, { tag: "t1", questions: 2, pct: 100, thin: true }] }],
    };
    const h = render(ov(), view);
    expect(h).toContain(offAppCopy.sends(2, 1));
    expect(h).toContain(offAppCopy.resultLine("Link U5", "01/12", 8, 10));
    expect(h).toContain(offAppCopy.readingRow("Ý chính", 72, 30));
    expect(h).toContain(offAppCopy.readingThin("Dạng từ", 2)); // under the threshold: no %, same rule as Kỹ năng đọc
    expect(h).not.toContain("100%");
    expect(h).toContain(`Link U6 · đúng 10/10 câu · ${offAppCopy.hinted}`);
    expect(h).toContain(offAppCopy.hintedNote(1));
    expect(h).toContain(offAppCopy.note);
    expect(render(ov(), null)).toContain(offAppCopy.unavailable);
    expect(render(ov())).not.toContain('data-testid="overview-offapp"'); // not loaded on this page
  });
});

