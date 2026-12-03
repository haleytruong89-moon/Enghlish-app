/** Đợt 4 (PL3): the lines of one child's week summary, as the page shows them and as "Sao chép" copies them. Pure; copy from vi.ts. */
import { weeklySummaryCopy as c } from "@/lib/copy/vi";
import type { WeekSummary } from "./summary";

export function summaryLines(s: WeekSummary, tagLabel: (key: string) => string | null): string[] {
  const u = c.unknownWhat;
  const out: string[] = [];
  out.push(s.goal ? c.goal(s.goal.count, s.goal.goal, s.goal.met) : c.unknown(u.goal));
  out.push(s.activeDays !== null ? c.activeDays(s.activeDays) : c.unknown(u.days));
  if (s.firstTry === null) out.push(c.unknown(u.firstTry));
  else out.push(s.firstTry.pct !== null ? c.firstTry(s.firstTry.pct, s.firstTry.works) : c.firstTryNone);
  if (s.weakest) {
    const label = tagLabel(s.weakest.key);
    if (label) out.push(c.weakest(label, s.weakest.pct)); // a key without a label is never shown as a code
  }
  out.push(s.seen !== null ? c.seen(s.seen) : c.unknown(u.seen));
  out.push(s.sessions !== null ? c.sessions(s.sessions) : c.unknown(u.sessions));
  out.push(s.waitingNow !== null ? c.waitingNow(s.waitingNow) : c.unknown(u.waiting));
  if (s.unit) out.push(c.unit(s.unit));
  return out;
}

/** The whole message: a title line, then one block per child (heading + "• line"). Plain text for Zalo. */
export function weekText(range: string, blocks: readonly { heading: string; lines: readonly string[] }[]): string {
  return [c.textTitle(range), ...blocks.map((b) => [b.heading, ...b.lines.map((l) => `• ${l}`)].join("\n"))].join("\n\n");
}
