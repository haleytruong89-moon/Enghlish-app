"use client";

import { useEffect } from "react";
import { CHECK_EVERY_MS, cleanNhiemVu, nhiemVuStorageKey, shouldBeat, type BeatKind } from "@/lib/beat/rules";

// Things only a person does. Not "scroll": it also fires on scrolling done by the page itself (review 05/12).
const ACTIONS = ["pointerdown", "keydown", "input", "touchstart", "wheel"] as const;
/** Fired by the Player once the work is sent in place (no page change): the beats of this page stop there. */
export const WORK_SENT_EVENT = "eos:work-sent";

function readNhiemVu(kind: BeatKind, workId: string): string | null {
  const key = nhiemVuStorageKey(kind, workId);
  try {
    const fromUrl = cleanNhiemVu(new URLSearchParams(window.location.search).get("nhiem_vu"));
    if (fromUrl) {
      window.sessionStorage.setItem(key, fromUrl);
      return fromUrl;
    }
    return cleanNhiemVu(window.sessionStorage.getItem(key));
  } catch {
    return null;
  }
}

/**
 * Invisible. "Phút đang làm" for the Launcher (H4, handover 05/12 §3): while the child works on this page, one beat per minute goes to
 * the server as long as the child did something in the last 5 minutes; nothing when the page sits idle. `once` (paper / link work,
 * which counts 0 minutes) sends a single beat so the Launcher's ?nhiem_vu= code is kept with the submission. Stops for good when the
 * server says no (not the child's work, not a child, or migration 0051 not applied). Never shows anything, never blocks the page.
 */
export function ActivityBeat({ kind, workId, once = false }: { kind: BeatKind; workId: string; once?: boolean }) {
  useEffect(() => {
    const nhiemVu = readNhiemVu(kind, workId);
    let lastAction: number | null = once ? Date.now() : null;
    let lastBeat: number | null = null;
    let stopped = false;
    let inFlight = false;

    let tries = 0;
    const send = () => {
      if (stopped || inFlight || !shouldBeat(Date.now(), lastAction, lastBeat)) return;
      // A hidden page (other tab, screen off) is not work.
      if (!once && document.visibilityState !== "visible") return;
      inFlight = true;
      lastBeat = Date.now();
      void fetch("/api/student/beat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, id: workId, nhiem_vu: nhiemVu }),
        keepalive: true,
      })
        .then(async (res) => {
          const body = (await res.json().catch(() => null)) as { stop?: boolean } | null;
          if (body?.stop || res.status === 401) stopped = true;
          if (once && res.ok) stopped = true;
          if (!res.ok && !stopped) lastBeat = null;
        })
        .catch(() => {
          lastBeat = null;
        })
        .finally(() => {
          inFlight = false;
          // `once`: a failed beat (network) is tried again a few times, so the Launcher's code is not lost.
          if (once && !stopped && ++tries < 3) window.setTimeout(send, 5_000 * tries);
        });
    };
    const onAction = () => {
      lastAction = Date.now();
      send();
    };

    if (once) {
      send();
      return () => {
        stopped = true;
      };
    }
    const onSent = () => {
      stopped = true;
    };
    for (const ev of ACTIONS) window.addEventListener(ev, onAction, { passive: true, capture: true });
    window.addEventListener(WORK_SENT_EVENT, onSent);
    const timer = window.setInterval(send, CHECK_EVERY_MS);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener(WORK_SENT_EVENT, onSent);
      for (const ev of ACTIONS) window.removeEventListener(ev, onAction, { capture: true });
    };
  }, [kind, workId, once]);
  return null;
}
