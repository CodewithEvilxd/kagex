"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface LineHoverLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: "double";
  children: React.ReactNode;
  className?: string;
}

/**
 * LineHoverLink — Adapted from Ashutoshx7/VengeanceUI line-hover-link
 * (CSS keyframe rules live in globals.css; renders crisp dual-line hover strokes).
 */
export const LineHoverLink = React.forwardRef<HTMLAnchorElement, LineHoverLinkProps>(
  ({ variant = "double", children, className, ...props }, ref) => {
    return (
      <a
        ref={ref}
        className={cn(
          "vui-link-hover",
          `vui-link-hover--${variant}`,
          "focus-visible:rounded-sm focus-visible:outline-[2.5px] focus-visible:outline-offset-4 focus-visible:outline-acc",
          className,
        )}
        {...props}
      >
        {children}
      </a>
    );
  },
);

LineHoverLink.displayName = "LineHoverLink";
