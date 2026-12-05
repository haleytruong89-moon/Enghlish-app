import { describe, expect, it } from "vitest";
import { handleBeat, type BeatSend } from "@/lib/beat/handler";
import { cleanNhiemVu, IDLE_LIMIT_MS, shouldBeat } from "@/lib/beat/rules";

const T0 = Date.UTC(2026, 11, 5, 3, 0, 10); // 10:00:10 VN
const MIN = 60_000;
const ID = "7a8b0d4e-1f2a-4b3c-8d9e-0f1a2b3c4d5e";

describe("H4 beat rules (parents' rule N1: a minute counts with an action in the 5 minutes before it)", () => {
  it("no beat before any action, or when the last action is more than 5 minutes old", () => {
    expect(shouldBeat(T0, null, null)).toBe(false);
    expect(shouldBeat(T0 + IDLE_LIMIT_MS + 1, T0, null)).toBe(false);
    expect(shouldBeat(T0 + IDLE_LIMIT_MS, T0, null)).toBe(true);
  });

  it("one beat per clock minute: not twice in the same minute, again as soon as the next minute starts", () => {
    expect(shouldBeat(T0, T0, null)).toBe(true);
    expect(shouldBeat(T0 + 40_000, T0, T0)).toBe(false); // 10:00:50, same minute
    expect(shouldBeat(T0 + 50_000, T0, T0)).toBe(true); // 10:01:00, next minute
  });

  it("counts a 4-minute stretch of reading after one tap as working, then stops", () => {
    const beats: number[] = [];
    let last: number | null = null;
    for (let t = T0; t <= T0 + 9 * MIN; t += 10_000) {
      if (shouldBeat(t, T0, last)) {
        beats.push(t);
        last = t;
      }
    }
    expect(beats.length).toBe(6); // minutes 10:00 … 10:05 (the last one within 5′ of the tap), none after
  });

  it("keeps only a clean nhiem_vu code", () => {
    expect(cleanNhiemVu("NV_2026-12-05_ab")).toBe("NV_2026-12-05_ab");
    expect(cleanNhiemVu(" x1 ")).toBe("x1");
    expect(cleanNhiemVu("a b")).toBeNull();
    expect(cleanNhiemVu("<script>")).toBeNull();
    expect(cleanNhiemVu("x".repeat(121))).toBeNull();
    expect(cleanNhiemVu(null)).toBeNull();
  });
});

describe("POST /api/student/beat handler", () => {
  const ok: BeatSend = async () => ({ recorded: true });
  const err = (code: string): BeatSend => async () => ({ code });
  const user = { id: "u1" };

  it("needs a signed-in user and a valid body", async () => {
    expect((await handleBeat({ user: null, send: ok }, { kind: "activity", id: ID })).status).toBe(401);
    expect((await handleBeat({ user, send: ok }, { kind: "other", id: ID })).status).toBe(400);
    expect((await handleBeat({ user, send: ok }, { kind: "activity", id: "nope" })).status).toBe(400);
  });

  it("passes a cleaned nhiem_vu (a bad one becomes null, it never blocks the beat)", async () => {
    let seen: string | null = "unset";
    const r = await handleBeat({ user, send: async (_k, _i, nv) => ((seen = nv), { recorded: true }) }, { kind: "activity", id: ID, nhiem_vu: "bad code!" });
    expect(r).toEqual({ status: 200, body: { recorded: true } });
    expect(seen).toBeNull();
  });

  it("maps database refusals to a status and tells the page to stop sending", async () => {
    expect(await handleBeat({ user, send: err("42501") }, { kind: "activity", id: ID })).toEqual({ status: 403, body: { error: "forbidden", stop: true } });
    expect(await handleBeat({ user, send: err("P0002") }, { kind: "assignment", id: ID })).toEqual({ status: 404, body: { error: "not_found", stop: true } });
    expect(await handleBeat({ user, send: err("PGRST202") }, { kind: "activity", id: ID })).toEqual({ status: 200, body: { recorded: false, stop: true } });
    await expect(handleBeat({ user, send: err("XX000") }, { kind: "activity", id: ID })).rejects.toThrow(/XX000/);
  });
});
