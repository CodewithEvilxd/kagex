"use client";

import * as React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { at, burst, donut, isReducedMotion, kira, later, lines, puff, rnd, sfx, shards, Spring, ticks, wob } from "@/lib/sakuga-fx";
import { cn } from "@/lib/utils";

type CommonProps = {
  variant?: "primary" | "secondary";
  size?: "md" | "lg";
  done?: boolean;
  className?: string;
  children: React.ReactNode;
};

type AnchorProps = CommonProps &
  React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
  };

type ButtonProps = CommonProps &
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    href?: undefined;
  };

export function SakugaButton(props: AnchorProps | ButtonProps) {
  const { variant = "primary", size = "lg", done = false, className, children, ...rest } = props;
  const quiet = variant === "secondary";
  const [impact, setImpact] = useState(false);
  const elRef = useRef<HTMLElement | null>(null);
  const checkRef = useRef<SVGSVGElement | null>(null);
  const rafRef = useRef(0);
  const seqRef = useRef(0);
  const springs = useRef({
    s: new Spring(1, 520, 15),
    pop: new Spring(1, 300, 12),
    tilt: new Spring(0, 260, 10),
    ok: new Spring(done ? 1 : 0, 420, 14),
  });

  const drive = useCallback(() => {
    const el = elRef.current;
    if (!el || isReducedMotion()) return;
    if (rafRef.current) return;
    let last = performance.now();
    const wide = quiet ? 0.3 : 0.24;

    const frame = (now: number) => {
      const dt = Math.min(0.034, (now - last) / 1000);
      last = now;
      const { s, pop, tilt, ok } = springs.current;
      const y = s.step(dt);
      const p = pop.step(dt);
      const r = tilt.step(dt);
      const okV = Math.max(0, ok.step(dt));

      if (checkRef.current) {
        checkRef.current.style.width = `${(okV * 20).toFixed(2)}px`;
        checkRef.current.style.marginLeft = `${(okV * 4).toFixed(2)}px`;
        checkRef.current.style.transform = `scale(${okV.toFixed(3)})`;
      }

      if (s.settled && pop.settled && tilt.settled && ok.settled) {
        el.style.transform = "";
        rafRef.current = 0;
        return;
      }
      el.style.transform = `rotate(${r.toFixed(2)}deg) scale(${((1 + (1 - y) * wide) * p).toFixed(4)}, ${(y * p).toFixed(4)})`;
      rafRef.current = requestAnimationFrame(frame);
    };
    rafRef.current = requestAnimationFrame(frame);
  }, [quiet]);

  useEffect(() => {
    springs.current.ok.to = done ? 1 : 0;
    if (done && elRef.current && !isReducedMotion()) {
      const q = at(elRef.current, 1, 0);
      kira(q.x - 14, q.y + 2, { r: 15, life: 0.9 });
      ticks(q.x - 2, q.y - 10, { dir: -0.8, n: 2, r: 6, len: 12 });
    }
    drive();
  }, [done, drive]);

  useEffect(() => {
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const triggerDown = useCallback(() => {
    const el = elRef.current;
    if (!el || isReducedMotion()) return;
    springs.current.s.to = quiet ? 0.76 : 0.56;
    drive();
    if (!quiet) {
      const c = at(el);
      ticks(c.x, c.y - c.h / 2 - 4, { dir: -Math.PI / 2, n: 3, r: 4, len: 14, fan: 0.45, life: 0.36 });
      wob(c.x - c.w / 2 - 4, c.y, { dir: -1, r: 11, life: 0.25 });
      wob(c.x + c.w / 2 + 4, c.y, { dir: 1, r: 11, life: 0.25 });
      lines(c.x, c.y + c.h / 2 + 8, { n: 3, dir: Math.PI / 2, len: 18, spread: 36, life: 0.2 });
    }
  }, [drive, quiet]);

  const triggerUp = useCallback(() => {
    springs.current.s.to = 1;
    drive();
  }, [drive]);

  const triggerClick = useCallback(() => {
    const el = elRef.current;
    if (!el) return;
    const { s, pop, tilt } = springs.current;
    const c = at(el);
    const n = ++seqRef.current;

    if (isReducedMotion()) return;

    if (quiet) {
      s.x = Math.min(s.x, 0.8);
      s.to = 1;
      s.v += 4;
      ticks(c.x + c.w / 2 - 4, c.y - c.h / 2 + 2, { dir: -1.05, n: 3, r: 5, len: 17, fan: 0.36, life: 0.48 });
      drive();
      return;
    }

    // Full sakuga-vfx button.js impact() choreography
    s.x = Math.min(s.x, 0.6);
    s.to = 1;
    pop.x = 1.24;
    tilt.x = -5;
    setImpact(true);
    later(190, () => {
      if (n === seqRef.current) setImpact(false);
    });

    burst(c.x, c.y, { r: 88, spikes: 17, life: 0.46 });
    shards(c.x, c.y, { n: 10, speed: 240, size: 8.5, life: 0.85, arc: Math.PI * 2, grav: 290 });
    for (const [dx, dy] of [
      [-1, -0.5],
      [1, -1],
      [-1, 0.9],
      [1, 1],
    ]) {
      puff(c.x + dx * (c.w / 2 + 6), c.y + dy * 22, {
        size: rnd(10, 14),
        n: 5,
        vx: dx * 44,
        vy: dy * 28 - 6,
        life: rnd(0.7, 0.98),
      });
    }
    sfx("don", c.x + c.w / 2 - 12, c.y - 68, { size: 156, rot: -0.1, life: 0.95 });
    ticks(c.x - 84, c.y - 54, { dir: -2.4, n: 2, r: 4, len: 20, life: 0.45 });
    ticks(c.x + 92, c.y - 48, { dir: -0.7, n: 2, r: 4, len: 20, life: 0.45 });

    later(200, () => {
      if (n !== seqRef.current) return;
      s.x = 1.22;
      wob(c.x - c.w / 2 - 8, c.y, { dir: -1 });
      wob(c.x + c.w / 2 + 8, c.y, { dir: 1 });
      donut(c.x + 6, c.y - 38, { r: 24, vx: 20, vy: -46, life: 1.1 });
      later(90, () => donut(c.x + 48, c.y - 44, { r: 15, vx: 30, vy: -36, life: 0.95 }));
      later(170, () => donut(c.x + 76, c.y - 40, { r: 9, vx: 36, vy: -28, life: 0.85 }));
      shards(c.x - 26, c.y + 26, { n: 2, speed: 24, size: 5.5, dir: Math.PI / 2, arc: 1, grav: 360 });
      shards(c.x + 30, c.y + 26, { n: 2, speed: 24, size: 5.5, dir: Math.PI / 2, arc: 1, grav: 360 });
      drive();
    });

    drive();
  }, [drive, quiet]);

  const baseClass = cn(
    "sk-btn group relative inline-flex items-center justify-center gap-2 select-none",
    size === "lg" ? "px-7 py-3.5 text-[18px] sm:text-[19px]" : "px-5 py-2.5 text-[15px]",
    quiet && "sk-btn-alt",
    impact && "sk-btn-inv",
    className,
  );

  const checkGlyph = !quiet && (
    <svg
      ref={checkRef}
      viewBox="0 0 22 18"
      aria-hidden="true"
      style={{ width: done ? 20 : 0, marginLeft: done ? 4 : 0, transform: `scale(${done ? 1 : 0})` }}
      className="h-[17px] overflow-visible fill-none stroke-acc stroke-[4.2] stroke-linecap-round stroke-linejoin-round"
    >
      <path d="M2 10 8.5 16 20 3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );

  if ("href" in props && props.href !== undefined) {
    const { onPointerDown, onPointerUp, onPointerLeave, onPointerCancel, onClick, href, ...anchorRest } =
      rest as React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };
    return (
      <a
        ref={(node) => {
          elRef.current = node;
        }}
        href={href}
        className={baseClass}
        onPointerDown={(e) => {
          triggerDown();
          onPointerDown?.(e);
        }}
        onPointerUp={(e) => {
          triggerUp();
          onPointerUp?.(e);
        }}
        onPointerLeave={(e) => {
          triggerUp();
          onPointerLeave?.(e);
        }}
        onPointerCancel={(e) => {
          triggerUp();
          onPointerCancel?.(e);
        }}
        onClick={(e) => {
          triggerClick();
          onClick?.(e);
        }}
        {...anchorRest}
      >
        {children}
        {checkGlyph}
      </a>
    );
  }

  const {
    onPointerDown,
    onPointerUp,
    onPointerLeave,
    onPointerCancel,
    onClick,
    type = "button",
    ...buttonRest
  } = rest as React.ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button
      ref={(node) => {
        elRef.current = node;
      }}
      type={type}
      className={baseClass}
      onPointerDown={(e) => {
        if (!buttonRest.disabled) triggerDown();
        onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        triggerUp();
        onPointerUp?.(e);
      }}
      onPointerLeave={(e) => {
        triggerUp();
        onPointerLeave?.(e);
      }}
      onPointerCancel={(e) => {
        triggerUp();
        onPointerCancel?.(e);
      }}
      onClick={(e) => {
        if (!buttonRest.disabled) triggerClick();
        onClick?.(e);
      }}
      {...buttonRest}
    >
      {children}
      {checkGlyph}
    </button>
  );
}
