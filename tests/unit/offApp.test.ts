import { describe, expect, it } from "vitest";
import { buildOffApp, type OffAppFacts } from "@/lib/offapp/view";
import { overviewRange, parseRange, schoolYearStart } from "@/lib/results/overview";

describe("PL4 periods", () => {
  it("4 / 12 weeks compare with the period before; the school year starts 01/09 and has none", () => {
    expect(overviewRange("4w", "2026-12-05")).toEqual({ key: "4w", start: "2026-11-08", prevStart: "2026-10-11" });
    expect(overviewRange("12w", "2026-12-05")).toEqual({ key: "12w", start: "2026-09-13", prevStart: "2026-06-21" });
    expect(overviewRange("year", "2026-12-05")).toEqual({ key: "year", start: "2026-09-01", prevStart: null });
    expect(schoolYearStart("2027-03-10")).toBe("2026-09-01");
    expect(schoolYearStart("2026-09-01")).toBe("2026-09-01");
    expect(schoolYearStart("2026-08-31")).toBe("2025-09-01");
    expect(parseRange("nope")).toBe("4w");
    expect(parseRange(undefined)).toBe("4w");
  });
});

describe("PL4 paper / link / reading part", () => {
  const f: OffAppFacts = {
    sends: [
      { assignmentId: "a1", byChild: true, at: "2026-12-01T03:00:00Z" },
      { assignmentId: "a1", byChild: true, at: "2026-12-02T03:00:00Z" }, // a resend: the same work
      { assignmentId: "a1", byChild: false, at: "2026-12-03T03:00:00Z" }, // an adult re-uploads it: not a second work
      { assignmentId: "a2", byChild: false, at: "2026-12-03T03:00:00Z" },
      { assignmentId: "a3", byChild: true, at: "2026-10-01T03:00:00Z" }, // before the period
      { assignmentId: "a3", byChild: false, at: "2026-12-04T03:00:00Z" }, // an adult re-uploads a work the child sent earlier: not "sent for"
    ],
    minQuestions: 4,
    results: [
      { id: "r1", title: "Link A", takenOn: "2026-12-01", correct: 5, total: 10, test: false, retry: false, hint: false, supersedes: null },
      { id: "r2", title: "Link A", takenOn: "2026-12-01", correct: 6, total: 10, test: false, retry: false, hint: false, supersedes: "r1" }, // a correction
      { id: "r3", title: "Link B", takenOn: "2026-12-02", correct: 9, total: 10, test: true, retry: true, hint: false, supersedes: null }, // a retry: listed, not in the total
      { id: "r4", title: "Old", takenOn: "2026-09-02", correct: 1, total: 10, test: false, retry: false, hint: false, supersedes: null },
      { id: "r5", title: "Link C", takenOn: "2026-11-20", correct: 2, total: 10, test: false, retry: false, hint: false, supersedes: null },
      { id: "r6", title: "Link C", takenOn: "2026-11-02", correct: 2, total: 10, test: false, retry: false, hint: false, supersedes: "r5" }, // day corrected out of the period
      { id: "r7", title: "Link D", takenOn: "2026-12-03", correct: 10, total: 10, test: false, retry: false, hint: true, supersedes: null }, // with a hint
    ],
    reports: [
      { id: "m1", month: "2026-11-01", source: "TOMO", rows: [{ tag: "x", questions: 20, pct: 60 }], supersedes: null },
      { id: "m2", month: "2026-11-01", source: "TOMO", rows: [{ tag: "x", questions: 20, pct: 65 }, { tag: "y", questions: 3, pct: 100 }], supersedes: "m1" },
      { id: "m0", month: "2026-10-01", source: "TOMO", rows: [], supersedes: null },
    ],
  };
  const v = buildOffApp(f, "2026-11-08", "2026-12-05");
  it("distinct works the child sent; an adult's upload only when the child did not send that work", () => {
    expect(v.sends).toEqual({ child: 1, adult: 1 });
  });
  it("current results in the period, newest first; the total counts first attempts only", () => {
    expect(v.results.map((r) => r.id)).toEqual(["r7", "r3", "r2"]); // r5 is replaced by r6, whose day is outside the period
    expect(v.total).toEqual({ correct: 6, total: 10, n: 1 }); // the hinted r7 is listed, never added
    expect(v.hinted).toBe(1);
  });
  it("current monthly reading reports whose month is in the period", () => {
    expect(v.reports.map((r) => r.id)).toEqual(["m2"]);
    expect(v.reports[0]!.rows.map((r) => r.thin)).toEqual([false, true]); // under reading_min_questions
  });
});

describe("PL4 loader", () => {
  it("leaves Studio results out (attempt_id set: app work, already in the first-try rate) and reads chains with no date filter", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("lib/offapp/load.ts", "utf8");
    expect(src).toContain('.is("attempt_id", null)');
    expect(src).not.toMatch(/\.gte\(/);
  });
});
