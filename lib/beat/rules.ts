/**
 * H4 "phút đang làm" (Launcher handover 05/12 §3, parents' rule N1): a minute counts when the child did something (typed, tapped,
 * scrolled, touched) in the 5 minutes before it. The page sends at most one beat per minute while that holds; the SERVER stamps the
 * minute (english.eng_beat, 0051), so the child's clock is never trusted. Pure: shared by the client component and the unit tests.
 */
export const IDLE_LIMIT_MS = 5 * 60_000;
/** How often the page looks whether a beat is due (a beat goes out once per clock minute, soon after the minute starts). */
export const CHECK_EVERY_MS = 10_000;

export type BeatKind = "activity" | "assignment";

/** The ?nhiem_vu=<code> the Launcher adds when the child opens work from it. Anything else → null (the server refuses it too). */
const NHIEM_VU_RE = /^[A-Za-z0-9_-]{1,120}$/;
export function cleanNhiemVu(raw: string | null | undefined): string | null {
  const v = raw?.trim() ?? "";
  return NHIEM_VU_RE.test(v) ? v : null;
}

const minuteOf = (ms: number) => Math.floor(ms / 60_000);

/**
 * Should a beat go out now? Only when the child acted within the last 5 minutes and no beat went out in this clock minute yet. One beat
 * per clock minute (not "60 s after the last one", which would skip a minute now and then); the server stamps its own minute and keeps
 * one row per minute, so a device clock that is off only shifts when in the minute the beat leaves.
 */
export function shouldBeat(now: number, lastAction: number | null, lastBeat: number | null): boolean {
  if (lastAction === null || now - lastAction > IDLE_LIMIT_MS) return false;
  return lastBeat === null || minuteOf(now) !== minuteOf(lastBeat);
}

export const nhiemVuStorageKey = (kind: BeatKind, workId: string) => `eos.nhiemVu.${kind}.${workId}`;
