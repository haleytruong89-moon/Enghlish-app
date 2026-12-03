import Link from "next/link";
import { fallbackLabels, familyCopy as c, home, learnerWithTrack, weeklySummaryCopy } from "@/lib/copy/vi";
import type { FamilyCard as Card } from "@/lib/family/card";
import { safeColor, type LearnerSummary } from "@/lib/home/visible";
import { formatDay } from "@/lib/review/format";
import { deskHref } from "@/lib/shell/paths";
import { ddmm } from "@/lib/student/week";

export type FamilyEntry = { learner: LearnerSummary; card: Card; tagLabels: Record<string, string> };

const weekday = (iso: string) => c.activity.weekday[new Date(`${iso}T00:00:00Z`).getUTCDay()] ?? "";
const BOX = "rounded-xl border border-line bg-[#fbfbf8] px-3.5 py-3";
const H = "text-xs font-semibold uppercase tracking-wide text-muted";

/**
 * "Cả nhà" (Đợt 2, audit 01/12, PL1 + D1): the parent's home, one card per child side by side. Each card stands alone — no ranking,
 * no column that compares the two (CLAUDE.md). Presentational: the page loads every card after the gate of that child.
 */
export function FamilyView({ entries, todayIso }: { entries: FamilyEntry[]; todayIso: string }) {
  return (
    <div className="flex flex-col gap-5" data-testid="family-page">
      <div>
        <h1 className="text-2xl font-bold" data-testid="desk-title">{c.title}</h1>
        <p className="mt-1 text-sm text-muted">{formatDay(todayIso)} · {home.parentSummary(entries.length)}</p>
        <p className="mt-1 max-w-3xl text-sm text-muted">{c.intro}</p>
        <Link href="/week" data-testid="family-week-link" className="mt-1 inline-flex min-h-11 items-center font-semibold text-accent underline">{weeklySummaryCopy.link}</Link>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {entries.map((e) => (
          <FamilyCardView key={e.learner.id} entry={e} />
        ))}
      </div>
    </div>
  );
}

function FamilyCardView({ entry: { learner, card, tagLabels } }: { entry: FamilyEntry }) {
  const id = learner.id;
  return (
    <section data-testid={`family-card-${id}`} aria-labelledby={`family-name-${id}`} className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={`family-name-${id}`} className="text-xl font-bold" style={{ color: safeColor(learner.color) }}>
          {learnerWithTrack(learner.alias, learner.trackId)}
        </h2>
        <Link href={deskHref(id)} data-testid={`family-open-${id}`} className="inline-flex min-h-11 items-center font-medium text-accent underline">
          {c.open(learner.alias)}
        </Link>
      </div>

      <div className={BOX} data-testid="family-week">
        <p className={H}>{c.week.title}</p>
        {card.week ? (
          <p className="mt-1">
            <span className="text-lg font-bold">{c.week.count(card.week.count, card.week.goal)}</span>
            <span className="ml-2 text-sm text-muted" data-verdict={card.week.verdict}>· {c.week.verdict[card.week.verdict]}</span>
            {card.week.goal === null ? (
              <Link href={`${deskHref(id)}#goal-box`} data-testid={`family-set-goal-${id}`} className="ml-2 inline-flex min-h-11 items-center text-sm font-medium text-accent underline">{c.week.set}</Link>
            ) : null}
          </p>
        ) : (
          <p className="mt-1 text-sm text-muted">{c.week.unknown}</p>
        )}
      </div>

      <div className={BOX} data-testid="family-activity">
        <p className={H}>{c.activity.title}</p>
        {card.activity ? (
          <>
            <ol className="mt-2 grid grid-cols-7 gap-1.5" aria-label={c.activity.title}>
              {card.activity.map((d) => (
                <li key={d.day} aria-label={c.activity.dotLabel(`${weekday(d.day)} ${ddmm(d.day)}`, d.sends)} className="flex flex-col items-center gap-1">
                  <span className={`flex h-9 w-full items-center justify-center rounded-lg text-sm font-bold ${d.sends > 0 ? "bg-accent text-white" : "border border-line bg-white text-muted"}`}>
                    {d.sends > 0 ? d.sends : "·"}
                  </span>
                  <span className="text-[11px] text-muted">{weekday(d.day)}</span>
                </li>
              ))}
            </ol>
            <p className="mt-2 text-sm" data-testid="family-last-send">{card.lastSend === "never" ? c.activity.never : card.lastSend ? c.activity.last(card.lastSend.daysAgo) : c.activity.lastUnknown}</p>
            <p className="mt-1 text-xs text-muted">{c.activity.note}</p>
            <p className="text-sm">
              <Link href={`/learners/${id}/activity`} data-testid={`family-activity-${id}`} className="inline-flex min-h-11 items-center font-medium text-accent underline">{c.activity.more}</Link>
            </p>
          </>
        ) : (
          <p className="mt-1 text-sm text-muted">{c.activity.unknown}</p>
        )}
      </div>

      <div className={BOX} data-testid="family-result">
        <p className={H}>{c.result.title}</p>
        {card.result ? (
          <ul className="mt-1 flex flex-col gap-1 text-sm">
            {card.result.now !== null ? (
              <li>
                <span className="text-lg font-bold">{c.result.firstTry(card.result.now)}</span>
                {card.result.diff !== null ? <span className="ml-2 text-muted">· {c.result.diff(card.result.diff)}</span> : null}
              </li>
            ) : (
              <li className="text-muted">{c.result.noData}</li>
            )}
            <li className="text-muted">{c.result.sent(card.result.sent)}</li>
            {card.weakest ? <li data-testid="family-weakest">{c.result.weakest(tagLabels[card.weakest.key] ?? fallbackLabels.tag, card.weakest.pct)}</li> : null}
            {card.unit ? (
              <li>{card.unit.code ? c.result.unit(card.unit.code, card.unit.done, card.unit.total) : c.result.unitNoCurrent(card.unit.done, card.unit.total)}</li>
            ) : null}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-muted">{c.result.unknown}</p>
        )}
        <p className="mt-2 text-sm">
          <Link href={`/learners/${id}/progress`} className="font-medium text-accent underline">{c.progress}</Link>
        </p>
      </div>

      <div className={BOX} data-testid="family-waiting">
        <p className={H}>{c.waiting.title}</p>
        <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="font-semibold">{c.waiting.child}</dt>
          <dd data-testid="family-wait-child">{card.child ? c.waiting.childLine(card.child.doing, card.child.overdue) : c.waiting.unknown}</dd>
          <dt className="font-semibold">{c.waiting.tutor}</dt>
          <dd data-testid="family-wait-tutor">
            {card.tutor.need !== null ? c.waiting.tutorNeed(card.tutor.need, card.tutor.oldestDays) : c.waiting.unknown}
            {card.tutor.sessions !== null ? (
              <span className="block text-muted">{c.waiting.sessions(card.tutor.sessions, card.tutor.lastSession ? ddmm(card.tutor.lastSession) : null)}</span>
            ) : null}
          </dd>
        </dl>
        <p className="mt-2 text-sm">
          <Link href={`/learners/${id}/assigned`} className="font-medium text-accent underline">{c.work}</Link>
        </p>
      </div>
    </section>
  );
}
