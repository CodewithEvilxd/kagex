"use client";

import { useRef, useState } from "react";
import { at, burst, dotted, hollow, isReducedMotion, kira, later, lines, puff, ring, rnd, sfx, shards, slash, ticks } from "@/lib/sakuga-fx";
import { cn } from "@/lib/utils";

// Sakuga Checkbox: adapted from finktheartist/sakuga-vfx/checkbox/checkbox.js
// Twin crescent slashes swing round, shards fly, check draws itself, and dotted ズザッ lands above.
export function SakugaCheckbox({
  checked,
  onChange,
  label,
  className,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  className?: string;
}) {
  const boxRef = useRef<HTMLSpanElement | null>(null);

  const toggle = () => {
    const next = !checked;
    onChange(next);
    if (!boxRef.current || isReducedMotion()) return;
    const c = at(boxRef.current);
    boxRef.current.animate(
      [{ transform: "scale(0.68) rotate(6deg)" }, { transform: "scale(1.08) rotate(-2deg)" }, { transform: "scale(1) rotate(0deg)" }],
      { duration: 240, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
    );
    if (next) {
      slash(c.x + 8, c.y + 2, { len: 130, ang: -0.42, thick: 12, life: 0.48 });
      slash(c.x - 6, c.y + 12, { len: 96, ang: 2.72, thick: 7, life: 0.52 });
      lines(c.x - 30, c.y + 24, { n: 6, dir: 2.75, len: 52, spread: 14 });
      shards(c.x, c.y, { n: 6, speed: 185, size: 6, arc: Math.PI * 2, grav: 260 });
      later(340, () => kira(c.x + 22, c.y - 20, { r: 9.5 }));
      sfx("zuza", c.x + 26, c.y - 52, { size: 102, rot: -0.11, ...dotted() });
    } else {
      puff(c.x, c.y, { size: 7, n: 3, life: 0.4 });
    }
  };

  return (
    <label className={cn("inline-flex cursor-pointer items-center gap-3 select-none", className)}>
      <input
        type="checkbox"
        checked={checked}
        onChange={toggle}
        className="peer sr-only"
      />
      <span
        ref={boxRef}
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-[9px] border-[3px] border-ink bg-bg shadow-[4px_5px_0_var(--sk-soft)] transition-[transform,background-color] duration-150 active:scale-90 peer-focus-visible:outline-[2.5px] peer-focus-visible:outline-offset-[3px] peer-focus-visible:outline-acc",
          checked && "sk-chk-on bg-chip",
        )}
      >
        <svg viewBox="0 0 24 24" className="sk-chk-svg size-5 fill-none stroke-ink stroke-[4]" aria-hidden="true">
          <path d="M4 13 9.5 18.5 20 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="font-sans text-[14px] font-semibold text-ink">{label}</span>
    </label>
  );
}

// Sakuga Radio Option: adapted from finktheartist/sakuga-vfx/radio/radio.js
// Fan of pink wedges, speed lines, two puffs, and hollow ポン!.
export function SakugaRadioOption({
  name,
  value,
  checked,
  onSelect,
  label,
  className,
}: {
  name: string;
  value: string;
  checked: boolean;
  onSelect: (value: string) => void;
  label: string;
  className?: string;
}) {
  const dotRef = useRef<HTMLSpanElement | null>(null);

  const pick = () => {
    onSelect(value);
    if (dotRef.current && !isReducedMotion()) {
      const c = at(dotRef.current);
      ticks(c.x, c.y, { dir: -2.3, n: 4, r: 18, len: 14, fan: 0.36, life: 0.48 });
      lines(c.x - 24, c.y + 16, { n: 3, dir: 2.6, len: 24, spread: 6 });
      puff(c.x + 24, c.y - 20, { size: 7.5, n: 3, vx: 15, vy: -13, life: 0.65 });
      later(110, () => puff(c.x + 68, c.y + 2, { size: 6.5, n: 3, vx: 10, vy: -10, life: 0.55 }));
      sfx("pon", c.x + 56, c.y - 54, { size: 84, rot: 0.06, life: 0.78, ...hollow() });
    }
  };

  return (
    <label className={cn("inline-flex cursor-pointer items-center gap-2.5 select-none", className)}>
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={pick}
        className="peer sr-only"
      />
      <span
        ref={dotRef}
        className="grid size-7 shrink-0 place-items-center rounded-full border-[3px] border-ink bg-bg shadow-[2.5px_3px_0_var(--sk-soft)] transition-transform duration-150 active:scale-90 peer-focus-visible:outline-[2.5px] peer-focus-visible:outline-offset-[3px] peer-focus-visible:outline-acc"
      >
        <span
          aria-hidden="true"
          className={cn(
            "size-4 rounded-full bg-pri transition-transform duration-200 ease-(--kx-ease-out)",
            checked ? "scale-100" : "scale-0",
          )}
        />
      </span>
      <span className="font-sans text-[14px] font-bold text-ink">{label}</span>
    </label>
  );
}

// Sakuga Input: adapted from finktheartist/sakuga-vfx/input/input.js
// Measures caret position on a 2D canvas and kicks up dust puffs & shards right where the user types.
export function SakugaInput({
  value,
  onChange,
  placeholder,
  label,
  className,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  label: string;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const measureCtxRef = useRef<CanvasRenderingContext2D | null>(null);

  const bumpCaret = (inp: HTMLInputElement) => {
    if (isReducedMotion()) return;
    inp.animate(
      [{ transform: "scale(0.985)" }, { transform: "scale(1.01)" }, { transform: "scale(1)" }],
      { duration: 150, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
    );
    if (!measureCtxRef.current && typeof document !== "undefined") {
      measureCtxRef.current = document.createElement("canvas").getContext("2d");
    }
    const m = measureCtxRef.current;
    const c = at(inp, 0, 0.5);
    let caretX = c.x + 24;
    if (m) {
      const cs = getComputedStyle(inp);
      m.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const shown = inp.value.slice(0, inp.selectionStart ?? inp.value.length);
      caretX = c.x + 16 + Math.min(Math.max(0, c.w - 32), m.measureText(shown).width);
    }
    puff(caretX, c.y + 8, { size: rnd(4, 5.8), n: 2, vy: -20, vx: rnd(-10, 10), life: 0.38 });
    if (Math.random() < 0.35) {
      shards(caretX, c.y + 5, { n: 2, speed: 105, size: 3, life: 0.45 });
    }
  };

  return (
    <input
      ref={inputRef}
      type="text"
      aria-label={label}
      value={value}
      placeholder={placeholder}
      onFocus={(e) => {
        if (isReducedMotion()) return;
        const c = at(e.currentTarget, 1, 0);
        ticks(c.x - 6, c.y - 4, { dir: -1.05, n: 3, r: 5, len: 15, fan: 0.36, life: 0.45 });
      }}
      onChange={(e) => {
        bumpCaret(e.currentTarget);
        onChange(e.target.value);
      }}
      className={cn(
        "w-full rounded-[15px] border-[3.2px] border-ink bg-bg px-4 py-2.5 font-mono text-[14px] font-semibold text-ink shadow-[5px_6px_0_var(--sk-soft)] transition-colors outline-none placeholder:text-mute focus:bg-chip focus-visible:outline-[2.5px] focus-visible:outline-offset-[3px] focus-visible:outline-acc",
        className,
      )}
    />
  );
}

// Sakuga Rating: adapted from finktheartist/sakuga-vfx/rating/rating.js
// Sequential 60ms star pop with dust puffs, pink fan ticks, 5/5 starburst + shards, hollow ポン! & glint.
export function SakugaRating({
  onRate,
  className,
}: {
  onRate?: (stars: number) => void;
  className?: string;
}) {
  const [rating, setRating] = useState(5);
  const [hover, setHover] = useState(0);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const select = (val: number, btn?: HTMLButtonElement | null) => {
    setRating(val);
    onRate?.(val);
    if (isReducedMotion() || !btn) return;
    for (let s = 1; s <= val; s++) {
      const starBtn = btnRefs.current[s - 1];
      if (!starBtn) continue;
      later((s - 1) * 55, () => {
        starBtn.animate(
          [{ transform: "scale(0.55) rotate(12deg)" }, { transform: "scale(1.24) rotate(-5deg)" }, { transform: "scale(1) rotate(0deg)" }],
          { duration: 260, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
        );
        const sc = at(starBtn);
        puff(sc.x, sc.y + 12, { size: 5, n: 2, life: 0.38 });
        if (s === val) {
          ticks(sc.x, sc.y, { dir: -Math.PI / 2, n: 8, r: 18, len: val === 5 ? 24 : 16, fan: 0.68, life: 0.5 });
          if (val === 5) {
            burst(sc.x, sc.y, { r: 44, life: 0.38 });
            shards(sc.x, sc.y, { n: 6, size: 5, arc: Math.PI * 2 });
          } else {
            ring(sc.x, sc.y, { r: 22, life: 0.3 });
          }
          sfx("pon", sc.x + 18, sc.y - 44, { size: val === 5 ? 114 : 88, rot: 0.08, life: 0.82, ...hollow() });
          later(260, () => kira(sc.x - 18, sc.y - 22, { r: 9 }));
        }
      });
    }
  };

  const shown = hover || rating;

  return (
    <div
      ref={wrapRef}
      role="radiogroup"
      aria-label="Rate Kagex developer experience"
      className={cn("inline-flex items-center gap-1", className)}
      onMouseLeave={() => setHover(0)}
    >
      {[1, 2, 3, 4, 5].map((star, idx) => {
        const lit = star <= shown;
        return (
          <button
            key={star}
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            type="button"
            role="radio"
            aria-checked={rating === star}
            aria-label={`${star} star${star === 1 ? "" : "s"}`}
            onMouseEnter={() => setHover(star)}
            onClick={(e) => select(star, e.currentTarget)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowUp") {
                e.preventDefault();
                const next = Math.min(5, rating + 1);
                btnRefs.current[next - 1]?.focus();
                select(next, btnRefs.current[next - 1]);
              } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
                e.preventDefault();
                const next = Math.max(1, rating - 1);
                btnRefs.current[next - 1]?.focus();
                select(next, btnRefs.current[next - 1]);
              }
            }}
            className="grid size-9 cursor-pointer place-items-center transition-transform duration-150 hover:scale-110 active:scale-90"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className={cn(
                "size-7 overflow-visible stroke-ink stroke-[2.2] stroke-linejoin-round transition-colors duration-150",
                lit ? "fill-pri" : "fill-bg",
              )}
            >
              <path d="M12 2.4l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.3l-5.9 3.1 1.2-6.5L2.5 9.3l6.6-.9z" />
            </svg>
          </button>
        );
      })}
    </div>
  );
}
