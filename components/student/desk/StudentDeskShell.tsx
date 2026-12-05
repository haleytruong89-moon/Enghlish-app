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
  children,
}: {
  active: DeskTab;
  learnerId: string;
  seenTimes: string[];
  showTestBadge?: boolean;
  /** E2a: Gia sư + Sổ tay tabs (migration 0041 applied). */
  tutorReady?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <AppHeader showTestBadge={showTestBadge} />
      <div className="mx-auto flex w-full max-w-6xl flex-col md:flex-row">
        <StudentTabs active={active} learnerId={learnerId} seenTimes={seenTimes} tutorReady={tutorReady} />
        <main className="min-w-0 flex-1 px-4 pb-28 pt-5 sm:px-6 md:pb-10" data-testid="student-desk">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <StudentSubTabs active={active} learnerId={learnerId} seenTimes={seenTimes} />
            <span className="ml-auto">
              <ChildTour tutorReady={tutorReady ?? false} />
            </span>
          </div>
          {children}
        </main>
      </div>
    </>
  );
}
