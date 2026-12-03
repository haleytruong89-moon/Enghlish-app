import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { activityCopy as c } from "@/lib/copy/vi";

vi.mock("next/link", () => ({ default: (p: { href: string; children: React.ReactNode } & Record<string, unknown>) => createElement("a", { ...p, href: p.href }, p.children) }));
import { ActivityView } from "@/components/activity/ActivityView";
import { WeekSummaryView } from "@/components/weekly/WeekSummaryView";

describe("Hoạt động view (Đợt 4, PL2)", () => {
  const days = [{ day: "2026-12-02", events: [
    { kind: "sent" as const, at: "2026-12-02T03:05:00Z", title: "Unit 5", work: "app", offline: false, first: false, retracted: false, replaced: false },
    { kind: "draft" as const, at: "2026-12-02T02:00:00Z", title: null, filled: 4, total: 10 },
    { kind: "session" as const, at: null, sessions: 1, units: ["U5"], parentOnly: false },
  ] }];
  const h = renderToStaticMarkup(createElement(ActivityView, { days, totals: { sent: 1, activeDays: 1, seen: 0, drafts: 1, sessions: 1 }, span: 14, rangeLabel: "19/11 – 02/12", olderHref: "/x?to=2026-11-18", newerHref: null, unavailable: false }));
  it("one line per event, VN clock, words from vi.ts", () => {
    expect(h).toContain(`${c.sent("Unit 5", c.work("app"))} · ${c.sentAgain}`);
    expect(h).toContain("10:05");
    expect(h).toContain(c.draft(c.untitled, 4, 10));
    expect(h).toContain(c.sessionUnits("U5"));
    expect(h).toContain(c.totals.activeDays(1, 14));
    expect(h).not.toContain('data-testid="activity-newer"');
  });
  it("unknown totals and an unavailable read say so", () => {
    const u = renderToStaticMarkup(createElement(ActivityView, { days: [], totals: { sent: null, activeDays: null, seen: null, drafts: null, sessions: 0 }, span: 14, rangeLabel: "x", olderHref: "/x", newerHref: "/y", unavailable: true }));
    expect(u).toContain(c.unavailable);
    expect(u).toContain(c.totals.unknown);
    expect(u).toContain(c.empty);
  });
});

describe("Tổng kết tuần view", () => {
  it("one block per child, the same lines, no ranking", () => {
    const h = renderToStaticMarkup(createElement(WeekSummaryView, { range: "Tuần 30/11 – 06/12", running: true, blocks: [{ id: "a", alias: "An", heading: "An · Track A", color: null, lines: ["L1"], text: "TA" }, { id: "n", alias: "Nguyên", heading: "Nguyên · Track B", color: "#123456", lines: ["L2"], text: "TN" }], allText: "T", olderHref: "/week?w=2026-11-23", newerHref: null }));
    expect(h).toContain('data-testid="week-block-a"');
    expect(h).toContain('data-testid="week-block-n"');
    expect(h).toContain("• L1");
    expect(h).toContain('data-testid="week-running"');
    expect(h).toContain('data-testid="week-a-copy"');
    expect(h).toContain('data-testid="week-n-copy"');
    expect(h).toContain('data-testid="week-all-copy"');
    expect(h.toLowerCase()).not.toMatch(/xếp hạng|hạng \d/);
  });
});
