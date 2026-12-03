"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { goalDeskCopy as c } from "@/lib/copy/vi";
import { clientIdBook } from "@/lib/roadmap/clientId";
import { ddmm } from "@/lib/student/week";

export type GoalBoxView = {
  goal: number | null;
  count: number;
  streak: number;
  upcoming: { pieces: number; from: string } | null;
  pending: { id: string; pieces: number } | null;
  /** The Monday a decision taken now would start. */
  nextMonday: string;
  /** This week's Monday: a goal SET now counts from it (Đợt 3). */
  week: string;
};

const BTN = "inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold";

/**
 * "Mục tiêu tuần" on the desk of one child (W4d). Everyone of the family reads it; only the child's tutor answers the child's proposal (Q19).
 * Đợt 3 (D2): the tutor or a parent (`canSet`) can also SET the goal, counting from this week. Every decision is an explicit button that names
 * the number and the week it starts — never a hidden one-click. The database sets the Monday; it is not sent.
 */
export function GoalBox({ learnerId, alias, canDecide, canSet = false, view }: { learnerId: string; alias: string; canDecide: boolean; canSet?: boolean; view: GoalBoxView }) {
  const router = useRouter();
  const [adjusting, setAdjusting] = useState(false);
  const [pieces, setPieces] = useState(view.pending ? String(view.pending.pieces) : "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // The Monday the database really set (the page's own guess can be stale if it stayed open over a Sunday night).
  const [startedOn, setStartedOn] = useState<string | null>(null);
  const book = useRef(clientIdBook());
  const [setting, setSetting] = useState(false);
  const [newPieces, setNewPieces] = useState("");
  const [setSaved, setSetSaved] = useState<string | null>(null);
  const [setErr, setSetErr] = useState<string | null>(null);
  const typed = Number(newPieces);
  const valid = newPieces.trim() !== "" && Number.isInteger(typed) && typed >= 1 && typed <= 14;
  // "Đã đạt thì giữ" (03/12): the server decides; this only tells the adult before they press.
  const keepsMet = valid && view.goal !== null && view.count >= view.goal && typed > view.goal;

  async function setNow() {
    if (busy) return;
    if (!valid) {
      setSetErr(c.setBadPieces);
      return;
    }
    const n = typed;
    setBusy(true);
    setSetErr(null);
    try {
      const res = await fetch(`/api/learners/${learnerId}/goals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pieces: n, client_id: book.current.idFor({ set: learnerId, week: view.week, pieces: n }) }),
      });
      book.current.settle({ ok: res.ok, status: res.status });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        setSetErr(err?.error === "bad_pieces" ? c.setBadPieces : c.errors[err?.error ?? ""] ?? c.errors.generic ?? "");
        return;
      }
      const ok = (await res.json().catch(() => null)) as { applies_from?: string } | null;
      setSetting(false);
      setStartedOn(null);
      setSetSaved(ok?.applies_from && ok.applies_from !== view.week ? c.savedFrom(ddmm(ok.applies_from)) : c.savedNow);
      router.refresh();
    } catch {
      book.current.settle({ ok: false, status: 0 });
      setSetErr(c.errors.generic ?? "");
    } finally {
      setBusy(false);
    }
  }

  async function decide(action: "accept" | "adjust") {
    if (!view.pending || busy) return;
    const n = Number(pieces);
    if (action === "adjust" && (!Number.isInteger(n) || n < 1 || n > 14 || n === view.pending.pieces)) {
      setProblem(c.errors.bad_pieces ?? "");
      return;
    }
    setBusy(true);
    setProblem(null);
    const body = action === "accept" ? { action } : { action, pieces: n };
    try {
      const res = await fetch(`/api/learners/${learnerId}/goals/${view.pending.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, client_id: book.current.idFor({ goal: view.pending.id, ...body }) }),
      });
      book.current.settle({ ok: res.ok, status: res.status });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        setProblem(c.errors[err?.error ?? ""] ?? c.errors.generic ?? "");
        return;
      }
      const ok = (await res.json().catch(() => null)) as { applies_from?: string } | null;
      if (ok?.applies_from) setStartedOn(ok.applies_from);
      setSetSaved(null);
      setAdjusting(false);
      router.refresh();
    } catch {
      book.current.settle({ ok: false, status: 0 });
      setProblem(c.errors.generic ?? "");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="goal-box" className="rounded-2xl border border-line bg-white p-4" aria-labelledby="goal-box-title" data-testid="goal-box">
      <h2 id="goal-box-title" className="text-lg font-semibold">{c.title}</h2>
      <p className="mt-1 text-sm" data-testid="goal-box-line">
        {view.goal === null ? c.thisWeekNoGoal(view.count) : c.thisWeek(view.count, view.goal, view.streak)}
      </p>
      {startedOn ? <p className="mt-1 text-sm font-semibold" role="status" data-testid="goal-box-saved">{c.savedFrom(ddmm(startedOn))}</p> : null}
      {setSaved && !startedOn ? <p className="mt-1 text-sm font-semibold" role="status" data-testid="goal-box-set-saved">{setSaved}</p> : null}
      {view.upcoming ? <p className="mt-1 text-sm text-muted" data-testid="goal-box-upcoming">{c.upcoming(view.upcoming.pieces, ddmm(view.upcoming.from))}</p> : null}
      {view.pending ? (
        <div className="mt-3 rounded-xl border-2 border-amber-300 bg-amber-50 p-3" data-testid="goal-box-pending">
          <p className="font-semibold">{c.proposal(view.pending.pieces)}</p>
          <p className="mt-1 text-sm text-muted">{c.startsOn(ddmm(view.nextMonday))}</p>
          {canDecide ? (
            adjusting ? (
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-1 text-sm font-semibold">
                  {c.adjustLabel}
                  <input type="number" inputMode="numeric" min={1} max={14} value={pieces} onChange={(e) => setPieces(e.target.value)} data-testid="goal-adjust-input" className="min-h-11 w-28 rounded-xl border border-line px-3 text-[16px]" />
                </label>
                <button type="button" disabled={busy} onClick={() => decide("adjust")} data-testid="goal-adjust-save" className={`${BTN} bg-accent text-white disabled:opacity-60`}>{busy ? c.saving : c.adjustSave}</button>
                <button type="button" disabled={busy} onClick={() => { setAdjusting(false); setProblem(null); }} className={`${BTN} border border-line bg-white`}>{c.cancel}</button>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap gap-3">
                <button type="button" disabled={busy} onClick={() => decide("accept")} data-testid="goal-accept" className={`${BTN} bg-accent text-white disabled:opacity-60`}>{busy ? c.saving : c.accept(view.pending.pieces)}</button>
                <button type="button" disabled={busy} onClick={() => setAdjusting(true)} data-testid="goal-adjust" className={`${BTN} border border-line bg-white`}>{c.adjust}</button>
              </div>
            )
          ) : (
            <p className="mt-2 text-sm font-semibold" data-testid="goal-box-parent-note">{c.parentWaiting}</p>
          )}
          {problem ? <p role="alert" className="mt-2 text-sm font-semibold text-[#8a1f11]" data-testid="goal-box-problem">{problem}</p> : null}
        </div>
      ) : view.goal === null && !view.upcoming ? (
        <p className="mt-2 text-sm text-muted">{c.noGoalHint}</p>
      ) : null}
      {canSet ? (
        setting ? (
          <div className="mt-3 rounded-xl border border-line bg-[#fbfbf8] p-3" data-testid="goal-set-form">
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-sm font-semibold">
                {c.setLabel}
                <input type="number" inputMode="numeric" min={1} max={14} value={newPieces} onChange={(e) => setNewPieces(e.target.value)} data-testid="goal-set-input" className="min-h-11 w-28 rounded-xl border border-line px-3 text-[16px]" />
              </label>
              <button type="button" disabled={busy} onClick={setNow} data-testid="goal-set-save" className={`${BTN} bg-accent text-white disabled:opacity-60`}>
                {busy ? c.saving : valid ? c.setSave(typed) : c.setSaveBare}
              </button>
              <button type="button" disabled={busy} onClick={() => { setSetting(false); setSetErr(null); }} className={`${BTN} border border-line bg-white`}>{c.cancel}</button>
            </div>
            {keepsMet ? (
              <p className="mt-2 text-sm font-semibold" data-testid="goal-set-keeps-met">{c.setKeepsMet(ddmm(view.nextMonday))}</p>
            ) : (
              <p className="mt-2 text-sm text-muted">{c.setNote(ddmm(view.week))}</p>
            )}
            {view.upcoming && !keepsMet ? <p className="mt-1 text-sm font-semibold" data-testid="goal-set-replaces">{c.setReplaces(view.upcoming.pieces, ddmm(view.upcoming.from))}</p> : null}
            {view.pending ? <p className="mt-1 text-sm text-muted" data-testid="goal-set-answers">{c.setAnswers(view.pending.pieces)}</p> : null}
            {setErr ? <p role="alert" className="mt-2 text-sm font-semibold text-[#8a1f11]" data-testid="goal-set-problem">{setErr}</p> : null}
          </div>
        ) : (
          <button type="button" onClick={() => { setNewPieces(String(view.goal ?? view.pending?.pieces ?? "")); setSetting(true); setSetErr(null); setSetSaved(null); }} data-testid="goal-set-open" className={`${BTN} mt-3 border border-line bg-white`}>
            {view.goal === null ? c.setOpen : c.setChange}
          </button>
        )
      ) : null}
      <p className="mt-3 text-[13px] text-muted">{alias}: {c.countsHint}</p>
    </section>
  );
}
