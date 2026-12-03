import { notFound } from "next/navigation";
import { ActivityView } from "@/components/activity/ActivityView";
import { ProgressTabs } from "@/components/progress/ProgressTabs";
import { loadActivity, loadLessonDays } from "@/lib/activity/load";
import { buildTimeline } from "@/lib/activity/timeline";
import { activityCopy as c, learnerWithTrack } from "@/lib/copy/vi";
import { addDays, todayVn } from "@/lib/inquiries/dates";
import { ddmm } from "@/lib/student/week";
import { requireLearnerPage } from "@/lib/tutorwork/page";

export const dynamic = "force-dynamic";

const SPAN = 14;
/** "2026-11-30" yes; "2026-02-30" / "x" no. */
const isRealDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
/** How far back the page goes (eng_activity_of reads up to 63 days at once; one page is 14). */
const MAX_BACK = 365;

/** "Hoạt động" (Đợt 4, PL2): a tab of Tiến bộ. 14 VN days ending `?to=` (default today; a year back at most). The child's tutor or the parent. */
export default async function ActivityPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ to?: string | string[] }> }) {
  const { id } = await params;
  const sp = await searchParams;
  // The same gate as Hôm nay of the child: this page shows link / paper work and lessons (sessions load after tutorwork:read).
  const { learner } = await requireLearnerPage(id, "tutorwork:read");
  const today = todayVn();
  const given = Array.isArray(sp.to) ? sp.to[0] : sp.to;
  const raw = given === undefined || given === "" ? undefined : given;
  if (raw !== undefined && (!isRealDay(raw) || raw > today || raw < addDays(today, -MAX_BACK))) notFound();
  const to = raw ?? today;
  const from = addDays(to, -(SPAN - 1));
  const [facts, lessons] = await Promise.all([loadActivity(learner.id, from, to), loadLessonDays(learner.id)]);
  const { days, totals } = buildTimeline(facts, lessons, from, to);
  const base = `/learners/${learner.id}/activity`;
  const newerTo = addDays(to, SPAN);
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5" data-testid="activity-page">
      <div>
        <h1 className="text-2xl font-bold">{c.title(learner.alias)}</h1>
        <p className="mt-1 text-sm text-muted">{learnerWithTrack(learner.alias, learner.trackId)} · {c.intro}</p>
        <ProgressTabs learnerId={learner.id} current="activity" />
      </div>
      <ActivityView
        days={days}
        totals={totals}
        span={SPAN}
        rangeLabel={c.range(ddmm(from), ddmm(to))}
        olderHref={addDays(from, -1) < addDays(today, -MAX_BACK) ? null : `${base}?to=${addDays(from, -1)}`}
        newerHref={to >= today ? null : newerTo >= today ? base : `${base}?to=${newerTo}`}
        unavailable={facts === null}
      />
    </div>
  );
}
