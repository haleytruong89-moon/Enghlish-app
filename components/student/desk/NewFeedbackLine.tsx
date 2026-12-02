"use client";

import Link from "next/link";
import { useMemo } from "react";
import { studentDeskCopy as c } from "@/lib/copy/vi";
import { countNew } from "@/lib/student/seenMemo";
import { useLastOpened } from "./useLastOpened";

/**
 * 02/12 (audit CQ4): on Hôm nay, "Thầy/cô vừa xem n bài của bạn · Mở Đã xem →" when an adult looked at the child's work after the child last
 * opened "Đã xem" on this device (the same count as the tab's "Mới"; localStorage only, nothing sent). Nothing on the server render.
 */
export function NewFeedbackLine({ learnerId, seenTimes }: { learnerId: string; seenTimes: string[] }) {
  const last = useLastOpened(learnerId);
  const fresh = useMemo(() => (last === undefined ? 0 : countNew(seenTimes, last)), [last, seenTimes]);
  if (fresh === 0) return null;
  return (
    <p data-testid="new-feedback" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border-2 border-[#b4531c] bg-[#fdf3ec] px-4 py-3 text-[15px] font-semibold text-[#5a2a0c]">
      <span>
        {c.newFeedbackStart}
        <span data-count="work">{c.newFeedbackCount(fresh)}</span>
        {c.newFeedbackEnd}
      </span>
      <Link href="/seen" className="inline-flex min-h-11 items-center text-accent underline">{c.newFeedbackOpen}</Link>
    </p>
  );
}
