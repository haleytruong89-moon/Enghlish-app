import Link from "next/link";
import { weeklySummaryCopy as c } from "@/lib/copy/vi";
import { safeColor } from "@/lib/home/visible";
import { CopyText } from "./CopyText";

export type WeekBlock = { id: string; heading: string; color: string | null; lines: string[] };

/** "Tổng kết tuần" (Đợt 4, PL3 + D5): one block per child, never ranked or compared; the same lines are what "Sao chép" copies. */
export function WeekSummaryView({ range, running, blocks, text, olderHref, newerHref }: {
  range: string; running: boolean; blocks: WeekBlock[]; text: string; olderHref: string | null; newerHref: string | null;
}) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5" data-testid="week-page">
      <div>
        <h1 className="text-2xl font-bold">{c.title}</h1>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <p className="text-lg font-semibold" data-testid="week-range">{range}</p>
          <nav aria-label={c.weekNav} className="flex gap-3 text-sm print:hidden">
            {olderHref ? <Link href={olderHref} data-testid="week-older" className="inline-flex min-h-11 items-center font-medium text-accent underline">{c.older}</Link> : null}
            {newerHref ? <Link href={newerHref} data-testid="week-newer" className="inline-flex min-h-11 items-center font-medium text-accent underline">{c.newer}</Link> : null}
          </nav>
        </div>
        <p className="mt-1 max-w-3xl text-sm text-muted">{c.intro}</p>
        {running ? <p className="mt-1 text-sm text-muted" data-testid="week-running">{c.running}</p> : null}
      </div>
      <CopyText text={text} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {blocks.map((b) => (
          <section key={b.id} data-testid={`week-block-${b.id}`} className="rounded-2xl border border-line bg-white p-4">
            <h2 className="text-xl font-bold" style={{ color: safeColor(b.color) }}>{b.heading}</h2>
            <ul className="mt-2 flex flex-col gap-1 text-sm">
              {b.lines.map((l) => (
                <li key={l}>• {l}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
