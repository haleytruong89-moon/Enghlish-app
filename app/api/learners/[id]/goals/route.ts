import type { NextRequest } from "next/server";
import { handleSetGoal } from "@/lib/goal/handlers";
import { runGoalRoute } from "@/lib/goal/route";
import { readJson } from "@/lib/inquiries/route";

/** POST /api/learners/:id/goals - the child's tutor or a parent sets the weekly goal now (Đợt 3, D2): it counts from this week's Monday. */
export async function POST(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = await readJson(request);
  return runGoalRoute("POST /api/learners/[id]/goals", (deps) => handleSetGoal(deps, id, body));
}
