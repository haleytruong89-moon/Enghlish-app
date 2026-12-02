import { familyCopy } from "@/lib/copy/vi";

/** Đợt 2 (PQ2): the words of Tiến bộ explained for a parent, folded so the page stays the same for a quick look. */
export function ProgressGlossary() {
  const g = familyCopy.glossary;
  return (
    <details data-testid="progress-glossary" className="rounded-xl border border-line bg-white px-4 py-2 text-sm">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-accent">{g.title}</summary>
      <dl className="mb-2 grid gap-2">
        {g.items.map(([term, text]) => (
          <div key={term}>
            <dt className="font-semibold">{term}</dt>
            <dd className="text-muted">{text}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
