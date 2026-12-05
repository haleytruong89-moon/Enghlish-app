/**
 * Đợt 5 (audit 01/12, CQ5 + D6): the child's desk has four main tabs. Two of them hold two pages each, shown as a small switch at the
 * top of the page: Bài của mình = Đã xem + Đã làm; Tra từ = Gia sư + Sổ tay (only once migration 0041 is applied). Pure; no URL changes.
 */
export type DeskTab = "today" | "tutor" | "notebook" | "seen" | "done" | "journey";
export type DeskGroup = "today" | "mine" | "lookup" | "journey";

export const GROUP_OF: Record<DeskTab, DeskGroup> = { today: "today", seen: "mine", done: "mine", tutor: "lookup", notebook: "lookup", journey: "journey" };
export const PAGES_OF: Record<DeskGroup, DeskTab[]> = { today: ["today"], mine: ["seen", "done"], lookup: ["tutor", "notebook"], journey: ["journey"] };
export const HREF: Record<DeskTab, string> = { today: "/", seen: "/seen", done: "/done", tutor: "/tutor", notebook: "/notebook", journey: "/journey" };

/** The main tabs, in order. Tra từ exists only with E2a (0041); before that there are three. */
export function deskGroups(tutorReady: boolean): DeskGroup[] {
  return tutorReady ? ["today", "mine", "lookup", "journey"] : ["today", "mine", "journey"];
}

/**
 * Where a main tab leads. Bài của mình opens Đã xem when an adult saw new work since the child last looked (`fresh` > 0), else Đã làm;
 * from inside the group it keeps the page the child is on.
 */
export function groupHref(group: DeskGroup, active: DeskTab, fresh: number): string {
  if (GROUP_OF[active] === group) return HREF[active];
  if (group === "mine") return fresh > 0 ? HREF.seen : HREF.done;
  return HREF[PAGES_OF[group][0]!];
}
