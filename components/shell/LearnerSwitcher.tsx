"use client";
import { GuardedLink as Link } from "@/components/ui/GuardedLink";
import { usePathname } from "next/navigation";
import { shellCopy } from "@/lib/copy/vi";
import { switchHref } from "@/lib/shell/paths";

/** "Nguyên · Track B / An · Track A" (prototype top bar). Switching keeps the part of the app that is open. */
const chip = (on: boolean) =>
  `inline-flex min-h-11 items-center rounded-full border px-4 text-sm no-underline ${on ? "border-accent bg-accent font-semibold text-white" : "border-line bg-white text-ink hover:border-accent"}`;

/** `family`: a parent gets a "Cả nhà" chip first (Đợt 2, audit 01/12): both children on one page; current when no child is picked. */
export function LearnerSwitcher({ options, currentId, family = false }: { options: { id: string; label: string }[]; currentId: string | null; family?: boolean }) {
  const pathname = usePathname() ?? "/";
  return (
    <nav aria-label={shellCopy.switcherLabel} data-testid="learner-switcher" className="flex flex-wrap gap-2">
      {family ? (
        <Link href="/" aria-current={currentId === null ? "true" : undefined} data-testid="learner-option-family" className={chip(currentId === null)}>
          {shellCopy.family}
        </Link>
      ) : null}
      {options.map((o) => (
        <Link
          key={o.id}
          href={switchHref(pathname, o.id)}
          aria-current={o.id === currentId ? "true" : undefined}
          data-testid={`learner-option-${o.id}`}
          className={chip(o.id === currentId)}
        >
          {o.label}
        </Link>
      ))}
    </nav>
  );
}
