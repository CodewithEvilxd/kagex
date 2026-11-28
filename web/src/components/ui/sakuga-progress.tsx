"use client";

import { useEffect, useRef } from "react";
import {
  at,
  burst,
  clamp,
  drawBlob,
  drawShape,
  isReducedMotion,
  lerp,
  lines,
  P,
  puff,
  rnd,
  sfx,
  shards,
  Spring,
  TAU,
  ticks,
} from "@/lib/sakuga-fx";
import { cn } from "@/lib/utils";

const PAD_X = 24;
const PAD_TOP = 28;

// Storm-cloud lobe geometry from finktheartist/sakuga-vfx/progress/progress.js
const CLOUD_LOBES: readonly [number, number, number][] = [
  [0, -0.95, 1],
  [0.78, -0.55, 0.74],
  [-0.72, -0.78, 0.72],
  [0.36, -1.7, 0.7],
  [-0.4, -1.62, 0.62],
  [1.1, -1.32, 0.52],
  [-1.18, -0.28, 0.52],
  [0.62, 0.3, 0.5],
  [-0.86, 0.5, 0.52],
  [-1.5, 0.82, 0.38],
  [-2.05, 1.0, 0.24],
  [0.16, 0.72, 0.4],
];

type CloudLobe = { x: number; y: number; r: number; ph: number; w: number; i: number };
type Pebble = {
  u: number;
  s: number;
  ph: number;
  rot: number;
  lift: Spring;
  pts: [number, number][];
};

type SimState = {
  p: number;
  goal: number;
  doneAt: number;
  saidGogo: boolean;
  t: number;
  acc: number;
  spd: number;
  lobes: CloudLobe[];
  pebbles: Pebble[];
  size: Spring;
  lag: Spring;
  ck: Spring;
  tag: Spring;
  rest: Spring;
  init: boolean;
};

function paintProgress(
  cvs: HTMLCanvasElement,
  wrap: HTMLDivElement,
  bar: HTMLDivElement,
  badge: HTMLSpanElement | null,
  st: SimState,
  dt: number,
): boolean {
  const g = cvs.getContext("2d");
  if (!g) return false;

  const dpr = Math.min(2.5, window.devicePixelRatio || 1);
  const cw = Math.max(1, wrap.clientWidth + PAD_X * 2);
  const ch = Math.max(1, wrap.clientHeight + PAD_TOP);
  const pxW = Math.round(cw * dpr);
  const pxH = Math.round(ch * dpr);
  if (cvs.width !== pxW || cvs.height !== pxH) {
    cvs.width = pxW;
    cvs.height = pxH;
  }
  cvs.style.width = `${cw}px`;
  cvs.style.height = `${ch}px`;

  st.t += dt;

  if (!st.doneAt && st.p < st.goal) {
    st.p = Math.min(st.goal, st.p + dt * clamp((st.goal - st.p) * 3.8, 0.18, 1.3));
  } else if (!st.doneAt && st.p > st.goal) {
    st.p = st.goal;
  }

  const nextStep = st.p;
  st.spd = lerp(st.spd, dt > 0 ? Math.abs(st.goal - nextStep) * 1.6 : 0, Math.min(1, dt * 8));

  // Local coordinates pinned inside wrapRef (immune to page scroll / smooth-scroll lag)
  const L = bar.offsetLeft + PAD_X;
  const bW = bar.offsetWidth;
  const bH = bar.offsetHeight;
  const R = L + bW;
  const bx = L + bW / 2;
  const top = bar.offsetTop + PAD_TOP;
  const cy = top + bH / 2;
  const p = st.p;
  const lead = L + 4 + (bW - 8) * p;
  const gy = cy + bH / 2 + 20;

  const rect = bar.getBoundingClientRect();
  const vis = rect.bottom > -80 && rect.top < window.innerHeight + 80;
  const docBar = dt > 0 && vis ? at(bar) : null;

  if (docBar && !st.doneAt && p > 0.05 && p < 0.99 && st.p < st.goal + 0.01) {
    const docLead = docBar.x - docBar.w / 2 + 4 + (docBar.w - 8) * p;
    const docTop = docBar.y - docBar.h / 2;
    st.acc += dt * (5 + st.spd * 28);
    while (st.acc > 1) {
      st.acc -= 1;
      const S = 8 + 18 * Math.sqrt(p);
      if (Math.random() < 0.5) {
        puff(docLead - S * rnd(0.8, 1.5), docTop - S * rnd(0.05, 0.75), {
          size: rnd(3, 5) + p * 2.5,
          n: 2,
          vx: -rnd(36, 80),
          vy: rnd(-12, 4),
          life: rnd(0.35, 0.65),
        });
      } else {
        lines(docLead - S * 1.2, docTop - S * rnd(0.15, 1.1), {
          n: 1,
          dir: Math.PI,
          len: 28 + st.spd * 85,
          spread: 3,
          life: 0.28,
        });
      }
    }
  }

  if (docBar && !st.saidGogo && !st.doneAt && p > 0.28 && p < 0.92) {
    const docL = docBar.x - docBar.w / 2;
    const docTop = docBar.y - docBar.h / 2;
    st.saidGogo = true;
    sfx("gogo", docBar.x - 24, docTop - 34, { size: 120, rot: -0.09, life: 1.4 });
    ticks(docBar.x + 42, docTop - 44, { dir: -0.5, n: 2, r: 4, len: 10, life: 0.55 });
    ticks(docL + 8, docTop - 24, { dir: Math.PI + 0.3, n: 2, r: 4, len: 10, life: 0.55 });
  }

  if (!st.doneAt && p >= 0.995) {
    st.doneAt = st.t || 1;
    st.p = 1;
    if (docBar) {
      const docR = docBar.x + docBar.w / 2;
      const docTop = docBar.y - docBar.h / 2;
      burst(docR - 64, docBar.y, { r: 74, spikes: 15, life: 0.45 });
      shards(docR - 52, docBar.y, { n: 10, speed: 240, size: 6.5, life: 0.8, arc: TAU });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + rnd(0.5);
        puff(docR - 58 + Math.cos(a) * 56, docBar.y + Math.sin(a) * 26, {
          size: rnd(7, 11),
          n: 4,
          vx: Math.cos(a) * 40,
          vy: Math.sin(a) * 24 - 6,
          life: rnd(0.55, 0.9),
        });
      }
      sfx("don", docBar.x - 16, docTop - 36, { size: 140, rot: -0.1, life: 0.9 });
    }
    st.tag.x = 1.35;
  }

  const tagScale = st.tag.step(dt);
  if (badge) {
    badge.style.transform =
      Math.abs(tagScale - 1) < 0.002 ? "" : `skewX(-12deg) scale(${tagScale.toFixed(3)})`;
  }

  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, cw, ch);
  g.lineJoin = "round";
  g.lineCap = "round";

  // Ground line & lifting pebbles beneath bar
  const reach = clamp(p * 1.2 + (st.doneAt ? 1 : 0));
  const gx1 = lerp(L + 10, R - 10, reach);
  if (reach > 0.02) {
    g.strokeStyle = P.line;
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(L + 10, gy);
    g.lineTo(gx1, gy);
    for (let x = L + 26; x < gx1 - 6; x += 37) {
      g.moveTo(x, gy);
      g.lineTo(x + 3, gy - 4);
      g.moveTo(x + 5, gy);
      g.lineTo(x + 6.5, gy - 2.5);
    }
    g.stroke();
  }

  let pebbleMoving = false;
  for (const q of st.pebbles) {
    const px = L + bW * q.u;
    q.lift.to = !st.doneAt && lead > px - 16 ? 1 : 0;
    const up = q.lift.step(dt);
    if (Math.abs(up - q.lift.to) > 0.005 || Math.abs(q.lift.v) > 0.01) pebbleMoving = true;
    if (reach < q.u - 0.04 && up < 0.01) continue;
    const y = gy - q.s * 0.7 - up * (6 + q.s * 1.3) + (up > 0.02 ? Math.sin(st.t * 3 + q.ph) * 1.8 * up : 0);
    const path = new Path2D();
    g.save();
    g.translate(px, y);
    g.rotate(q.rot + (up > 0.02 ? up * Math.sin(st.t * 2 + q.ph) * 0.5 : 0));
    q.pts.forEach(([x, yy], n) => {
      if (n) path.lineTo(x * q.s, yy * q.s);
      else path.moveTo(x * q.s, yy * q.s);
    });
    path.closePath();
    drawShape(g, path, 1.1, q.s * 0.5);
    g.restore();

    if (up > 0.15 && up < 0.9 && q.lift.v > 0.6) {
      g.save();
      g.strokeStyle = P.accent;
      g.lineWidth = 2.2;
      g.beginPath();
      for (const a of [-1.9, -1.57, -1.24]) {
        g.moveTo(px + Math.cos(a) * (q.s + 5), y + Math.sin(a) * (q.s + 5));
        g.lineTo(px + Math.cos(a) * (q.s + 10), y + Math.sin(a) * (q.s + 10));
      }
      g.stroke();
      g.restore();
    }
  }

  // Steady resting small ground clouds after completion
  st.rest.to = st.doneAt ? 1 : 0;
  const rs = Math.max(0, st.rest.step(dt));
  if (rs > 0.04) {
    for (const [rx, d] of [
      [L + 30, -1],
      [R - 36, 1],
    ] as const) {
      drawBlob(
        g,
        [
          [rx, gy - 7 * rs, 7 * rs],
          [rx + 7 * d, gy - 5 * rs, 5.2 * rs],
          [rx - 5 * d, gy - 4 * rs, 4.8 * rs],
          [rx + 2 * d, gy - 12 * rs, 4.8 * rs],
        ],
        1.2,
        { lx: 1, arcs: true },
      );
    }
  }

  // Rolling storm cloud on active fill edge while spawning
  st.size.to = st.doneAt || p < 0.02 ? 0 : 8 + 18 * Math.sqrt(p);
  st.lag.to = st.spd;
  const S = Math.max(0, st.size.step(dt));
  const drag = st.lag.step(dt);
  if (S > 0.6) {
    drawBlob(
      g,
      st.lobes.map((l) => {
        const boil = 1 + 0.16 * Math.sin(st.t * l.w + l.ph);
        const roll = 0.82 + 0.22 * Math.sin(st.t * 2.6 - l.i * 0.9);
        return [
          lead + 2 + (l.x + Math.cos(st.t * l.w * 0.7 + l.ph) * 0.1 - drag * 1.4 * Math.max(0, -l.y) * 0.45) * S,
          cy - 2 + (l.y + Math.sin(st.t * l.w * 0.7 + l.ph) * 0.1) * S,
          l.r * S * boil * roll,
        ];
      }),
      1.5,
      { lx: 1, arcs: true, deep: 1.6 },
    );
  }

  // Crisp settled pink check + glint locked above completed bar
  st.ck.to = st.doneAt ? 1 : 0;
  const ck = Math.max(0, st.ck.step(dt));
  if (ck > 0.04) {
    const cx = bx + 2;
    const cyCheck = top - 28;
    g.save();
    g.translate(cx, cyCheck);
    g.rotate((1 - ck) * -0.45);
    g.scale(ck * 0.82, ck * 0.82);
    g.strokeStyle = P.accent;
    g.lineWidth = 8.5;
    g.lineJoin = "miter";
    g.lineCap = "butt";
    g.beginPath();
    g.moveTo(-24, 2);
    g.lineTo(-7, 19);
    g.lineTo(25, -21);
    g.stroke();

    g.lineCap = "round";
    g.lineWidth = 3.5;
    g.beginPath();
    for (const [a, d] of [
      [-2.6, 48],
      [-2.95, 50],
      [-0.35, 46],
      [-0.1, 50],
    ] as const) {
      g.moveTo(Math.cos(a) * d, Math.sin(a) * d * 0.7);
      g.lineTo(Math.cos(a) * (d + 11), Math.sin(a) * (d + 11) * 0.7);
    }
    g.stroke();

    const spS = 13;
    const q = spS * 0.14;
    const sp = new Path2D();
    g.translate(64, 22);
    sp.moveTo(0, -spS);
    sp.quadraticCurveTo(q, -q, spS * 0.75, 0);
    sp.quadraticCurveTo(q, q, 0, spS);
    sp.quadraticCurveTo(-q, q, -spS * 0.75, 0);
    sp.quadraticCurveTo(-q, -q, 0, -spS);
    g.fillStyle = P.fill;
    g.fill(sp);
    g.strokeStyle = P.ink;
    g.lineWidth = 2.2;
    g.stroke(sp);
    g.restore();
  }

  return (
    !st.doneAt ||
    st.p < 0.999 ||
    S > 0.4 ||
    pebbleMoving ||
    Math.abs(st.ck.x - st.ck.to) > 0.002 ||
    Math.abs(st.ck.v) > 0.01 ||
    Math.abs(st.rest.x - st.rest.to) > 0.002 ||
    Math.abs(st.rest.v) > 0.01 ||
    Math.abs(tagScale - 1) > 0.002 ||
    Math.abs(st.tag.v) > 0.01
  );
}

// Sakuga Progress: adapted from finktheartist/sakuga-vfx/progress/progress.js
// Scroll-locked local canvas keeps ground line & checkmark steady while preserving spawn burst effects.
export function SakugaProgress({
  value,
  badgeText,
  label = "Boot progress",
  className,
}: {
  value: number;
  badgeText?: string;
  label?: string;
  className?: string;
}) {
  const clamped = clamp(value, 0, 100);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const badgeRef = useRef<HTMLSpanElement | null>(null);
  const kickRef = useRef<(() => void) | null>(null);

  const simRef = useRef<SimState>({
    p: clamped / 100,
    goal: clamped / 100,
    doneAt: clamped >= 100 ? 1 : 0,
    saidGogo: false,
    t: 0,
    acc: 0,
    spd: 0,
    lobes: [] as CloudLobe[],
    pebbles: [] as Pebble[],
    size: new Spring(0, 90, 13),
    lag: new Spring(0, 120, 16),
    ck: new Spring(clamped >= 100 ? 1 : 0, 260, 13),
    tag: new Spring(1, 500, 13),
    rest: new Spring(clamped >= 100 ? 1 : 0, 160, 14),
    init: false,
  });

  useEffect(() => {
    const s = simRef.current;
    if (!s.lobes.length) {
      s.lobes = CLOUD_LOBES.map(([x, y, r], i) => ({ x, y, r, ph: rnd(TAU), w: rnd(1.4, 2.6), i }));
    }
    if (!s.pebbles.length) {
      s.pebbles = [0.14, 0.31, 0.5, 0.69, 0.87].map((u) => ({
        u,
        s: rnd(3.2, 5.2),
        ph: rnd(TAU),
        rot: rnd(-0.5, 0.5),
        lift: new Spring(0, 70, 7),
        pts: [
          [-1, 0.4],
          [-0.5, -0.8],
          [0.5, -1],
          [1, 0.1],
          [0.3, 0.9],
        ].map(([px, py]) => [px * rnd(0.8, 1.2), py * rnd(0.8, 1.2)] as [number, number]),
      }));
    }
    const nextGoal = clamped / 100;
    if (!s.init) {
      s.init = true;
      s.p = nextGoal;
      s.goal = nextGoal;
      s.doneAt = nextGoal >= 1 ? 1 : 0;
      kickRef.current?.();
      return;
    }
    if (nextGoal < s.p - 0.005) {
      s.p = nextGoal;
      s.doneAt = 0;
      s.saidGogo = false;
      s.size.x = 0;
      s.ck.x = 0;
      s.ck.to = 0;
      s.rest.x = 0;
      s.rest.to = 0;
    }
    s.goal = nextGoal;
    if (nextGoal < 1) s.tag.x = 1.08;
    kickRef.current?.();
  }, [clamped]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const cvs = canvasRef.current;
    const bar = barRef.current;
    if (!wrap || !cvs || !bar) return;
    let raf = 0;
    let lastMs = performance.now();

    const step = (now: number) => {
      raf = 0;
      const dt = Math.min(0.034, Math.max(0, (now - lastMs) / 1000));
      lastMs = now;
      const active = paintProgress(cvs, wrap, bar, badgeRef.current, simRef.current, isReducedMotion() ? 0 : dt);
      if (active && !isReducedMotion()) {
        raf = requestAnimationFrame(step);
      }
    };

    const kick = () => {
      if (isReducedMotion()) {
        paintProgress(cvs, wrap, bar, badgeRef.current, simRef.current, 0);
        return;
      }
      if (!raf) {
        lastMs = performance.now();
        raf = requestAnimationFrame(step);
      }
    };

    kickRef.current = kick;
    paintProgress(cvs, wrap, bar, badgeRef.current, simRef.current, 0);

    const ro = new ResizeObserver(() => {
      paintProgress(cvs, wrap, bar, badgeRef.current, simRef.current, 0);
    });
    ro.observe(wrap);

    return () => {
      kickRef.current = null;
      ro.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={wrapRef} className={cn("relative w-full pt-10 pb-2", className)}>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute max-w-none"
        style={{ left: -PAD_X, top: -PAD_TOP }}
      />
      <div
        ref={barRef}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamped)}
        className="relative h-9 w-full overflow-hidden rounded-[18px] border-[3.4px] border-ink bg-bg shadow-[4px_5px_0_var(--sk-soft)]"
      >
        <div
          data-full={clamped >= 100 ? "true" : undefined}
          className="sk-prog-fill h-full transition-[width] duration-150 ease-(--kx-ease-out)"
          style={{ width: `${clamped}%` }}
        />
      </div>
      <div className="relative mt-7 flex justify-center">
        <span ref={badgeRef} className="sk-badge text-[17px]">
          <span>{badgeText ?? `${Math.round(clamped)}%`}</span>
        </span>
      </div>
    </div>
  );
}
