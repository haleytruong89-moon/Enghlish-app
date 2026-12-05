"use client";

import Link from "next/link";
import { useMemo } from "react";
import { studentDeskCopy } from "@/lib/copy/vi";
import { deskGroups, GROUP_OF, groupHref, HREF, PAGES_OF, type DeskGroup, type DeskTab } from "@/lib/student/deskTabs";
import { countNew } from "@/lib/student/seenMemo";
import { useLastOpened } from "./useLastOpened";

export type { DeskTab } from "@/lib/student/deskTabs";

const ICON: Record<DeskGroup, string> = {
  today: "M5 12H3l9-9 9 9h-2M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7M10 21v-6h4v6",
  mine: "M8 9h8M8 13h6M18 4a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-5l-5 3v-3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z",
  lookup: "M6 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM4 17a2 2 0 0 1 2-2h12M9 7h5",
  journey: "M3 20h18l-7-12-3 5-2-3zM14 8V3l4 1.5L14 6",
};

/** The "Mới" number: what an adult saw after the child last opened Đã xem ON THIS DEVICE (localStorage; never sent anywhere). */
function useFresh(active: DeskTab, learnerId: string, seenTimes: string[]): number {
  const last = useLastOpened(learnerId);
  return useMemo(() => (active === "seen" || last === undefined ? 0 : countNew(seenTimes, last)), [active, last, seenTimes]);
}

function NewBadge({ n, testId, inline = false }: { n: number; testId: string; inline?: boolean }) {
  return (
    <span
      data-testid={testId}
      aria-label={studentDeskCopy.newCountAria(n)}
      className={`rounded-full bg-[#b4531c] px-2 py-0.5 text-[11px] font-bold leading-none text-white ${inline ? "ml-1" : "absolute right-2 top-1.5 md:static md:ml-auto"}`}
    >
      <span data-count="work">{n}</span> {studentDeskCopy.newBadge}
    </span>
  );
}

/**
 * The four main tabs of the child's desk (Đợt 5, D6; three before E2a): a bar at the bottom on a phone / portrait iPad, a column on the left
 * from `md`. "Mới" sits on Bài của mình while the child is elsewhere.
 */
export function StudentTabs({ active, learnerId, seenTimes, tutorReady = false }: { active: DeskTab; learnerId: string; seenTimes: string[]; tutorReady?: boolean }) {
  const fresh = useFresh(active, learnerId, seenTimes);
  const here = GROUP_OF[active];
  return (
    <nav
      aria-label={studentDeskCopy.tabsLabel}
      data-testid="student-nav"
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-white px-1 pb-[env(safe-area-inset-bottom)] md:static md:z-auto md:w-52 md:shrink-0 md:flex-col md:gap-1 md:border-r md:border-t-0 md:px-3 md:py-5 md:pb-5"
    >
      {deskGroups(tutorReady).map((g) => {
        const on = g === here;
        return (
          <Link
            key={g}
            href={groupHref(g, active, fresh)}
            data-testid={`nav-${g}`}
            aria-current={on ? "page" : undefined}
            className={`relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-center text-[12px] leading-tight no-underline sm:text-[13px] md:min-h-12 md:flex-none md:flex-row md:justify-start md:gap-3 md:px-3 md:text-base ${on ? "bg-[#e3ece8] font-semibold text-accent" : "text-ink"}`}
          >
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
              <path d={ICON[g]} />
            </svg>
            <span>{studentDeskCopy.groups[g]}</span>
            {g === "mine" && !on && fresh > 0 ? <NewBadge n={fresh} testId="seen-new-badge" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}

/** The switch at the top of a page of a two-page tab (Đã xem · Đã làm, Gia sư · Sổ tay). Nothing for a one-page tab. */
export function StudentSubTabs({ active, learnerId, seenTimes }: { active: DeskTab; learnerId: string; seenTimes: string[] }) {
  const fresh = useFresh(active, learnerId, seenTimes);
  const pages = PAGES_OF[GROUP_OF[active]];
  if (pages.length < 2) return null;
  return (
    <nav aria-label={studentDeskCopy.subTabsLabel(studentDeskCopy.groups[GROUP_OF[active]])} data-testid="student-subnav" className="mb-4 inline-flex rounded-xl border border-line bg-white p-1">
      {pages.map((p) => {
        const on = p === active;
        return (
          <Link
            key={p}
            href={HREF[p]}
            data-testid={`nav-${p}`}
            aria-current={on ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-lg px-4 text-sm no-underline ${on ? "bg-[#e3ece8] font-semibold text-accent" : "text-ink"}`}
          >
            {studentDeskCopy.tabs[p]}
            {p === "seen" && !on && fresh > 0 ? <NewBadge n={fresh} testId="seen-new-badge-sub" inline /> : null}
          </Link>
        );
      })}
    </nav>
  );
}
