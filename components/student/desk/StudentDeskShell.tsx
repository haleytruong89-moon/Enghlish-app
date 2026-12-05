import type { ReactNode } from "react";
import { AppHeader } from "@/components/AppHeader";
import { ChildTour } from "@/components/tour/ChildTour";
import { StudentSubTabs, StudentTabs, type DeskTab } from "./StudentTabs";

/**
 * The child's desk frame (W4b): the account header, the four main tabs (Đợt 5: bottom bar on a phone / portrait iPad, left column on a
 * laptop / landscape iPad), the switch of a two-page tab, the "Hướng dẫn" guide, and the page. Never uses the staff workdesk frame.
 */
export function StudentDeskShell({
  active,
  learnerId,
  seenTimes,
  showTestBadge,
  tutorReady,
  tour = true,
  pageSwitch = true,
  children,
}: {
  active: DeskTab;
  learnerId: string;
  seenTimes: string[];
  showTestBadge?: boolean;
  /** E2a: Gia sư + Sổ tay tabs (migration 0041 applied). */
  tutorReady?: boolean;
  /** The child's guide (Đợt 5). Off on a work page (Player, nộp bài): it never opens on top of the work. */
  tour?: boolean;
  /** The two-page switch (Đã xem · Đã làm, Gia sư · Sổ tay). Off on a detail page that has its own back link. */
  pageSwitch?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <AppHeader showTestBadge={showTestBadge} />
      <div className="mx-auto flex w-full max-w-6xl flex-col md:flex-row">
        <StudentTabs active={active} learnerId={learnerId} seenTimes={seenTimes} tutorReady={tutorReady} />
        <main className="min-w-0 flex-1 px-4 pb-28 pt-5 sm:px-6 md:pb-10" data-testid="student-desk">
          {pageSwitch || tour ? (
            <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
              {pageSwitch ? <StudentSubTabs active={active} learnerId={learnerId} seenTimes={seenTimes} /> : null}
              {tour ? (
                <span className="ml-auto">
                  <ChildTour learnerId={learnerId} tutorReady={tutorReady ?? false} />
                </span>
              ) : null}
            </div>
          ) : null}
          {children}
        </main>
      </div>
    </>
  );
}
