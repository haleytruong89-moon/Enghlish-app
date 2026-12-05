import Link from "next/link";
import { ProgressTabs } from "@/components/progress/ProgressTabs";
import { parseResultTab, ResultsView } from "@/components/results/ResultsView";
import { learnerWithTrack, resultsCopy as c } from "@/lib/copy/vi";
import { todayVn } from "@/lib/inquiries/dates";
import { loadResults, type ResultsData } from "@/lib/results/load";
import { buildOverview, overviewRange, parseRange, worksInRange } from "@/lib/results/overview";
import { byTag } from "@/lib/results/score";
import { loadOffApp } from "@/lib/offapp/load";
import { buildOffApp } from "@/lib/offapp/view";
import { loadNeedCount } from "@/lib/assigned/needCount";
import { loadTags } from "@/lib/tutorwork/load";
import { requireLearnerPage } from "@/lib/tutorwork/page";
import { ProgressGlossary } from "@/components/family/ProgressGlossary";
import { deskHref } from "@/lib/shell/paths";

export const dynamic = "force-dynamic";

/** "Tiến bộ" (hướng B; was "Kết quả", 26/11): what the child got right, by test / Unit / knowledge item. "Việc nên làm" lives on Hôm nay (one line points there). The child's tutor or the parent. */
export default async function ProgressPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string | string[]; range?: string | string[] }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { learner, member } = await requireLearnerPage(id, "studio:read");
  const tab = parseResultTab(Array.isArray(sp.tab) ? sp.tab[0] : sp.tab);
  const today = todayVn(); // one day for every number of the page
  // PL4: the period of Tổng quan (4 tuần · 12 tuần · năm học từ 01/09); an unknown value is 4 tuần.
  const range = overviewRange(parseRange(Array.isArray(sp.range) ? sp.range[0] : sp.range), today);
  // The paper / link / reading part reads with the admin client: the same gate as Hôm nay first (tutor or parent of this child).
  if (tab === "overview") await requireLearnerPage(id, "tutorwork:read");
  const [data, tags, need, offFacts] = await Promise.all([
    loadResults(learner.id, today).catch((): ResultsData | null => null),
    loadTags(learner.trackId).catch(() => []),
    loadNeedCount(learner.id, today).catch(() => null),
    tab === "overview" ? loadOffApp(learner.id, range.start) : Promise.resolve(undefined),
  ]);
  const tagLabels = Object.fromEntries(tags.map((t) => [t.key, t.label]));
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5" data-testid="progress-page">
      <div>
        <h1 className="text-2xl font-bold">{c.title(learner.alias)}</h1>
        <p className="mt-1 text-sm text-muted">{learnerWithTrack(learner.alias, learner.trackId)} · {c.intro}</p>
        <ProgressTabs learnerId={learner.id} current={tab} />
        {member.role === "parent" ? <div className="mt-2"><ProgressGlossary /></div> : null}
        {tab === "tag" ? (
          <Link href={`/learners/${learner.id}/knowledge`} data-testid="results-knowledge-link" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-accent underline">
            {c.knowledgeLink}
          </Link>
        ) : null}
      </div>
      {data && data.allActions.length > 0 ? (
        <Link href={`${deskHref(learner.id)}#viec-nen-lam`} data-testid="progress-actions-line" className="inline-flex min-h-11 items-center self-start rounded-xl bg-[#FBF1DC] px-4 text-sm font-semibold text-[#6B4600] no-underline">
          {c.overview.actionsLine(data.allActions.length)}
        </Link>
      ) : null}
      {data === null ? (
        <p className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-muted" data-testid="results-unavailable">{c.unavailable}</p>
      ) : (
        <ResultsView
          learnerId={learner.id}
          tab={tab}
          works={data.works}
          units={data.units}
          tags={data.tags}
          tagLabels={tagLabels}
          // Knowledge items of Tổng quan follow the chosen period (the Mục kiến thức tab keeps every counted work).
          overview={buildOverview(data.works, byTag(worksInRange(data.works, range, today)), data.main, today, need, range)}
          offApp={offFacts === undefined ? undefined : offFacts === null ? null : buildOffApp(offFacts, range.start, today)}
        />
      )}
    </div>
  );
}
