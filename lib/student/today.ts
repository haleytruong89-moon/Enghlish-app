/** W4b · Hôm nay (plan 3.1): the order of the child's tasks, the "Làm tiếp" card, the line "còn n việc · khoảng m phút". Pure. */
import { weekdayNames } from "@/lib/copy/vi";
import { addDays, todayVn } from "@/lib/inquiries/dates";
import type { Task } from "./types";

/** Can the child open this in the app (or in its own card)? A step with the tutor / on paper is listed but never opened. */
export function isOpenable(t: Task): boolean {
  return t.doable;
}

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Order: revisions first → work with a draft (newest draft first) → earliest due date (no due date last) → earliest opening date → title.
 * Not a score of any kind: it only decides what to show first.
 */
export function sortTasks(tasks: readonly Task[]): Task[] {
  const rank = (t: Task) => (t.kind === "revision" ? 0 : t.hasDraft && t.doable ? 1 : 2);
  return [...tasks].sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra - rb;
    if (ra === 1) {
      const d = byText(b.draftAt ?? "", a.draftAt ?? "");
      if (d !== 0) return d;
    }
    const due = a.dueOn === b.dueOn ? 0 : a.dueOn === null ? 1 : b.dueOn === null ? -1 : byText(a.dueOn, b.dueOn);
    if (due !== 0) return due;
    return byText(a.opensOn, b.opensOn) || byText(a.title, b.title);
  });
}

export type Continue = { task: Task; /** true = "Làm tiếp" (a draft exists), false = "Việc tiếp theo". */ resume: boolean };

/**
 * 02/12 (audit CQ1, parent D4): a task whose due date has passed (not a revision) leaves the top of Hôm nay for its own group "Bài từ những ngày
 * trước", below the work of now. Nothing is hidden and the child never reads the words "quá hạn" (UX_COPY_GUIDE: the child never sees them);
 * an adult removes work that is no longer needed.
 */
export function isEarlier(t: Task, today: string): boolean {
  // A piece given today with a due date already past (homework logged after the class) is work of now: the later of due and opening day counts.
  const last = t.dueOn !== null && t.dueOn > t.opensOn ? t.dueOn : t.opensOn;
  return t.doable && t.kind !== "revision" && t.dueOn !== null && last < today;
}

export type TodayGroups = { main: Task[]; earlier: Task[]; off: Task[] };

/** main = what to do now (sortTasks order); earlier = past due, the most recent due date first; off = with the tutor / on paper. */
export function groupToday(tasks: readonly Task[], today: string): TodayGroups {
  const sorted = sortTasks(tasks);
  const earlier = sorted.filter((t) => isEarlier(t, today)).sort((a, b) => byText(b.dueOn ?? "", a.dueOn ?? ""));
  return { main: sorted.filter((t) => t.doable && !isEarlier(t, today)), earlier, off: sorted.filter((t) => !t.doable) };
}

/**
 * The "Làm tiếp" card: a task of the app with a draft (newest edit); none → "Việc tiếp theo" = the first openable task of the list. Work of now comes
 * before earlier work (a draft left on a task from last week no longer holds the card); only when there is nothing of now does earlier work get it.
 */
export function pickContinue(tasks: readonly Task[], today: string): Continue | null {
  const { main, earlier } = groupToday(tasks, today);
  const draft = (t: Task) => t.hasDraft && t.doable && t.activityId !== null;
  const resumed = main.find(draft);
  if (resumed) return { task: resumed, resume: true };
  // A draft touched today or yesterday keeps "Làm tiếp" even if its due date just passed (saved at 23:50, opened at 00:05).
  const recent = earlier.find((t) => draft(t) && t.draftAt !== null && todayVn(new Date(t.draftAt)) >= addDays(today, -1));
  if (recent) return { task: recent, resume: true };
  const next = main.find(isOpenable);
  if (next) return { task: next, resume: false };
  const oldDraft = earlier.find(draft);
  if (oldDraft) return { task: oldDraft, resume: true };
  const old = earlier.find(isOpenable);
  return old ? { task: old, resume: false } : null;
}

/**
 * 02/12 (audit CQ3): the lead of Hôm nay counts the work of now only (count + minutes), and says apart how many are from earlier days, so a
 * pile of old work no longer reads as "khoảng 97 phút". `summarize` below stays the whole count (= eng_my_today_count, Study Launcher).
 */
export function summarizeToday(tasks: readonly Task[], today: string): { count: number; minutes: number | null; earlier: number } {
  const { main, earlier } = groupToday(tasks, today);
  return { ...summarize(main), earlier: earlier.length };
}

/**
 * "Còn n việc · khoảng m phút": n = the tasks the child can do in the app (a step with the tutor / on paper is listed apart and not counted — the same
 * number as eng_my_today_count); m = the minutes that are known (link / PDF work has none); null = no minutes known.
 */
export function summarize(tasks: readonly Task[]): { count: number; minutes: number | null } {
  const open = tasks.filter((t) => t.doable);
  const known = open.map((t) => t.timeMin).filter((m): m is number => typeof m === "number" && m > 0);
  return { count: open.length, minutes: known.length > 0 ? known.reduce((a, b) => a + b, 0) : null };
}

/**
 * Where a task opens. Link / PDF work opens in its own card on the same page (anchor); when the page has no card for it (the card list holds the
 * newest 40 only) it opens its own page /done/[id].
 */
export function taskHref(t: Task, hasCard = true): string | null {
  if (!t.doable) return null;
  if (t.assignmentId) return hasCard ? `#task-${t.assignmentId}` : `/done/${t.assignmentId}`;
  return t.activityId ? `/activities/${t.activityId}` : null;
}

export function taskKey(t: Task): string {
  return t.assignmentId ?? t.activityId ?? `${t.kind}-${t.title}`;
}

/** "20/11" and the weekday of an ISO date (a plain calendar date, no time zone involved). */
export function dayParts(iso: string): { weekday: string; ddmm: string } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  return { weekday: weekdayNames[d.getUTCDay()]!, ddmm: `${iso.slice(8, 10)}/${iso.slice(5, 7)}` };
}
