import { notFound } from "next/navigation";
import { StaffShell } from "@/components/shell/StaffShell";
import { WeekSummaryView } from "@/components/weekly/WeekSummaryView";
import { loadActivity, loadLessonDays } from "@/lib/activity/load";
import { loadNeedCount } from "@/lib/assigned/needCount";
import { learnerWithTrack, weeklySummaryCopy as c } from "@/lib/copy/vi";
import { todayVn } from "@/lib/inquiries/dates";
import { loadResults } from "@/lib/results/load";
import { requireShell } from "@/lib/shell/load";
import { firstParam } from "@/lib/shell/shell";
import { addDays, addWeeks, ddmm, weekStartVn, type IsoDate } from "@/lib/student/week";
import { loadWeekFactsFor } from "@/lib/student/weekLoad";
import { loadTags } from "@/lib/tutorwork/load";
import { requireLearnerPage } from "@/lib/tutorwork/page";
import { buildWeekSummary, WEEKS_BACK } from "@/lib/weekly/summary";
import { summaryLines, weekText } from "@/lib/weekly/text";

export const dynamic = "force-dynamic";

/** A Monday between the oldest offered week and this week ("2026-13-45" or a Tuesday is not). */
function isOfferedWeek(raw: string, thisWeek: string, oldest: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || !Number.isFinite(Date.parse(`${raw}T00:00:00Z`)) || new Date(`${raw}T00:00:00Z`).toISOString().slice(0, 10) !== raw) return false;
  return weekStartVn(`${raw}T12:00:00+07:00`) === raw && raw <= thisWeek && raw >= oldest;
}

/** "Tổng kết tuần" (Đợt 4, PL3 + D5): every child of the adult, one block each, for a week (`?w=` = its Monday, this week and 4 before). */
export default async function WeekPage({ searchParams }: { searchParams: Promise<{ w?: string | string[] }> }) {
  const sp = await searchParams;
  const shell = await requireShell(null);
  const today = todayVn();
  const thisWeek = weekStartVn(`${today}T12:00:00+07:00`);
  const oldest = addWeeks(thisWeek, -WEEKS_BACK);
  const raw = firstParam(sp.w);
  if (raw !== null && !isOfferedWeek(raw, thisWeek, oldest)) notFound();
  const week = (raw ?? thisWeek) as IsoDate;
  const end = addDays(week, 6);
  const rows = await Promise.all(
    shell.learners.map(async (learner) => {
      // Both gates before any admin-client read of this child.
      await Promise.all([requireLearnerPage(learner.id, "tutorwork:read"), requireLearnerPage(learner.id, "goals:read")]);
      const [facts, activity, results, sessions, need, tags] = await Promise.all([
        loadWeekFactsFor(learner.id),
        loadActivity(learner.id, week, end > today ? today : end),
        loadResults(learner.id, today).catch(() => null),
        loadLessonDays(learner.id),
        loadNeedCount(learner.id, today).catch(() => null),
        loadTags(learner.trackId).catch(() => []),
      ]);
      const labels = new Map(tags.map((t) => [t.key, t.label]));
      const summary = buildWeekSummary({ week, facts, activity, works: results?.works ?? null, sessions, need, unit: results?.main?.currentCode ?? null });
      return { id: learner.id, alias: learner.alias, heading: learnerWithTrack(learner.alias, learner.trackId), color: learner.color, lines: summaryLines(summary, (k) => labels.get(k) ?? null) };
    }),
  );
  const range = c.range(ddmm(week), ddmm(end));
  // Each block copies only its own child; "cả nhà" only for a parent with two or more children (the family group).
  const withText = rows.map((b) => ({ ...b, text: weekText(range, [b]) }));
  const older = addWeeks(week, -1);
  const newer = addWeeks(week, 1);
  return (
    <StaffShell shell={shell.role === "parent" ? { ...shell, current: null } : shell}>
      <WeekSummaryView
        range={range}
        running={week === thisWeek}
        blocks={withText}
        allText={shell.role === "parent" && rows.length > 1 ? weekText(range, rows) : null}
        olderHref={older >= oldest ? `/week?w=${older}` : null}
        newerHref={week >= thisWeek ? null : newer === thisWeek ? "/week" : `/week?w=${newer}`}
      />
    </StaffShell>
  );
}
