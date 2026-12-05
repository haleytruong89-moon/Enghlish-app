import { describe, expect, it } from "vitest";
import { childTourCopy } from "@/lib/copy/vi";
import { deskGroups, groupHref } from "@/lib/student/deskTabs";
import { childTourSeenKey, childTourSteps } from "@/lib/tour/childSteps";

describe("Đợt 5: the child's desk tabs and first-time guide", () => {
  it("four main tabs with E2a, three without", () => {
    expect(deskGroups(true)).toEqual(["today", "mine", "lookup", "journey"]);
    expect(deskGroups(false)).toEqual(["today", "mine", "journey"]);
  });
  it("Bài của mình opens Đã xem when there is news, else Đã làm; inside a group it stays on the page", () => {
    expect(groupHref("mine", "today", 2)).toBe("/seen");
    expect(groupHref("mine", "today", 0)).toBe("/done");
    expect(groupHref("mine", "done", 5)).toBe("/done");
    expect(groupHref("lookup", "today", 0)).toBe("/tutor");
    expect(groupHref("lookup", "notebook", 0)).toBe("/notebook");
  });
  it("the guide points at each main tab (Tra từ only with E2a) and ends at its own button", () => {
    expect(childTourSteps(true).map((s) => s.target)).toEqual(["student-nav", "nav-today", "nav-mine", "nav-lookup", "nav-journey", "child-tour-open"]);
    expect(childTourSteps(false).map((s) => s.key)).not.toContain("lookup");
  });
  it("remembered per child on a device (two children may share an iPad)", () => {
    expect(childTourSeenKey("a")).not.toBe(childTourSeenKey("b"));
  });
  it("child words: 'bạn', no digits, no score words", () => {
    const text = Object.values(childTourCopy.steps).map((s) => `${s.title} ${s.body}`).join(" ");
    expect(text).not.toMatch(/\d/);
    expect(text.toLowerCase()).not.toMatch(/điểm|đúng \d|sai|xếp hạng|quá hạn|trễ|muộn/);
    expect(text).toContain("bạn");
  });
});
