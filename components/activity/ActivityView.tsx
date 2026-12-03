import Link from "next/link";
import { activityCopy as c } from "@/lib/copy/vi";
import type { ActivityDay, ActivityEvent } from "@/lib/activity/timeline";
import { formatClock, formatDay } from "@/lib/review/format";

type Totals = { sent: number | null; activeDays: number | null; seen: number | null; drafts: number | null; sessions: number | null };

const ICON: Record<ActivityEvent["kind"], string> = { sent: "📤", seen: "👀", draft: "✏️", session: "🧑‍🏫" };

function line(e: ActivityEvent): string {
  const title = ("title" in e && e.title) || c.untitled;
  switch (e.kind) {
    case "sent": {
      const base = e.offline ? c.sentOffline(title, c.work(e.work)) : c.sent(title, c.work(e.work));
      // a revision is never the first attempt: "bài sửa" already says it
      const tags = [!e.first && e.work !== "revision" ? c.sentAgain : null, e.replaced ? c.replaced : null, e.retracted ? c.retracted : null].filter(Boolean);
      return tags.length ? `${base} · ${tags.join(" · ")}` : base;
    }
    case "seen":
      return c.seen(title);
    case "draft":
      return c.draft(title, e.filled, e.total);
    case "session":
      return [c.session(e.sessions), e.parentOnly ? c.sessionParentOnly : null, e.units.length ? c.sessionUnits(e.units.join(", ")) : null].filter(Boolean).join(" · ");
  }
}

/** Đợt 4 (PL2): one child's activity, newest day first. Presentational; the page reads after the gate of that child. */
export function ActivityView({ days, totals, span, rangeLabel, olderHref, newerHref, unavailable }: {
  days: ActivityDay[]; totals: Totals; span: number; rangeLabel: string; olderHref: string | null; newerHref: string | null; unavailable: boolean;
}) {
  const num = (v: number | null, f: (n: number) => string) => (v === null ? `${c.totals.unknown}` : f(v));
  return (
    <section className="flex flex-col gap-4" data-testid="activity-view">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-lg font-semibold" data-testid="activity-range">{rangeLabel}</p>
        <nav aria-label={c.rangeNav} className="flex gap-3 text-sm">
          {olderHref ? <Link href={olderHref} data-testid="activity-older" className="inline-flex min-h-11 items-center font-medium text-accent underline">{c.older}</Link> : null}
          {newerHref ? <Link href={newerHref} data-testid="activity-newer" className="inline-flex min-h-11 items-center font-medium text-accent underline">{c.newer}</Link> : null}
        </nav>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" data-testid="activity-totals">
        <li className="rounded-xl border border-line bg-white px-3 py-2 text-sm">{num(totals.sent, c.totals.sent)}</li>
        <li className="rounded-xl border border-line bg-white px-3 py-2 text-sm">{num(totals.activeDays, (n) => c.totals.activeDays(n, span))}</li>
        <li className="rounded-xl border border-line bg-white px-3 py-2 text-sm">{num(totals.seen, c.totals.seen)}</li>
        <li className="rounded-xl border border-line bg-white px-3 py-2 text-sm">{num(totals.sessions, c.totals.sessions)}</li>
      </ul>
      {unavailable ? <p className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-muted" data-testid="activity-unavailable">{c.unavailable}</p> : null}
      {days.length === 0 ? (
        <p className="text-sm text-muted" data-testid="activity-empty">{c.empty}</p>
      ) : (
        <ol className="flex flex-col gap-3" data-testid="activity-days">
          {days.map((d) => (
            <li key={d.day} className="rounded-xl border border-line bg-white px-4 py-3" data-testid={`activity-day-${d.day}`}>
              <h2 className="font-semibold">{formatDay(d.day)}</h2>
              <ul className="mt-1 flex flex-col gap-1 text-sm">
                {d.events.map((e, i) => (
                  <li key={i} className="flex gap-2" data-kind={e.kind}>
                    <span aria-hidden="true">{ICON[e.kind]}</span>
                    <span className="w-12 shrink-0 tabular-nums text-muted">{e.at ? formatClock(e.at) : ""}</span>
                    <span>{line(e)}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
