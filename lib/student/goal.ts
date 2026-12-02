/**
 * W4d · the weekly goal (plan §3.5). Pure. The ledger `weekly_goals` is append-only: the child PROPOSES a number of pieces per week, the child's
 * tutor ACCEPTS it or ADJUSTS it (another number), the child can WITHDRAW a proposal that still waits. A decision taken at time t counts from
 * the Monday after t (S-6) — also the very first one. Đợt 3 (D2, 0048): the tutor or a parent can also SET a goal that counts from THIS week's
 * Monday (and answers a waiting proposal). The goal of week W is the newest decision (by the time it was taken) whose `appliesFrom` is not after W.
 */
import { addWeeks, type IsoDate } from "./week";

export type GoalKind = "propose" | "accept" | "adjust" | "withdraw" | "set";
export type GoalRow = {
  id: string;
  kind: GoalKind;
  /** null only for a withdrawal. */
  pieces: number | null;
  /** The Monday a decision starts to count; null for a proposal / withdrawal. */
  appliesFrom: IsoDate | null;
  /** The proposal an accept / adjust / withdraw answers (a "set" may answer the proposal waiting when it was taken). */
  respondsTo: string | null;
  byRole: "student" | "tutor" | "parent";
  createdAt: string;
};

export const GOAL_LIMITS = { min: 1, max: 14 } as const;
export type GoalRange = { min: number; max: number };

/** Instants compare as instants (Postgres writes "+00" / "Z" / different fraction lengths: a string compare is not safe). An unreadable time sorts first. */
const when = (g: GoalRow): number => {
  const t = Date.parse(g.createdAt);
  return Number.isFinite(t) ? t : 0;
};
const isDecision = (g: GoalRow) => g.kind === "accept" || g.kind === "adjust" || g.kind === "set";

/** The proposal still waiting for the tutor (nobody answered it). At most one exists; if the data ever has more, the newest wins. */
export function pendingProposal(goals: readonly GoalRow[]): GoalRow | null {
  const answered = new Set(goals.filter((g) => g.respondsTo !== null).map((g) => g.respondsTo as string));
  const open = goals.filter((g) => g.kind === "propose" && !answered.has(g.id));
  return open.sort((a, b) => when(b) - when(a) || b.id.localeCompare(a.id))[0] ?? null;
}

/** Decisions oldest first (by the time they were taken). */
function decisions(goals: readonly GoalRow[]): GoalRow[] {
  return goals.filter((g) => isDecision(g) && g.appliesFrom !== null && g.pieces !== null).sort((a, b) => when(a) - when(b) || a.id.localeCompare(b.id));
}

/** The goal (pieces per week) of a week: the newest decision with appliesFrom <= week. null = no agreed goal that week. */
export function goalForWeek(goals: readonly GoalRow[], week: IsoDate): number | null {
  let found: number | null = null;
  for (const d of decisions(goals)) if ((d.appliesFrom as IsoDate) <= week) found = d.pieces;
  return found;
}

/** The Monday the first agreed goal starts to count; null = never agreed. */
export function firstGoalWeek(goals: readonly GoalRow[]): IsoDate | null {
  const d = decisions(goals).map((x) => x.appliesFrom as IsoDate).sort()[0];
  return d ?? null;
}

/** The decision that gives the goal of a week (newest with appliesFrom <= week); null = no goal that week. */
export function goalSourceForWeek(goals: readonly GoalRow[], week: IsoDate): GoalRow | null {
  let found: GoalRow | null = null;
  for (const d of decisions(goals)) if ((d.appliesFrom as IsoDate) <= week) found = d;
  return found;
}

export type UpcomingKind = "accept" | "adjust" | "set";
/**
 * A goal that starts next Monday and differs from this week's: the newest decision counting next week has not started yet (a tutor's
 * answer to the child, or an adult's raise kept for next week because this week was already met). A goal set for THIS week after an
 * earlier "from next Monday" decision wins next week too (newest first), so nothing is announced then.
 */
export function upcomingGoal(goals: readonly GoalRow[], currentWeek: IsoDate): { pieces: number; from: IsoDate; kind: UpcomingKind } | null {
  const source = goalSourceForWeek(goals, addWeeks(currentWeek, 1));
  if (!source || (source.appliesFrom as IsoDate) <= currentWeek || source.kind === "propose" || source.kind === "withdraw") return null;
  if (source.pieces === goalForWeek(goals, currentWeek)) return null;
  return { pieces: source.pieces as number, from: source.appliesFrom as IsoDate, kind: source.kind };
}

/**
 * "Mấy tuần gần đây bạn làm a–b bài": the smallest and largest count of the (up to) four newest FULL weeks, counting from the week of the first
 * piece of work (earlier weeks say nothing). No full week, or nothing sent in them → null (no sentence).
 */
export function recentRange(counts: ReadonlyMap<IsoDate, number>, currentWeek: IsoDate, firstWorkWeek: IsoDate | null): { low: number; high: number } | null {
  if (firstWorkWeek === null) return null;
  const values: number[] = [];
  for (let back = 1; back <= 4; back += 1) {
    const w = addWeeks(currentWeek, -back);
    if (w < firstWorkWeek) break;
    values.push(counts.get(w) ?? 0);
  }
  if (values.length === 0 || Math.max(...values) === 0) return null;
  return { low: Math.min(...values), high: Math.max(...values) };
}

/** Options the child can pick: every whole number of the track's range (track_settings.weekly_goal_range). */
export function goalOptions(range: GoalRange): number[] {
  const out: number[] = [];
  for (let n = range.min; n <= range.max; n += 1) out.push(n);
  return out;
}

