import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { StudentSubTabs, StudentTabs } from "@/components/student/desk/StudentTabs";
import { studentDeskCopy } from "@/lib/copy/vi";
import { seenMemoKey } from "@/lib/student/seenMemo";

vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("child's desk tabs (Đợt 5, D6: four main tabs)", () => {
  it("before migration 0041: three tabs, no Tra từ and no 'Sắp có'", () => {
    window.localStorage.setItem(seenMemoKey("l1"), "2026-12-01T00:00:00Z");
    render(<StudentTabs active="today" learnerId="l1" seenTimes={[]} />);
    expect(screen.getAllByRole("link").map((a) => a.textContent)).toEqual(["Hôm nay", "Bài của mình", "Hành trình"]);
    expect(screen.getByTestId("student-nav").textContent).not.toContain("Sắp có");
  });
  it("with 0041: Hôm nay · Bài của mình · Tra từ · Hành trình; inside a group the main tab keeps the page the child is on", () => {
    window.localStorage.setItem(seenMemoKey("l1"), "2026-12-01T00:00:00Z");
    render(<StudentTabs active="notebook" learnerId="l1" seenTimes={[]} tutorReady />);
    expect(screen.getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      [studentDeskCopy.groups.today, "/"], [studentDeskCopy.groups.mine, "/done"], [studentDeskCopy.groups.lookup, "/notebook"], [studentDeskCopy.groups.journey, "/journey"],
    ]);
    expect(screen.getByTestId("nav-lookup").getAttribute("aria-current")).toBe("page");
  });
  it("new feedback: 'Mới' on Bài của mình and it opens Đã xem; inside the group the switch carries it", () => {
    window.localStorage.setItem(seenMemoKey("l1"), "2026-12-01T00:00:00Z");
    const times = ["2026-12-03T03:00:00Z"];
    const { unmount } = render(<StudentTabs active="today" learnerId="l1" seenTimes={times} />);
    expect(screen.getByTestId("nav-mine").getAttribute("href")).toBe("/seen");
    expect(screen.getByTestId("seen-new-badge").textContent).toBe(`1 ${studentDeskCopy.newBadge}`);
    unmount();
    render(<><StudentTabs active="done" learnerId="l1" seenTimes={times} /><StudentSubTabs active="done" learnerId="l1" seenTimes={times} /></>);
    expect(screen.queryByTestId("seen-new-badge")).toBeNull();
    expect(screen.getByTestId("seen-new-badge-sub").querySelector('[data-count="work"]')?.textContent).toBe("1");
    expect(screen.getByTestId("nav-done").getAttribute("aria-current")).toBe("page");
  });
  it("the switch: Đã xem · Đã làm, Gia sư · Sổ tay; nothing on a one-page tab", () => {
    const { unmount } = render(<StudentSubTabs active="seen" learnerId="l1" seenTimes={[]} />);
    expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/seen", "/done"]);
    unmount();
    const { unmount: u2 } = render(<StudentSubTabs active="tutor" learnerId="l1" seenTimes={[]} />);
    expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/tutor", "/notebook"]);
    u2();
    render(<StudentSubTabs active="today" learnerId="l1" seenTimes={[]} />);
    expect(screen.queryByTestId("student-subnav")).toBeNull();
  });
});
