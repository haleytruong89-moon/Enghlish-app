import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { DeskView } from "@/components/desk/DeskView";
import { FamilyView } from "@/components/family/FamilyView";
import { StaffShell } from "@/components/shell/StaffShell";
import { StudentDeskShell } from "@/components/student/desk/StudentDeskShell";
import { TodayView } from "@/components/student/desk/TodayView";
import { deskCopy, home, studentDeskCopy } from "@/lib/copy/vi";
import { loadDesk } from "@/lib/desk/load";
import { loadFamilyCard } from "@/lib/family/load";
import { loadTags } from "@/lib/tutorwork/load";
import { loadHome } from "@/lib/home/loadHome";
import { todayVn } from "@/lib/inquiries/dates";
import { revisionsAvailable } from "@/lib/revision/load";
import { loadDeskBase, loadToday } from "@/lib/student/desk";
import { loadMyWeekView } from "@/lib/student/weekLoad";
import { firstParam, toShell } from "@/lib/shell/shell";
import { requireLearnerPage } from "@/lib/tutorwork/page";

export const dynamic = "force-dynamic";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ learner?: string | string[] }> }) {
  const data = await loadHome();
  if (data.kind === "signed-out") redirect("/login");

  if (data.kind === "no-member") {
    return (
      <>
        <AppHeader />
        <main className="mx-auto max-w-xl px-4 py-12">
          <h1 className="text-2xl font-bold">{home.noAccessTitle}</h1>
          <p className="mt-3 text-muted">{home.noAccessBody}</p>
        </main>
      </>
    );
  }

  if (data.kind === "student") {
    // W4b: the child's desk (Hôm nay). Reads through the user client and the eng_my_* functions.
    const [base, today, week] = await Promise.all([loadDeskBase(), loadToday(), loadMyWeekView()]);
    if (base.kind === "login" || today.kind === "login") redirect("/login");
    if (base.kind !== "ok" || today.kind !== "ok") notFound();
    return (
      <StudentDeskShell active="today" learnerId={base.learnerId} seenTimes={(base.seenFirst ?? []).map((r) => r.newsAt)} showTestBadge={base.isTest} tutorReady={base.tutorReady}>
        {today.tasks ? (
          <TodayView alias={base.alias} color={base.color} tasks={today.tasks} practice={today.practice} review={today.review} week={week?.view ?? null} learnerId={base.learnerId} seenTimes={(base.seenFirst ?? []).map((r) => r.newsAt)} />
        ) : (
          <div className="mx-auto max-w-xl py-8">
            <h1 className="text-3xl font-bold" style={{ color: base.color }}>{studentDeskCopy.greeting(base.alias)}</h1>
            <p className="mt-4 text-lg" data-testid="desk-unavailable">{studentDeskCopy.unavailable}</p>
          </div>
        )}
      </StudentDeskShell>
    );
  }

  // Staff (tutor / parent): Bàn làm việc of one child (plan K9), in the workdesk shell.
  const hint = firstParam((await searchParams).learner);
  const shell = toShell(data, hint, await revisionsAvailable());
  if (!shell) redirect("/login"); // unreachable: students returned above
  if (shell.role === "parent" && hint === null && shell.learners.length > 0) {
    // Đợt 2 (audit 01/12, PL1 + D1): a parent opens the app on "Cả nhà" — every child side by side; "/?learner=…" is one child's Hôm nay.
    const today = todayVn(); // one day for the heading and every card
    const entries = await Promise.all(
      shell.learners.map(async (learner) => {
        // Both gates before any admin-client read of this child (the week reads eng_week_facts with the admin client).
        await Promise.all([requireLearnerPage(learner.id, "tutorwork:read"), requireLearnerPage(learner.id, "goals:read")]);
        const [card, tags] = await Promise.all([loadFamilyCard(learner, today), loadTags(learner.trackId).catch(() => [])]);
        return { learner, card, tagLabels: Object.fromEntries(tags.map((t) => [t.key, t.label])) };
      }),
    );
    return (
      <StaffShell shell={{ ...shell, current: null }}>
        <FamilyView entries={entries} todayIso={today} />
      </StaffShell>
    );
  }
  const learner = shell.current;
  if (!learner) {
    return (
      <StaffShell shell={shell}>
        <div data-testid="today-page">
          <h1 className="text-2xl font-bold" data-testid="desk-title">{deskCopy.titleEmpty}</h1>
          <p className="mt-3 text-muted">{shell.role === "parent" ? home.parentSummary(0) : home.tutorEmpty}</p>
        </div>
      </StaffShell>
    );
  }
  // The child comes from the RLS-scoped list; the gate runs anyway before the admin-client loaders of the desk.
  await requireLearnerPage(learner.id, "tutorwork:read");
  await requireLearnerPage(learner.id, "goals:read"); // the goal box and the goal row of Chờ duyệt read eng_week_facts with the admin client
  const desk = await loadDesk(shell, learner);
  return (
    <StaffShell shell={shell}>
      <DeskView shell={shell} learner={learner} data={desk} todayIso={todayVn()} />
    </StaffShell>
  );
}
