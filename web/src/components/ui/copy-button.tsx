"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { copyText } from "@/lib/clipboard";
import { at, isReducedMotion, kira, ticks } from "@/lib/sakuga-fx";
import { CandyButton } from "@/components/ui/candy-button";
import { showSakugaToast } from "@/components/ui/sakuga-toast";
import { cn } from "@/lib/utils";

export function useCopy(text: string, toastMessage?: string) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = useCallback(async () => {
    if (!(await copyText(text))) return;
    setCopied(true);
    if (toastMessage) showSakugaToast(toastMessage);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1600);
  }, [text, toastMessage]);
  return { copied, copy };
}

export function CopyButton({
  copied,
  onCopy,
  label,
  toastText,
  className,
}: {
  copied: boolean;
  onCopy: () => void;
  label: string;
  toastText?: string;
  className?: string;
}) {
  return (
    <CandyButton
      active={copied}
      onClick={(e) => {
        e.stopPropagation();
        onCopy();
        showSakugaToast(toastText ?? `Copied ${label}!`);
        if (!isReducedMotion()) {
          const c = at(e.currentTarget);
          kira(c.x + c.w / 2, c.y - c.h / 2, { r: 12, life: 0.65 });
          ticks(c.x, c.y - c.h / 2 - 4, { dir: -Math.PI / 2, n: 2, r: 4, len: 11 });
        }
      }}
      aria-label={copied ? `${label} copied` : `Copy ${label}`}
      className={cn("h-7.5 px-3 font-sans text-[12px]", className)}
    >
      <span aria-hidden="true" className="inline-flex items-center gap-1">
        {copied ? (
          <>
            <svg viewBox="0 0 14 14" className="size-3.5 fill-none stroke-acc stroke-[3]" aria-hidden="true">
              <path d="M2.5 7.5 5.5 10.5 11.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>Copied</span>
          </>
        ) : (
          <span>Copy</span>
        )}
      </span>
      <span className="sr-only" aria-live="polite">
        {copied ? "Copied to clipboard" : ""}
      </span>
    </CandyButton>
  );
}
