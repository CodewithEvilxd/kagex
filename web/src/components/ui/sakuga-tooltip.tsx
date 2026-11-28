"use client";

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { at, clamp, hollow, isReducedMotion, later, puff, ring, sfx, Spring, ticks } from "@/lib/sakuga-fx";
import { cn } from "@/lib/utils";

function subscribeNoop() {
  return () => {};
}

// Sakuga Tooltip: circular/parallelogram '?' trigger whose speech bubble springs out via Portal with puffs and hollow カチッ.
export function SakugaTooltip({
  text,
  label = "More info",
  className,
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const id = useId();
  const isClient = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement | null>(null);
  const tipRef = useRef<HTMLDivElement | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const spring = useRef(new Spring(0, 460, 15));
  const btnScale = useRef(new Spring(1, 520, 15));
  const rafRef = useRef(0);
  const openSeq = useRef(0);
  const visibleRef = useRef(false);
  const hoveredRef = useRef(false);
  const pinnedRef = useRef(false);
  const pointerDownRef = useRef(false);

  const syncPosition = useCallback(() => {
    const btn = btnRef.current;
    const tip = tipRef.current;
    if (!btn || !tip || typeof window === "undefined") return;

    const br = btn.getBoundingClientRect();
    const maxW = Math.min(240, window.innerWidth - 24);
    tip.style.maxWidth = `${maxW}px`;
    const measuredW = clamp(tip.offsetWidth || maxW, 140, maxW);
    const btnCenter = br.left + br.width / 2;
    const left = clamp(btnCenter - measuredW / 2, 12, window.innerWidth - measuredW - 12);
    const arrowX = clamp(btnCenter - left, 18, measuredW - 18);

    const placeBelow = br.top < 170;
    tip.setAttribute("data-placement", placeBelow ? "bottom" : "top");
    tip.style.left = `${left.toFixed(1)}px`;
    tip.style.setProperty("--tip-arrow-x", `${arrowX.toFixed(1)}px`);
    tip.style.transformOrigin = `${arrowX.toFixed(1)}px ${placeBelow ? "-12px" : "calc(100% + 12px)"}`;

    if (placeBelow) {
      tip.style.top = `${(br.bottom + 14).toFixed(1)}px`;
      tip.style.bottom = "auto";
    } else {
      tip.style.bottom = `${(window.innerHeight - br.top + 14).toFixed(1)}px`;
      tip.style.top = "auto";
    }
  }, []);

  const drive = useCallback(() => {
    if (rafRef.current) return;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.034, (now - last) / 1000);
      last = now;
      const y = Math.max(0, spring.current.step(dt));
      const bs = btnScale.current.step(dt);

      if (tipRef.current) {
        tipRef.current.style.transform = `scale(${y.toFixed(4)}) rotate(${((1 - y) * -10).toFixed(2)}deg)`;
        tipRef.current.style.visibility = y < 0.04 ? "hidden" : "visible";
      }
      if (btnRef.current) {
        btnRef.current.style.transform = btnScale.current.settled
          ? ""
          : `skewX(-12deg) scale(${(1 + (1 - bs) * 0.3).toFixed(4)}, ${bs.toFixed(4)})`;
      }

      if (spring.current.settled && btnScale.current.settled) {
        rafRef.current = 0;
        return;
      }
      rafRef.current = requestAnimationFrame(frame);
    };

    rafRef.current = requestAnimationFrame(frame);
  }, []);

  const show = useCallback(() => {
    if (visibleRef.current) return;
    visibleRef.current = true;
    setOpen(true);
    syncPosition();
    spring.current.d = 15;
    spring.current.to = 1;
    btnScale.current.x = 0.8;
    btnScale.current.to = 1;
    drive();

    const seq = ++openSeq.current;
    if (!isReducedMotion()) {
      later(95, () => {
        if (seq !== openSeq.current || !tipRef.current) return;
        syncPosition();
        const c = at(tipRef.current);
        const bc = at(btnRef.current);
        puff(c.x - c.w / 2 - 8, c.y - 10, { size: 7.5, n: 4, vx: -14, vy: -10, life: 0.72 });
        puff(c.x + c.w / 2 + 10, c.y + 10, { size: 7.5, n: 4, vx: 14, vy: -6, life: 0.72 });
        puff(c.x - c.w / 2 - 4, c.y + 18, { size: 5, n: 3, vx: -10, life: 0.55 });
        ticks(c.x + c.w / 2 - 2, c.y - c.h / 2 - 6, { dir: -1.0, n: 3, r: 5, len: 14, fan: 0.36, life: 0.48 });
        ring(bc.x, bc.y - bc.h / 2 - 2, { rx: 20, ry: 5, life: 0.48, w: 2.8 });
        sfx("kachi", c.x + 6, c.y - 44, { size: 90, rot: -0.08, life: 0.76, ...hollow() });
      });
    }
  }, [drive, syncPosition]);

  const hide = useCallback(() => {
    if (!visibleRef.current) return;
    visibleRef.current = false;
    setOpen(false);
    openSeq.current++;
    spring.current.d = 34;
    spring.current.to = 0;
    drive();
  }, [drive]);

  const dismiss = useCallback(() => {
    hoveredRef.current = false;
    pinnedRef.current = false;
    hide();
  }, [hide]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        dismiss();
      }
    };
    const onReposition = () => syncPosition();
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("scroll", onReposition, { passive: true });
    window.addEventListener("resize", onReposition);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", onReposition);
      window.removeEventListener("resize", onReposition);
    };
  }, [dismiss, open, syncPosition]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const bubble = (
    <div
      ref={tipRef}
      id={id}
      role="tooltip"
      data-placement="top"
      style={{ visibility: "hidden", left: 0, bottom: 0 }}
      className="sk-tip-bubble pointer-events-none fixed z-[9990] w-max min-w-[140px] rounded-[13px] border-[3px] border-ink bg-bg px-3.5 py-2.5 text-center font-sans text-[13px] leading-[1.4] font-bold text-ink shadow-[5px_6px_0_var(--sk-soft)] will-change-transform"
    >
      {text}
    </div>
  );

  return (
    <span
      ref={wrapRef}
      className={cn("relative inline-flex align-middle", className)}
      onMouseEnter={() => {
        hoveredRef.current = true;
        show();
      }}
      onMouseLeave={() => {
        hoveredRef.current = false;
        if (!pinnedRef.current) hide();
      }}
    >
      <button
        ref={btnRef}
        type="button"
        aria-label={label}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onPointerDown={() => {
          pointerDownRef.current = true;
        }}
        onClick={() => {
          pointerDownRef.current = false;
          const nextPinned = !pinnedRef.current;
          pinnedRef.current = nextPinned;
          if (nextPinned) {
            show();
          } else {
            hoveredRef.current = false;
            hide();
          }
        }}
        onFocus={() => {
          if (pointerDownRef.current) {
            pointerDownRef.current = false;
            return;
          }
          hoveredRef.current = true;
          show();
        }}
        onBlur={() => {
          pointerDownRef.current = false;
          dismiss();
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") dismiss();
        }}
        className="inline-grid h-6 min-w-6 cursor-pointer place-items-center rounded-[5px] border-[2.2px] border-ink bg-bg px-1.5 font-mono text-[11.5px] leading-none font-black text-ink -skew-x-12 shadow-[2px_2.5px_0_var(--sk-soft)] transition-all duration-150 hover:bg-chip hover:shadow-[2.5px_3px_0_var(--sk-acc)]"
      >
        <span className="inline-block skew-x-12">?</span>
      </button>
      {isClient && createPortal(bubble, document.body)}
    </span>
  );
}
