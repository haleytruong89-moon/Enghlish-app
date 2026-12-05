import Link from "next/link";
import { fallbackLabels, offAppCopy, resultsCopy as c } from "@/lib/copy/vi";
import { pct, type UnitScore, type WorkScore } from "@/lib/results/score";
import { RANGE_KEYS, type Overview } from "@/lib/results/overview";
import type { OffAppView } from "@/lib/offapp/view";
import { ddmm } from "@/lib/student/week";
import { FirstTryChart } from "./FirstTryChart";
import { Score } from "./Score";
import { WorkList } from "./WorkList";

const O = c.overview;
function Tile({ id, label, value, line }: { id: string; label: string; value: string; line: string | null }) {
  return (
    <div data-testid={id} className="flex flex-col gap-0.5 rounded-xl border border-line bg-white px-4 py-3">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</span>
      <span className="text-2xl font-bold tabular-nums">{value}</span>
      {line ? <span className="text-xs text-muted">{line}</span> : null}
    </div>
  );
}

/**
 * Tiến bộ › Tổng quan: the period chips (PL4), four numbers, the chart, Units, weakest / strongest items, the paper / link / reading part
 * (PL4, its own measure), then every work on one line.
 */
export function OverviewView({ learnerId, overview: o, works, units, tagLabels, offApp }: {
  learnerId: string; overview: Overview; works: WorkScore[]; units: UnitScore[]; tagLabels: Readonly<Record<string, string>>;
  /** undefined = not loaded on this page; null = unreadable. */
  offApp?: OffAppView | null;
}) {
  const r = O.rangeShort[o.range.key] ?? O.rangeShort["4w"]!;
  const name = (k: string) => tagLabels[k] ?? fallbackLabels.tag;
  const list = (ts: Overview["weakest"]) => (ts.length ? ts.map((t) => O.tagLine(name(t.key), c.percent(pct(t.tally) ?? 0))).join(" · ") : O.none);
  // The 6 Units worked on most recently, shown in Unit order (not the 6 highest numbers).
  const recentUnits = new Set(units.filter((u) => /^U\d+$/.test(u.key) && u.lastAt).sort((a, b) => b.lastAt.localeCompare(a.lastAt)).slice(0, 6).map((u) => u.key));
  const shownUnits = units.filter((u) => recentUnits.has(u.key));
  return (
    <div className="flex flex-col gap-4" data-testid="results-overview" data-learner={learnerId} data-range={o.range.key}>
      <nav aria-label={O.rangeLabel} className="flex flex-wrap gap-2" data-testid="overview-ranges">
        {RANGE_KEYS.map((k) => (
          <Link key={k} href={k === "4w" ? `/learners/${learnerId}/progress` : `/learners/${learnerId}/progress?range=${k}`} aria-current={k === o.range.key ? "page" : undefined}
            data-testid={`range-${k}`}
            className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm no-underline ${k === o.range.key ? "border-accent bg-accent font-semibold text-white" : "border-line bg-white text-ink"}`}>
            {O.ranges[k]}
          </Link>
        ))}
      </nav>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="overview-tiles">
        <Tile id="tile-sent" label={O.sentIn(r)} value={String(o.sent.now)} line={o.sent.before === null ? null : O.sentBeforeIn(r, o.sent.before)} />
        <Tile id="tile-firsttry" label={O.firstTryIn(r)} value={o.firstTry.now === null ? O.unknown : c.percent(o.firstTry.now)} line={o.firstTry.diff === null ? null : O.diffIn(r, o.firstTry.diff)} />
        <Tile id="tile-waiting" label={O.waiting} value={o.waiting.works === null ? O.unknown : O.waitingWorks(o.waiting.works)} line={o.waiting.oldestDays === null ? null : O.oldest(o.waiting.oldestDays)} />
        <Tile id="tile-unit" label={O.unit} value={o.main?.currentCode ?? O.unknown} line={o.main ? O.unitDone(o.main.done, o.main.total) : null} />
      </div>
      <p className="-mt-2 text-xs text-muted">{O.sentNote}</p>
      <FirstTryChart points={o.points} />
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-white p-4" data-testid="overview-units">
          <h2 className="text-sm font-semibold">{O.unitsTitle}</h2>
          {shownUnits.length === 0 ? <p className="mt-2 text-sm text-muted">{O.unitsEmpty}</p> : null}
          <ul className="mt-2 flex flex-col gap-2">
            {shownUnits.map((u) => (
              <li key={u.key} className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-2"><b>{u.key}</b><Score t={u.tally} label={u.key} wide /></li>
            ))}
          </ul>
        </section>
        <section className="rounded-xl border border-line bg-white p-4 text-sm" data-testid="overview-tags">
          <h2 className="font-semibold">{O.tagsIn(r)}</h2>
          <p className="mt-2"><b className="text-[#8a3322]">{O.weakest}</b> {list(o.weakest)}</p>
          <p className="mt-1"><b className="text-[#24613d]">{O.strongest}</b> {list(o.strongest)}</p>
        </section>
      </div>
      {offApp !== undefined ? <OffAppSection view={offApp} range={r} tagLabels={tagLabels} /> : null}
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{O.worksTitle}</h2>
        {works.length === 0 ? <p className="text-sm text-muted">{c.empty}</p> : <WorkList works={works} />}
      </section>
    </div>
  );
}

const SHOWN = 8;
/** PL4: paper / link / reading work, its own part (never added to the first-try rate above). */
function OffAppSection({ view, range, tagLabels }: { view: OffAppView | null; range: string; tagLabels: Readonly<Record<string, string>> }) {
  const a = offAppCopy;
  return (
    <section className="rounded-xl border border-line bg-white p-4 text-sm" data-testid="overview-offapp">
      <h2 className="font-semibold">{a.title(range)}</h2>
      <p className="text-xs text-muted">{a.note}</p>
      {view === null ? (
        <p className="mt-2 text-muted">{a.unavailable}</p>
      ) : (
        <>
          <p className="mt-2" data-testid="offapp-sends">{a.sends(view.sends.child, view.sends.adult)}</p>
          <h3 className="mt-3 font-semibold">{a.resultsTitle}</h3>
          {view.results.length === 0 ? (
            <p className="text-muted">{a.resultsEmpty}</p>
          ) : (
            <>
              <ul className="mt-1 flex flex-col gap-0.5" data-testid="offapp-results">
                {view.results.slice(0, SHOWN).map((x) => (
                  <li key={x.id}>
                    {a.resultLine(x.title, ddmm(x.takenOn), x.correct, x.total)}
                    {x.test ? ` · ${a.sourceTest}` : ""}
                    {x.retry ? ` · ${a.retry}` : ""}
                    {x.hint ? ` · ${a.hinted}` : ""}
                  </li>
                ))}
              </ul>
              {view.results.length > SHOWN ? <p className="text-muted">{a.more(view.results.length - SHOWN)}</p> : null}
              {view.total.n > 0 ? <p className="mt-1 font-semibold" data-testid="offapp-total">{a.resultsTotal(view.total.correct, view.total.total, view.total.n)}</p> : null}
              {view.hinted > 0 ? <p className="text-xs text-muted" data-testid="offapp-hinted">{a.hintedNote(view.hinted)}</p> : null}
            </>
          )}
          <h3 className="mt-3 font-semibold">{a.readingTitle}</h3>
          <p className="text-xs text-muted">{a.readingNote}</p>
          {view.reports.length === 0 ? (
            <p className="text-muted">{a.readingEmpty}</p>
          ) : (
            <ul className="mt-1 flex flex-col gap-1" data-testid="offapp-reading">
              {view.reports.map((rep) => (
                <li key={rep.id}>
                  <b>{a.readingMonth(`${rep.month.slice(5, 7)}/${rep.month.slice(0, 4)}`, rep.source)}</b>
                  {": "}
                  {rep.rows.map((row) => {
                    const label = tagLabels[row.tag] ?? fallbackLabels.tag;
                    return row.thin ? a.readingThin(label, row.questions) : a.readingRow(label, row.pct, row.questions);
                  }).join(" · ")}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
