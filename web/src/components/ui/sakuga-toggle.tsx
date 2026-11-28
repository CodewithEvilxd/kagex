"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { at, hollow, isReducedMotion, kira, puff, sfx, Spring, ticks } from "@/lib/sakuga-fx";
import { cn } from "@/lib/utils";

const TOTAL_FRAMES = 43;
const FPS = 30;
const FRAME_W = 300;
const FRAME_H = 325;
const COLS = 8;
const ON_SEQ = Array.from({ length: TOTAL_FRAMES }, (_, i) => i);
const OFF_SEQ = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];

let cachedSheet: HTMLImageElement | null = null;
function getSheet(): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (!cachedSheet) {
    const img = new window.Image();
    img.src = "/sakuga/toggle-frames.webp";
    cachedSheet = img;
  }
  return cachedSheet;
}

// Sakuga Toggle: adapted from finktheartist/sakuga-vfx/toggle/toggle.js
// Plays the 43-frame cel-painted splash spritesheet (/sakuga/toggle-frames.webp) at 30 FPS.
export function SakugaToggle({
  checked,
  onChange,
  label,
  hint,
  className,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
  className?: string;
}) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const knobRef = useRef<HTMLSpanElement | null>(null);

  const [sheetReady, setSheetReady] = useState(false);
  const seqRef = useRef<number[]>([checked ? TOTAL_FRAMES - 1 : 0]);
  const posRef = useRef(0);
  const accRef = useRef(0);
  const shownRef = useRef(-1);
  const flippingRef = useRef(false);

  const pos = useRef(new Spring(checked ? 1 : 0, 380, 18));
  const sq = useRef(new Spring(1, 520, 15));
  const rafRef = useRef(0);

  const drawFrame = useCallback((frameIndex: number) => {
    const cv = canvasRef.current;
    const img = getSheet();
    if (!cv || !img || !img.complete || !img.naturalWidth) return false;
    const c = cv.getContext("2d");
    if (!c) return false;
    c.clearRect(0, 0, FRAME_W, FRAME_H);
    c.drawImage(
      img,
      (frameIndex % COLS) * FRAME_W,
      Math.floor(frameIndex / COLS) * FRAME_H,
      FRAME_W,
      FRAME_H,
      0,
      0,
      FRAME_W,
      FRAME_H,
    );
    shownRef.current = frameIndex;
    return true;
  }, []);

  const drive = useCallback(() => {
    if (rafRef.current) return;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.034, (now - last) / 1000);
      last = now;

      if (posRef.current < seqRef.current.length - 1) {
        accRef.current += dt * FPS;
        while (accRef.current >= 1 && posRef.current < seqRef.current.length - 1) {
          accRef.current -= 1;
          posRef.current++;
        }
      }
      const curFrame = seqRef.current[Math.min(seqRef.current.length - 1, posRef.current)];
      if (curFrame !== shownRef.current) {
        drawFrame(curFrame);
      }

      const x = pos.current.step(dt);
      const y = sq.current.step(dt);

      if (knobRef.current) {
        const stretch = 1 + Math.min(0.35, Math.abs(pos.current.v) * 0.04);
        knobRef.current.style.transform = `translateX(${(x * 26).toFixed(2)}px) scale(${stretch.toFixed(3)}, ${(1 / Math.sqrt(stretch)).toFixed(3)})`;
      }
      if (btnRef.current) {
        btnRef.current.style.transform = sq.current.settled
          ? ""
          : `scale(${(1 + (1 - y) * 0.24).toFixed(4)}, ${y.toFixed(4)})`;
      }

      if (pos.current.settled && sq.current.settled && posRef.current >= seqRef.current.length - 1) {
        rafRef.current = 0;
        return;
      }
      rafRef.current = requestAnimationFrame(frame);
    };
    rafRef.current = requestAnimationFrame(frame);
  }, [drawFrame]);

  useEffect(() => {
    const img = getSheet();
    if (!img) return;
    const onLoad = () => {
      setSheetReady(true);
      drawFrame(seqRef.current[Math.min(seqRef.current.length - 1, posRef.current)]);
    };
    if (img.complete && img.naturalWidth) {
      const id = window.requestAnimationFrame(onLoad);
      return () => window.cancelAnimationFrame(id);
    }
    img.addEventListener("load", onLoad, { once: true });
    return () => img.removeEventListener("load", onLoad);
  }, [drawFrame]);

  useEffect(() => {
    pos.current.to = checked ? 1 : 0;
    if (!flippingRef.current) {
      seqRef.current = [checked ? TOTAL_FRAMES - 1 : 0];
      posRef.current = 0;
      drawFrame(seqRef.current[0]);
    }
    drive();
  }, [checked, drawFrame, drive]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const toggle = () => {
    const next = !checked;
    flippingRef.current = true;
    onChange(next);
    window.setTimeout(() => {
      flippingRef.current = false;
    }, 0);

    seqRef.current = next ? ON_SEQ : OFF_SEQ;
    posRef.current = isReducedMotion() ? seqRef.current.length - 1 : 0;
    accRef.current = 0;
    drawFrame(seqRef.current[posRef.current]);

    sq.current.x = 0.8;
    sq.current.to = 1;
    pos.current.to = next ? 1 : 0;
    drive();

    if (btnRef.current && !isReducedMotion()) {
      const c = at(btnRef.current);
      if (next) {
        kira(c.x + c.w / 2 + 2, c.y - c.h / 2 - 4, { r: 14, life: 0.75 });
        ticks(c.x + c.w / 2 + 8, c.y - 4, { dir: -0.5, n: 3, r: 4, len: 13 });
        sfx("kachi", c.x + 8, c.y - 38, { size: 78, rot: -0.1, ...hollow() });
      } else {
        puff(c.x - c.w / 2, c.y, { size: 7, n: 3, vx: -16, vy: -8, life: 0.55 });
      }
    }
  };

  return (
    <div className={cn("flex items-center justify-between gap-4 pt-3", className)}>
      <div className="min-w-0">
        <span className="block font-sans text-[14px] font-bold text-ink">{label}</span>
        {hint && <span className="block font-mono text-[12px] text-fg-dim">{hint}</span>}
      </div>
      <button
        ref={btnRef}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={toggle}
        className={cn(
          "relative inline-flex h-[42px] w-[84px] shrink-0 cursor-pointer items-center justify-start rounded-full transition-colors duration-150 focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-acc",
          !sheetReady && "border-[3px] border-ink p-[3px] shadow-[3px_4px_0_var(--sk-soft)]",
          !sheetReady && (checked ? "bg-pri" : "bg-track/70"),
        )}
      >
        <canvas
          ref={canvasRef}
          width={FRAME_W}
          height={FRAME_H}
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute top-1/2 left-1/2 -mt-[90px] -ml-[58.5px] h-[126.75px] w-[117px]",
            !sheetReady && "opacity-0",
          )}
        />
        {!sheetReady && (
          <span
            ref={knobRef}
            aria-hidden="true"
            style={{ transform: `translateX(${checked ? 42 : 0}px)` }}
            className="relative grid size-[30px] place-items-center rounded-full border-[2.6px] border-ink bg-bg"
          >
            <span className="size-2 rounded-full bg-soft" />
          </span>
        )}
      </button>
    </div>
  );
}
