"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface PopButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: "primary" | "light";
}

/**
 * PopButton — Adapted from Ashutoshx7/VengeanceUI pop-button
 * styled as a tactile 3D extruded parallelogram push-button themed to Kagex.
 */
export function PopButton({ className, tone = "light", children, type = "button", ...props }: PopButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center rounded-[8px] border-[2.4px] border-ink px-5 py-2 font-mono text-[12.5px] font-bold -skew-x-12 transition-all duration-150 ease-[cubic-bezier(0,0,0.58,1)] focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-acc",
        tone === "primary"
          ? "bg-pri text-white shadow-[0_5px_0_0_var(--sk-pri-deep),0_7px_0_0_var(--sk-ink)] hover:translate-y-[2px] hover:bg-pri-deep hover:shadow-[0_3px_0_0_var(--sk-ink)] active:translate-y-[4px] active:shadow-none"
          : "bg-bg text-ink shadow-[0_5px_0_-1px_var(--sk-soft),0_5px_0_0_var(--sk-ink)] hover:translate-y-[2px] hover:bg-chip hover:shadow-[0_3px_0_-1px_var(--sk-soft),0_3px_0_0_var(--sk-ink)] active:translate-y-[5px] active:shadow-none",
        className,
      )}
      {...props}
    >
      <span className="inline-flex skew-x-12 items-center justify-center gap-1.5">{children}</span>
    </button>
  );
}
