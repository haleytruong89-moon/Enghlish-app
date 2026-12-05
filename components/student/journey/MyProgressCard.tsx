import { myProgressCopy as c } from "@/lib/copy/vi";
import type { MyProgress } from "@/lib/student/myProgress";
import { ddmm } from "@/lib/student/week";

/**
 * "Tiến bộ của mình" (CL2): bars of the work the child sent each week, and the Units the child is on or finished lately. Every number is a
 * count of the child's own work, inside data-count="work"; dates are <time>. No rate, no score, no comparison (D3). The bars sit in one box
 * of a fixed height (same baseline, heights in proportion); the words sit in a row of their own under them.
 */
export function MyProgressCard({ view }: { view: MyProgress }) {
  const top = Math.max(view.best, 1);
  return (
    <section className="rounded-2xl border border-line bg-white p-5" aria-labelledby="my-progress-title" data-testid="my-progress">
      <h2 id="my-progress-title" className="text-lg font-semibold">{c.title}</h2>
      <p className="text-sm text-muted">{c.intro}</p>
      <ol role="list" className="mt-4 grid grid-cols-5 gap-2" aria-label={c.chartLabel} data-testid="my-progress-weeks">
        {view.weeks.map((w) => (
          <li key={w.week} className="flex min-w-0 flex-col items-center gap-1" data-week={w.week} data-met={w.met ? "yes" : "no"}>
            <span className="text-sm font-semibold" data-count="work">{c.pieces(w.count)}</span>
            <span aria-hidden="true" className="flex h-24 w-full items-end justify-center">
              <span
                className={`w-full max-w-12 rounded-t-lg ${w.count === 0 ? "bg-[#eceee8]" : w.met ? "bg-accent" : "bg-[#9cc3b4]"}`}
                style={{ height: `${w.count === 0 ? 4 : Math.max(8, Math.round((w.count / top) * 100))}%` }}
              />
            </span>
            <span className={`text-center text-xs leading-tight ${w.current ? "font-semibold text-accent" : "text-muted"}`}>
              {w.current ? c.thisWeek : <>{c.weekOf}<br /><time dateTime={w.week}>{ddmm(w.week)}</time></>}
            </span>
            <span className="h-4 text-xs font-semibold text-accent">
              {w.met ? (
                <>
                  <span aria-hidden="true">✓</span>
                  <span className="sr-only">{c.metMark}</span>
                </>
              ) : null}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-[15px]">
        {view.total > 0 ? (
          <>
            {c.totalStart}
            <strong data-count="work">{c.totalCount(view.total)}</strong>
          </>
        ) : (
          <span className="text-muted">{c.empty}</span>
        )}
      </p>
      {view.weeks.some((w) => w.met) ? <p className="text-xs text-muted">✓ {c.metMark}</p> : null}
      <h3 className="mt-4 font-semibold">{c.unitsTitle}</h3>
      <p className="text-xs text-muted">{c.unitsNote}</p>
      {view.units.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-2" data-testid="my-progress-units">
          {view.units.map((u) => (
            <li key={u.code} className={`rounded-full px-3 py-1 text-sm ${u.status === "done" ? "bg-[#e3ece8] font-semibold text-accent" : "border border-line"}`}>
              {u.title} · {c.unitStatus[u.status]}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-muted">{c.unitsEmpty}</p>
      )}
    </section>
  );
}
