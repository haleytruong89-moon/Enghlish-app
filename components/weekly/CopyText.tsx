"use client";

import { useState } from "react";
import { weeklySummaryCopy as c } from "@/lib/copy/vi";

/** "Sao chép" for a plain text (Zalo). Without a clipboard, the text is shown in a box to copy by hand. `id` names the test ids. */
export function CopyText({ text, label, id, primary = true }: { text: string; label: string; id: string; primary?: boolean }) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  async function copy() {
    try {
      if (!navigator.clipboard) throw new Error("no clipboard");
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("manual");
    }
  }
  return (
    <div className="flex flex-col gap-2 print:hidden">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={copy} data-testid={`${id}-copy`} className={`inline-flex min-h-11 items-center rounded-xl px-5 font-semibold ${primary ? "bg-accent text-white" : "border border-accent bg-white text-accent"}`}>
          {label}
        </button>
        {state === "copied" ? <p role="status" className="text-sm font-semibold" data-testid={`${id}-copied`}>{c.copied}</p> : null}
      </div>
      {state === "manual" ? (
        <>
          <p role="alert" className="text-sm font-semibold text-[#8a1f11]">{c.manual}</p>
          <textarea readOnly value={text} rows={12} onFocus={(e) => e.currentTarget.select()} data-testid={`${id}-copy-manual`} className="w-full rounded-xl border border-line p-3 text-[16px]" />
        </>
      ) : (
        <details className="text-sm">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-accent">{c.preview}</summary>
          <pre className="whitespace-pre-wrap rounded-xl border border-line bg-[#fbfbf8] p-3 font-sans text-sm" data-testid={`${id}-text`}>{text}</pre>
        </details>
      )}
    </div>
  );
}
