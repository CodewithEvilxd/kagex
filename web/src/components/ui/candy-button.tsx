"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface CandyButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
}

/**
 * CandyButton — Adapted from Ashutoshx7/VengeanceUI candy-button
 * styled as a glossy cel parallelogram tag in Kagex periwinkle/ink tokens.
 */
export function CandyButton({ className, active, type = "button", children, ...props }: CandyButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "relative inline-flex cursor-pointer items-center justify-center rounded-[7px] border-[2px] border-ink px-3.5 text-[12px] leading-none font-bold whitespace-nowrap -skew-x-12 transition-all duration-150 ease-out outline-none focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-acc active:translate-y-[1px] active:scale-[0.97]",
        active
          ? "bg-[radial-gradient(95%_60%_at_50%_75%,#493ec2_0%,#8f8df7_100%)] text-white shadow-[3px_3px_0_var(--sk-acc),inset_0px_1px_8px_-3px_#ffffff] after:bg-gradient-to-r after:from-transparent after:via-white/80 after:to-transparent"
          : "bg-[radial-gradient(95%_60%_at_50%_75%,#f4f3fc_0%,#ffffff_100%)] text-ink shadow-[3px_3px_0_var(--sk-soft),inset_0px_1px_6px_-2px_#ffffff] hover:bg-[radial-gradient(95%_60%_at_50%_75%,#ebe9ff_0%,#ffffff_100%)] hover:shadow-[4px_4px_0_var(--sk-acc),inset_0px_1px_6px_-2px_#ffffff] after:bg-gradient-to-r after:from-transparent after:via-pri/50 after:to-transparent",
        "after:pointer-events-none after:absolute after:top-[1.5px] after:right-[12%] after:h-[1px] after:w-[60%]",
        className,
      )}
      {...props}
    >
      <span className="inline-flex skew-x-12 items-center justify-center gap-1.5">{children}</span>
    </button>
  );
}
