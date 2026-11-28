"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface BorderBeamProps {
  className?: string;
  size?: number;
  duration?: number;
  borderWidth?: number;
  anchor?: number;
  colorFrom?: string;
  colorTo?: string;
  delay?: number;
}

/**
 * BorderBeam — Adapted from Ashutoshx7/VengeanceUI border-beam
 * (CSS keyframe lives in globals.css to avoid styled-jsx warnings in React 19).
 */
export function BorderBeam({
  className,
  size = 180,
  duration = 10,
  anchor = 90,
  borderWidth = 2,
  colorFrom = "#ff5fa8",
  colorTo = "#8f8df7",
  delay = 0,
}: BorderBeamProps) {
  return (
    <div
      aria-hidden="true"
      style={
        {
          "--size": size,
          "--duration": duration,
          "--anchor": anchor,
          "--border-width": borderWidth,
          "--color-from": colorFrom,
          "--color-to": colorTo,
          "--delay": delay,
        } as React.CSSProperties
      }
      className={cn(
        "pointer-events-none absolute inset-0 z-10 rounded-[inherit] [border:calc(var(--border-width)*1px)_solid_transparent]",
        "[mask:linear-gradient(transparent,transparent),linear-gradient(white,white)] ![mask-clip:padding-box,border-box] ![mask-composite:intersect]",
        "after:absolute after:aspect-square after:w-[calc(var(--size)*1px)] after:[animation:vui-border-beam_calc(var(--duration)*1s)_infinite_linear] after:[animation-delay:calc(var(--delay)*1s)] after:[background:linear-gradient(to_left,var(--color-from),var(--color-to),transparent)] after:[offset-anchor:calc(var(--anchor)*1%)_50%] after:[offset-path:rect(0_auto_auto_0_round_calc(var(--size)*1px))]",
        className,
      )}
    />
  );
}
