"use client";

import { useMemo } from "react";
import { childTourCopy as c } from "@/lib/copy/vi";
import { CHILD_TOUR_SEEN_KEY, childTourSteps } from "@/lib/tour/childSteps";
import { GuidedTour } from "./GuidedTour";

/** Đợt 5 (CQ6): the child's first-time guide; opens by itself once per device, "Hướng dẫn" opens it again. No step count shown. */
export function ChildTour({ tutorReady }: { tutorReady: boolean }) {
  const steps = useMemo(() => childTourSteps(tutorReady), [tutorReady]);
  return (
    <GuidedTour
      steps={steps}
      seenKey={CHILD_TOUR_SEEN_KEY}
      autoStart
      openText={c.open}
      openLabel={c.openLabel}
      openTestId="child-tour-open"
      showStepCount={false}
      openClassName="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-accent underline"
    />
  );
}
