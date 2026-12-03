import "server-only";
import { sessionDays } from "@/lib/sessions/count";
import { loadSessionFacts } from "@/lib/sessions/load";
import type { SessionDay } from "@/lib/sessions/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseActivityFacts, type ActivityFacts } from "./shape";

/**
 * eng_activity_of (0049) for one child and a range of VN days. Call ONLY after the page gate of that child (service role).
 * Never throws: not applied / unreadable → null (the page shows one soft line and the lessons).
 */
export async function loadActivity(learnerId: string, from: string, to: string): Promise<ActivityFacts | null> {
  try {
    const { data, error } = await createAdminClient().rpc("eng_activity_of", { p_learner: learnerId, p_from: from, p_to: to });
    if (error) return null;
    return parseActivityFacts(data);
  } catch {
    return null;
  }
}

/** The lessons of one child as Buổi học counts them (Units by code). Same gate. Never throws: null = unreadable. */
export async function loadLessonDays(learnerId: string): Promise<SessionDay[] | null> {
  try {
    const f = await loadSessionFacts(learnerId);
    return f ? sessionDays(f.notes, f.taught, () => null, f.marks) : null;
  } catch {
    return null;
  }
}
