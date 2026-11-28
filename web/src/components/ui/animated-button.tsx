"use client";

import React from "react";
import { motion } from "framer-motion";
import { at, isReducedMotion, kira, lines, ticks } from "@/lib/sakuga-fx";
import { cn } from "@/lib/utils";

type BaseProps = {
  children: React.ReactNode;
  className?: string;
  href?: string;
  onClick?: React.MouseEventHandler<HTMLElement>;
};

/**
 * AnimatedButton — Adapted from Ashutoshx7/VengeanceUI animated-button
 * using spring physics and a sweeping shine mask + border gradient.
 */
export function AnimatedButton({ children, className, href, onClick }: BaseProps) {
  const classes = cn(
    "group relative inline-flex min-h-[44px] items-center justify-center overflow-hidden rounded-[13px] border-[2.6px] border-ink bg-bg px-5 py-2.5 font-display text-[15px] font-extrabold text-ink shadow-[4px_4px_0_var(--sk-soft)] transition-colors hover:bg-chip focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-acc",
    "[--shine:rgba(90,79,216,0.42)]",
    className,
  );

  const inner = (
    <>
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 -left-1/2 z-0 w-1/2 -skew-x-18 bg-gradient-to-r from-transparent via-soft/40 to-transparent"
        animate={{ x: ["-40%", "340%"] }}
        transition={{ repeat: Infinity, duration: 1.8, ease: "easeInOut", repeatDelay: 1.6 }}
      />
      <span className="relative z-10 flex items-center justify-center gap-2 tracking-[-0.01em] text-ink">
        {children}
      </span>
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[10px] p-px"
        style={{
          background: "linear-gradient(-75deg, transparent 30%, var(--shine) 50%, transparent 70%)",
          backgroundSize: "200% 100%",
          mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
          maskComposite: "exclude",
          WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
          WebkitMaskComposite: "xor",
        }}
        initial={{ backgroundPosition: "100% 0", opacity: 0 }}
        animate={{ backgroundPosition: ["100% 0", "0% 0"], opacity: [0, 1, 0] }}
        transition={{ duration: 1.4, repeat: Infinity, ease: "linear", repeatDelay: 1.8 }}
      />
    </>
  );

  const motionProps = {
    whileHover: { scale: 1.02 },
    whileTap: { scale: 0.97 },
    transition: { type: "spring" as const, stiffness: 500, damping: 30, mass: 0.5 },
  };

  const fireFx = (e: React.MouseEvent<HTMLElement>) => {
    if (!isReducedMotion()) {
      const c = at(e.currentTarget);
      ticks(c.x + c.w / 2 - 4, c.y - c.h / 2, { dir: -0.9, n: 3, r: 4, len: 13 });
      lines(c.x - c.w / 2 - 6, c.y, { n: 3, dir: Math.PI, len: 24, spread: 10, life: 0.24 });
      kira(c.x + c.w / 2 + 4, c.y - 4, { r: 10, life: 0.55 });
    }
    onClick?.(e);
  };

  if (href) {
    return (
      <motion.a href={href} onClick={fireFx} className={classes} {...motionProps}>
        {inner}
      </motion.a>
    );
  }

  return (
    <motion.button type="button" onClick={fireFx} className={classes} {...motionProps}>
      {inner}
    </motion.button>
  );
}
