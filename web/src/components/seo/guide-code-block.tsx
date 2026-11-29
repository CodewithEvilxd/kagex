"use client";

import { CopyButton, useCopy } from "@/components/ui/copy-button";

export function GuideCodeBlock({ title, code }: { title: string; code: string }) {
  const { copied, copy } = useCopy(code);

  return (
    <section className="mt-8 overflow-hidden rounded-[14px] border-[2px] border-ink bg-bg shadow-[4px_5px_0_var(--sk-soft)]">
      <div className="flex items-center justify-between border-b border-line bg-chip/70 px-4 py-2">
        <span className="font-mono text-[11.5px] font-bold text-ink">{title}</span>
        <CopyButton copied={copied} onCopy={copy} label={title} />
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-[1.65] text-ink">
        <code>{code}</code>
      </pre>
    </section>
  );
}
