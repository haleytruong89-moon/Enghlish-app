import { NextResponse, type NextRequest } from "next/server";
import { handleBeat } from "@/lib/beat/handler";
import { apiErrors } from "@/lib/copy/vi";
import { logAppError } from "@/lib/ops/logAppError";
import { createUserClient } from "@/lib/supabase/server";

/**
 * POST /api/student/beat — one "minute working" beat of the signed-in child for one piece of their own work (H4, migration 0051).
 * The database stamps the minute (server time) and keeps one row per minute; no engine hook runs (a beat is not evidence).
 */
export async function POST(request: NextRequest) {
  let userId: string | null = null;
  try {
    const body: unknown = await request.json().catch(() => null);
    const supabase = await createUserClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userId = user?.id ?? null;
    const result = await handleBeat(
      {
        user,
        send: async (kind, id, nhiemVu) => {
          const { data, error } = await supabase.rpc("eng_beat", { p_kind: kind, p_work: id, p_nhiem_vu: nhiemVu });
          if (error) return { code: error.code ?? "unknown" };
          return { recorded: data === true };
        },
      },
      body,
    );
    return NextResponse.json(result.body, { status: result.status, headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    await logAppError({ route: "POST /api/student/beat", code: "internal", error: err, userId });
    return NextResponse.json({ error: "internal", message: apiErrors[500] }, { status: 500 });
  }
}
