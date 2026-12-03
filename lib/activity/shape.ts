/** Đợt 4 (PL2 / PL3): the shape of eng_activity_of (0049). Pure. A row that does not fit is dropped, never guessed. */
import { z } from "zod";

const ts = z.string().refine((s) => Number.isFinite(Date.parse(s)));
const doneSchema = z.object({
  src: z.enum(["attempt", "submission"]),
  ref: z.string(),
  title: z.string().nullable(),
  kind: z.string(),
  submitted_at: ts,
  first: z.boolean().nullable(),
  used_hint: z.boolean().nullable(),
  offline: z.boolean().nullable(),
  seen_at: ts.nullable(),
  retracted: z.boolean().nullable(),
  replaced: z.boolean().nullable().optional(),
});
const draftSchema = z.object({
  activity_id: z.string(),
  title: z.string().nullable(),
  saved_at: ts,
  has_text: z.boolean().nullable(),
  items_total: z.number().int().nonnegative(),
  items_filled: z.number().int().nonnegative(),
});

export type DoneRow = {
  src: "attempt" | "submission";
  ref: string;
  title: string | null;
  /** app · topic · revision · link · paper */
  kind: string;
  submittedAt: string;
  first: boolean;
  /** An adult entered it for the child (a tutor's live entry, an import, an adult's upload): not the child's own send. */
  offline: boolean;
  seenAt: string | null;
  retracted: boolean;
  /** A paper / link send that a later send replaced (still a send on its own day). */
  replaced: boolean;
};
export type DraftRow = { activityId: string; title: string | null; savedAt: string; hasText: boolean; total: number; filled: number };
export type ActivityFacts = { done: DoneRow[]; drafts: DraftRow[] };

export function parseActivityFacts(raw: unknown): ActivityFacts | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as { done?: unknown; drafts?: unknown };
  if (!Array.isArray(r.done) || !Array.isArray(r.drafts)) return null;
  const done = r.done.flatMap((x): DoneRow[] => {
    const p = doneSchema.safeParse(x);
    if (!p.success) return [];
    const d = p.data;
    return [{ src: d.src, ref: d.ref, title: d.title, kind: d.kind, submittedAt: d.submitted_at, first: d.first ?? false, offline: d.offline ?? false, seenAt: d.seen_at, retracted: d.retracted ?? false, replaced: d.replaced ?? false }];
  });
  const drafts = r.drafts.flatMap((x): DraftRow[] => {
    const p = draftSchema.safeParse(x);
    if (!p.success) return [];
    const d = p.data;
    return [{ activityId: d.activity_id, title: d.title, savedAt: d.saved_at, hasText: d.has_text ?? false, total: d.items_total, filled: Math.min(d.items_filled, d.items_total || d.items_filled) }];
  });
  return { done, drafts };
}
