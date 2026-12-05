import { z } from "zod";
import { cleanNhiemVu } from "./rules";

/** POST /api/student/beat body. */
export const beatBodySchema = z.object({
  kind: z.enum(["activity", "assignment"]),
  id: z.string().uuid(),
  nhiem_vu: z.string().max(200).nullable().optional(),
});

export type BeatSend = (kind: "activity" | "assignment", id: string, nhiemVu: string | null) => Promise<{ recorded: boolean } | { code: string }>;
export type BeatDeps = { user: { id: string } | null; send: BeatSend };
export type BeatResult = { status: number; body: Record<string, unknown> };

/** Missing function = 0051 not applied yet: the page simply stops sending (nothing breaks for the child). */
const MISSING = new Set(["PGRST202", "42883"]);

export async function handleBeat(deps: BeatDeps, raw: unknown): Promise<BeatResult> {
  if (!deps.user?.id) return { status: 401, body: { error: "unauthenticated" } };
  const parsed = beatBodySchema.safeParse(raw);
  if (!parsed.success) return { status: 400, body: { error: "invalid_body" } };
  const r = await deps.send(parsed.data.kind, parsed.data.id, cleanNhiemVu(parsed.data.nhiem_vu));
  if ("recorded" in r) return { status: 200, body: { recorded: r.recorded } };
  if (MISSING.has(r.code)) return { status: 200, body: { recorded: false, stop: true } };
  if (r.code === "42501") return { status: 403, body: { error: "forbidden", stop: true } };
  if (r.code === "P0002") return { status: 404, body: { error: "not_found", stop: true } };
  if (r.code === "22023") return { status: 400, body: { error: "invalid_body", stop: true } };
  throw new Error(`eng_beat failed (${r.code})`);
}
