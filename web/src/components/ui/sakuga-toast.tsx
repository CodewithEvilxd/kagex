"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { at, dotted, isReducedMotion, lines, puff, rnd, sfx, shards, Spring, ticks, wob } from "@/lib/sakuga-fx";

type ToastListener = (text: string) => void;
const listeners = new Set<ToastListener>();

export function showSakugaToast(text: string) {
  for (const fn of listeners) fn(text);
}

// Sakuga Toast: streaks in as a smear, lands in dust with ズザッ, wobbles and shrinks cleanly away.
export function SakugaToastHost() {
  const [message, setMessage] = useState("Saved successfully!");
  const [open, setOpen] = useState(false);
  const toastRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<0 | 1 | 2 | 3>(0); // 0 idle, 1 sliding in, 2 holding, 3 shrinking
  const sx = useRef(new Spring(280, 280, 18));
  const ss = useRef(new Spring(1, 420, 26));
  const heldAt = useRef(0);
  const hovered = useRef(false);
  const clock = useRef(0);
  const rafRef = useRef(0);

  const hide = useCallback(() => {
    if (phaseRef.current !== 1 && phaseRef.current !== 2) return;
    phaseRef.current = 3;
    ss.current.to = 0;
    ss.current.k = 500;
    if (toastRef.current && !isReducedMotion()) {
      const c = at(toastRef.current);
      puff(c.x, c.y, { size: 9, n: 4, life: 0.5 });
    }
  }, []);

  const drive = useCallback(() => {
    if (rafRef.current) return;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.034, (now - last) / 1000);
      last = now;
      clock.current += dt;

      const el = toastRef.current;
      if (!el || phaseRef.current === 0) {
        rafRef.current = 0;
        return;
      }

      const x = sx.current.step(dt);
      const sc = ss.current.step(dt);
      const stretch = 1 + Math.min(1.4, Math.abs(sx.current.v) * 0.0017);
      el.style.transform = `translateX(${x.toFixed(2)}px) scale(${(stretch * sc).toFixed(4)}, ${(sc / Math.sqrt(stretch)).toFixed(4)})`;

      if (phaseRef.current === 1) {
        const c = at(el);
        if (!isReducedMotion() && Math.random() < 0.75) {
          lines(c.x + c.w / 2 + 6, c.y + rnd(-12, 12), { n: 1, dir: 0, len: 68, spread: 2, life: 0.22 });
        }
        if (x < 10) {
          phaseRef.current = 2;
          heldAt.current = clock.current;
          if (!isReducedMotion()) {
            lines(c.x + c.w / 2 + 4, c.y, { n: 8, dir: 0, len: 64, spread: 18, life: 0.38 });
            for (const u of [0.2, 0.36, 0.5]) {
              puff(c.x - c.w * u + 16, c.y + c.h / 2 + 4, {
                size: rnd(8, 12),
                n: 4,
                vx: rnd(10, 28),
                vy: -8,
                life: rnd(0.65, 0.95),
              });
            }
            puff(c.x - c.w / 2 - 8, c.y + 10, { size: 7, n: 3, vx: -20, life: 0.55 });
            shards(c.x + c.w / 2, c.y + 10, { n: 4, size: 4, dir: -0.5, arc: 1.6 });
            ticks(c.x - 28, c.y + c.h / 2 + 10, { dir: 2.5, n: 2, r: 4, len: 15 });
            sfx("zuza", c.x + 28, c.y - 52, { size: 118, rot: 0.08, ...dotted() });
            wob(c.x - c.w / 2 - 6, c.y, { dir: -1 });
          }
        }
      } else if (phaseRef.current === 2) {
        if (!hovered.current && clock.current - heldAt.current > 2.6) hide();
        else if (hovered.current) heldAt.current = clock.current - 1.2;
      } else if (phaseRef.current === 3 && (sc < 0.03 || isReducedMotion())) {
        phaseRef.current = 0;
        setOpen(false);
        el.style.transform = "";
        rafRef.current = 0;
        return;
      }

      rafRef.current = requestAnimationFrame(frame);
    };

    rafRef.current = requestAnimationFrame(frame);
  }, [hide]);

  const show = useCallback(
    (text: string) => {
      setMessage(text);
      setOpen(true);
      if (isReducedMotion()) {
        sx.current.x = 0;
        sx.current.v = 0;
        sx.current.to = 0;
        ss.current.x = 1;
        ss.current.to = 1;
        phaseRef.current = 2;
        heldAt.current = clock.current;
        drive();
        return;
      }
      sx.current.x = 280;
      sx.current.v = -1000;
      sx.current.to = 0;
      ss.current.x = 1;
      ss.current.to = 1;
      ss.current.k = 420;
      phaseRef.current = 1;
      drive();
    },
    [drive],
  );

  useEffect(() => {
    listeners.add(show);
    return () => {
      listeners.delete(show);
      cancelAnimationFrame(rafRef.current);
    };
  }, [show]);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-[9999] sm:right-6 sm:bottom-6"
    >
      <div
        ref={toastRef}
        role="status"
        onMouseEnter={() => {
          hovered.current = true;
        }}
        onMouseLeave={() => {
          hovered.current = false;
        }}
        className="pointer-events-auto flex w-max min-w-[240px] max-w-[min(360px,calc(100vw-2rem))] origin-right items-center gap-2.5 rounded-[15px] border-[3.2px] border-ink bg-bg px-3.5 py-2.5 shadow-[6px_7px_0_var(--sk-soft)] will-change-transform"
        style={{ visibility: open ? "visible" : "hidden" }}
      >
        <span className="grid size-7 shrink-0 place-items-center rounded-full border-[2.4px] border-ink bg-pri">
          <svg viewBox="0 0 16 16" className="size-3.5 fill-none stroke-white stroke-[3.6]" aria-hidden="true">
            <path d="M2.5 8.5 6 12 13.5 4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <span className="font-sans text-[14px] leading-snug font-bold text-ink">{message}</span>
        <button
          type="button"
          onClick={hide}
          aria-label="Dismiss notification"
          className="ml-auto inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-[15px] font-black text-ink transition-colors hover:bg-chip"
        >
          ×
        </button>
      </div>
    </div>
  );
}
