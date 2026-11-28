"use client";

import React from "react";
import { at, burst, isReducedMotion, kira, puff, ticks } from "@/lib/sakuga-fx";
import { cn } from "@/lib/utils";

type CommonProps = {
  children: React.ReactNode;
  className?: string;
  wrapperClassName?: string;
};

type AnchorCornerProps = CommonProps &
  Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "className" | "children"> & {
    href: string;
  };

type ButtonCornerProps = CommonProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & {
    href?: undefined;
  };

export type CornerButtonProps = AnchorCornerProps | ButtonCornerProps;

/**
 * CornerButton — Adapted from Ashutoshx7/VengeanceUI corner-button
 * with dashed animated corner rules & dots in Kagex's ink/periwinkle palette.
 */
export function CornerButton(props: CornerButtonProps) {
  const { children, className, wrapperClassName } = props;

  const fireFx = (el: HTMLElement) => {
    if (isReducedMotion()) return;
    const c = at(el);
    burst(c.x, c.y, { r: 54, spikes: 12, life: 0.36 });
    ticks(c.x, c.y - c.h / 2 - 4, { dir: -Math.PI / 2, n: 3, r: 4, len: 13 });
    puff(c.x - c.w / 2 - 4, c.y + 6, { size: 7, n: 3, vx: -20, vy: -8, life: 0.55 });
    kira(c.x + c.w / 2 + 4, c.y - c.h / 2, { r: 12, life: 0.65 });
  };

  const inner =
    "href" in props && props.href !== undefined ? (
      <a
        {...(props as React.AnchorHTMLAttributes<HTMLAnchorElement>)}
        onClick={(e) => {
          fireFx(e.currentTarget);
          (props as AnchorCornerProps).onClick?.(e);
        }}
        className={cn("vui-corner-btn", className)}
      >
        {children}
      </a>
    ) : (
      <button
        type="button"
        {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
        onClick={(e) => {
          fireFx(e.currentTarget);
          (props as ButtonCornerProps).onClick?.(e);
        }}
        className={cn("vui-corner-btn", className)}
      >
        {children}
      </button>
    );

  return (
    <div className={cn("vui-corner-wrap", wrapperClassName)}>
      <span className="vui-corner-line horizontal top" aria-hidden="true" />
      <span className="vui-corner-line vertical right" aria-hidden="true" />
      <span className="vui-corner-line horizontal bottom" aria-hidden="true" />
      <span className="vui-corner-line vertical left" aria-hidden="true" />

      <span className="vui-corner-dot top left" aria-hidden="true" />
      <span className="vui-corner-dot top right" aria-hidden="true" />
      <span className="vui-corner-dot bottom right" aria-hidden="true" />
      <span className="vui-corner-dot bottom left" aria-hidden="true" />

      {inner}
    </div>
  );
}
