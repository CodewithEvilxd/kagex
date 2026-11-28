"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { at, burst, clamp, isReducedMotion, kira, lines, puff, rnd, sfx, shards, slash, Spring, ticks, wob } from "@/lib/sakuga-fx";
import { cn } from "@/lib/utils";

// Sakuga Slider: adapted from finktheartist/sakuga-vfx/slider/slider.js
// Teardrop velocity-stretched thumb + rolling cumulus clouds + シュッ + crescent slash on fast release.
export function SakugaSlider({
  min = 1,
  max = 8,
  step = 1,
  value,
  onChange,
  formatValue = (v) => String(v),
  label,
  className,
}: {
  min?: number;
  max?: number;
  step?: number;
  value: number;
  onChange: (v: number) => void;
  formatValue?: (v: number) => string;
  label: string;
  className?: string;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const fillRef = useRef<HTMLDivElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLDivElement | null>(null);
  const bubbleRef = useRef<HTMLDivElement | null>(null);

  const pct = clamp((value - min) / Math.max(1, max - min), 0, 1);
  const posSpring = useRef(new Spring(pct, 420, 30));
  const peakRef = useRef(0);
  const accRef = useRef(0);
  const saidAtRef = useRef(0);
  const clockRef = useRef(0);
  const rafRef = useRef(0);
  const [dragging, setDragging] = useState(false);

  const drive = useCallback(() => {
    if (rafRef.current) return;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.034, (now - last) / 1000);
      last = now;
      clockRef.current += dt;

      const x = posSpring.current.step(dt);
      const v = posSpring.current.v;
      const st = 1 + Math.min(0.95, Math.abs(v) * 0.22);

      if (wrapRef.current) {
        const clampedX = clamp(x, 0, 1);
        wrapRef.current.style.left = `calc(${(clampedX * 100).toFixed(2)}% - ${(clampedX * 28).toFixed(2)}px)`;
      }
      if (fillRef.current) {
        fillRef.current.style.width = `calc(${(clamp(x, 0, 1) * 100).toFixed(2)}% + 4px)`;
      }
      if (thumbRef.current) {
        thumbRef.current.style.transformOrigin = v > 0 ? "100% 50%" : "0 50%";
        thumbRef.current.style.transform = `scale(${st.toFixed(3)}, ${(1 / Math.sqrt(st)).toFixed(3)})`;
      }
      if (bubbleRef.current) {
        const tiltDeg = clamp(-v * 5, -14, 14);
        bubbleRef.current.style.transform = `translateX(-50%) rotate(${tiltDeg.toFixed(2)}deg)`;
      }

      if (Math.abs(v) > Math.abs(peakRef.current)) peakRef.current = v;
      else peakRef.current *= 0.96;

      if (!isReducedMotion() && Math.abs(v) > 0.35 && thumbRef.current) {
        accRef.current += dt * Math.abs(v) * 18;
        const c = at(thumbRef.current);
        const dir = Math.sign(v);
        const big = Math.min(1, Math.abs(v) / 2.4);
        while (accRef.current > 1) {
          accRef.current -= 1;
          puff(c.x - dir * rnd(12, 26), c.y - rnd(2, 10) - big * 7, {
            size: rnd(5.5, 8) + big * 7,
            n: 4,
            vx: -dir * rnd(24, 64),
            vy: -rnd(20, 50) * (0.5 + big),
            life: rnd(0.65, 1.05),
          });
          lines(c.x - dir * 14, c.y + rnd(-4, 10), {
            n: 1,
            dir: dir > 0 ? Math.PI : 0,
            len: 44 + big * 42,
            spread: 2,
            life: 0.24,
          });
          if (Math.random() < 0.3) {
            shards(c.x - dir * 18, c.y + 6, {
              n: 1,
              size: 3.5,
              speed: 120,
              dir: dir > 0 ? Math.PI + 0.5 : -0.5,
              arc: 1,
            });
          }
        }
        if (Math.abs(v) > 1.4 && clockRef.current - saidAtRef.current > 1.0) {
          saidAtRef.current = clockRef.current;
          sfx("shu", c.x - dir * 6, c.y - 54, { size: 96, life: 0.72, rot: -0.15, col: "#5a4fd8", edge: "#ffffff" });
        }
      }

      if (posSpring.current.settled) {
        if (thumbRef.current) thumbRef.current.style.transform = "";
        if (bubbleRef.current) bubbleRef.current.style.transform = "translateX(-50%)";
        rafRef.current = 0;
        return;
      }
      rafRef.current = requestAnimationFrame(frame);
    };

    rafRef.current = requestAnimationFrame(frame);
  }, []);

  useEffect(() => {
    posSpring.current.to = pct;
    drive();
  }, [pct, drive]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const handleInput = (next: number) => {
    onChange(next);
    const nextPct = clamp((next - min) / Math.max(1, max - min), 0, 1);
    posSpring.current.to = nextPct;
    drive();
  };

  const handleRelease = () => {
    setDragging(false);
    if (isReducedMotion() || !thumbRef.current) {
      peakRef.current = 0;
      return;
    }
    const c = at(thumbRef.current);
    const peak = peakRef.current;
    const dir = Math.sign(peak) || 1;
    if (Math.abs(peak) > 1.25) {
      slash(c.x + dir * 28, c.y, { len: 120, ang: dir > 0 ? 0 : Math.PI, thick: 11, life: 0.45, col: "#b8b3ff" });
      burst(c.x + dir * 4, c.y, { r: 24, spikes: 11, life: 0.28 });
      shards(c.x + dir * 8, c.y, { n: 4, size: 4, dir: dir > 0 ? 0 : Math.PI, arc: 2.2 });
      ticks(c.x + dir * 44, c.y - 24, { dir: dir > 0 ? -0.6 : -2.5, n: 3, r: 4, len: 10 });
      window.setTimeout(() => {
        puff(c.x - dir * 48, c.y - 28, { size: 10, n: 4, vy: -10, life: 0.72 });
        wob(c.x - dir * 68, c.y - 28, { dir: -1, r: 9 });
      }, 280);
    } else {
      puff(c.x, c.y - 6, { size: 6.5, n: 3, vy: -12, life: 0.45 });
      kira(c.x, c.y - 14, { r: 12, life: 0.55 });
    }
    if (pct >= 1 || pct <= 0) {
      shards(c.x, c.y, { n: 5, dir: dir > 0 ? Math.PI : 0, arc: 2 });
    }
    peakRef.current = 0;
  };

  return (
    <div className={cn("pt-10", className)}>
      <div ref={trackRef} className="relative flex h-11 items-center">
        <div className="relative h-3.5 w-full overflow-hidden rounded-[7px] border-[3.2px] border-ink bg-bg">
          <div
            ref={fillRef}
            className="h-full bg-pri"
            style={{ width: `calc(${(pct * 100).toFixed(2)}% + 4px)` }}
          />
        </div>

        <div
          ref={wrapRef}
          className="pointer-events-none absolute top-1/2 -translate-y-1/2"
          style={{ left: `calc(${(pct * 100).toFixed(2)}% - ${(pct * 28).toFixed(2)}px)` }}
        >
          <div
            ref={bubbleRef}
            style={{ left: 14, transform: "translateX(-50%)", transformOrigin: "50% 160%" }}
            className={cn(
              "sk-sld-bubble absolute -top-9 min-w-[54px] rounded-[9px] border-[2.6px] border-ink bg-bg px-2.5 py-0.5 text-center font-display text-[13px] leading-tight font-extrabold whitespace-nowrap text-ink shadow-[2px_3px_0_var(--sk-soft)] transition-colors will-change-transform",
              dragging && "bg-chip",
            )}
          >
            {formatValue(value)}
          </div>
          <div
            ref={thumbRef}
            className={cn(
              "grid size-7 place-items-center rounded-full border-[3.2px] border-ink bg-bg shadow-[2px_3px_0_var(--sk-soft)] will-change-transform",
              dragging && "bg-chip",
            )}
          >
            <span aria-hidden="true" className={cn("size-2 rounded-full transition-colors", dragging ? "bg-acc" : "bg-pri")} />
          </div>
        </div>

        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={label}
          aria-valuetext={formatValue(value)}
          onPointerDown={() => setDragging(true)}
          onChange={(e) => handleInput(Number(e.target.value))}
          onPointerUp={handleRelease}
          onPointerCancel={handleRelease}
          onBlur={() => setDragging(false)}
          onKeyUp={handleRelease}
          className="absolute inset-y-0 -inset-x-1 h-full w-[calc(100%+8px)] cursor-ew-resize opacity-0"
        />
      </div>
    </div>
  );
}
