/** Đợt 5 (audit 01/12, CQ6): the steps of the child's first-time guide; each points at a main tab of the desk. Pure. */
import { childTourCopy } from "@/lib/copy/vi";
import type { TourStep } from "./steps";

/** Per child and device (two children may share an iPad): each sees the guide once on that device. */
export const childTourSeenKey = (learnerId: string) => `eos.childTour.v1.${learnerId}.seen`;

export function childTourSteps(tutorReady: boolean): TourStep[] {
  const s = childTourCopy.steps;
  return [
    { key: "welcome", target: "student-nav", title: s.welcome.title, body: s.welcome.body },
    { key: "today", target: "nav-today", title: s.today.title, body: s.today.body },
    { key: "mine", target: "nav-mine", title: s.mine.title, body: s.mine.body },
    ...(tutorReady ? [{ key: "lookup", target: "nav-lookup", title: s.lookup.title, body: s.lookup.body }] : []),
    { key: "journey", target: "nav-journey", title: s.journey.title, body: s.journey.body },
    { key: "end", target: "child-tour-open", title: s.end.title, body: s.end.body },
  ];
}
