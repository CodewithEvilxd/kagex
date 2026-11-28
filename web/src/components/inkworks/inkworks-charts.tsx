"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { INK_HEX, mod } from "./inkworks-kit";
import { KAGEX_META, KAGEX_PHASES, type CutawayState, type PhaseSpec } from "./kagex-cutaway";

/** Semicircular SVG dial gauge matching Inkworks sheet Block B. */
export function InkworksGauge({
  value,
  max = 100,
  red = 80,
  minor = 5,
  major = 20,
  label = "VSOCK OPS/M",
  unit = "ops/m",
}: {
  value: number;
  max?: number;
  red?: number;
  minor?: number;
  major?: number;
  label?: string;
  unit?: string;
}) {
  const A0 = -210;
  const A1 = 30;
  const D2R = Math.PI / 180;
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  const pt = (v: number, r: number): [number, number] => {
    const a = (A0 + (A1 - A0) * clamp(v / max)) * D2R;
    return [100 + r * Math.cos(a), 100 + r * Math.sin(a)];
  };

  const ticks = useMemo(() => {
    const out: { x0: number; y0: number; x1: number; y1: number; major: boolean; v: number; tx: number; ty: number }[] = [];
    for (let v = 0; v <= max + 1e-6; v += minor) {
      const isMajor = Math.abs(v / major - Math.round(v / major)) < 1e-6;
      const [x0, y0] = pt(v, isMajor ? 78 : 83);
      const [x1, y1] = pt(v, 91);
      const [tx, ty] = pt(v, 65);
      out.push({ x0, y0, x1, y1, major: isMajor, v: Math.round(v), tx, ty });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [max, minor, major]);

  const [ax0, ay0] = pt(0, 92);
  const [ax1, ay1] = pt(max, 92);
  const [rx0, ry0] = pt(red, 88);
  const [rx1, ry1] = pt(max, 88);
  const redLargeArc = ((max - red) / max) * 240 > 180 ? 1 : 0;
  const needleDeg = A0 + (A1 - A0) * clamp(value / max) + 90;

  return (
    <div className="relative mx-auto w-full max-w-[200px]">
      <svg viewBox="0 0 200 148" className="block w-full overflow-visible" aria-hidden="true">
        <path
          d={`M${rx0.toFixed(1)} ${ry0.toFixed(1)} A88 88 0 ${redLargeArc} 1 ${rx1.toFixed(1)} ${ry1.toFixed(1)}`}
          fill="none"
          stroke="#e5482f"
          strokeWidth="4"
        />
        <path
          d={`M${ax0.toFixed(1)} ${ay0.toFixed(1)} A92 92 0 1 1 ${ax1.toFixed(1)} ${ay1.toFixed(1)}`}
          fill="none"
          stroke="rgba(29,26,74,0.55)"
          strokeWidth="1.2"
        />
        {ticks.map((t) => (
          <g key={t.v}>
            <line
              x1={t.x0}
              y1={t.y0}
              x2={t.x1}
              y2={t.y1}
              stroke={t.v >= red ? "#e5482f" : INK_HEX}
              strokeWidth={t.major ? 1.6 : 0.85}
            />
            {t.major && (
              <text
                x={t.tx}
                y={t.ty + 3.5}
                textAnchor="middle"
                fontFamily="var(--font-mono), monospace"
                fontSize="10"
                fontWeight="600"
                fill="rgba(29,26,74,0.78)"
              >
                {t.v}
              </text>
            )}
          </g>
        ))}
        <text
          x="100"
          y="58"
          textAnchor="middle"
          fontFamily="var(--font-mono), monospace"
          fontSize="7"
          fontWeight="700"
          letterSpacing="1.2"
          fill="rgba(29,26,74,0.5)"
        >
          {label}
        </text>
        <g transform={`rotate(${needleDeg.toFixed(1)} 100 100)`}>
          <line x1="100" y1="100" x2="100" y2="23" stroke="#e5482f" strokeWidth="2.1" strokeLinecap="round" />
          <line x1="100" y1="100" x2="100" y2="114" stroke="#e5482f" strokeWidth="2.3" />
        </g>
        <circle cx="100" cy="100" r="6" fill="#ffffff" stroke={INK_HEX} strokeWidth="1.5" />
      </svg>
      <div className="pointer-events-none absolute right-0 bottom-[10%] left-0 text-center">
        <b className="font-mono text-[22px] leading-none font-extrabold text-ink tabular-nums">{Math.round(value)}</b>
        <span className="ml-1 font-mono text-[10px] font-semibold tracking-[0.06em] text-fg-dim uppercase">{unit}</span>
      </div>
    </div>
  );
}

/** Real-time Inkworks Canvas 2D X-Y closed-curve loop plot in semantic phase colors. */
export function InkworksLoopPlot({
  theta,
  phiFocused,
  input = 0.35,
  yUnit = "MB/s",
  xTicks = ["0° mcp", "vsock cycle", "360°"],
  yMin = 95,
  evaluateY,
  evaluateX,
  className,
}: {
  theta: number;
  phiFocused: number;
  input?: number;
  yUnit?: string;
  xTicks?: [string, string, string];
  yMin?: number;
  evaluateX?: (phi: number) => number;
  evaluateY?: (phi: number, inputVal: number) => number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const peakRef = useRef(yMin);
  const drawRef = useRef<() => void>(() => {});

  const draw = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const w = Math.round(r.width * 2);
    const h = Math.round(r.height * 2);
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    const ctx = cv.getContext("2d");
    if (!ctx) return;

      const xFn = evaluateX ?? ((p: number) => KAGEX_META.plot.x(p));
      const yFn =
        evaluateY ??
        ((p: number, inp: number) =>
          KAGEX_META.plot.y(p, {
            theta,
            phi: [p],
            playing: false,
            input: inp,
            rate: 42,
            slow: 2,
            focus: 0,
            layers: {},
            mech: {
              blockedRequests: 0,
              allowedRequests: 0,
              snapshotHits: 0,
              purgePulse: 0,
              allowPulse: 0,
              diffPulse: 0,
              ingressPulse: 0,
              activeCallout: null,
              burstMode: false,
            },
          } satisfies CutawayState));

      let peak = 0;
      for (let phi = 0; phi < 360; phi += 4) peak = Math.max(peak, yFn(phi, input));
      peakRef.current += (Math.max(yMin, peak * 1.12) - peakRef.current) * 0.25;
      const pMax = peakRef.current;

      ctx.clearRect(0, 0, w, h);
      const padL = 56;
      const padB = 42;
      const padT = 14;
      const padR = 14;
      const toX = (v: number) => padL + (w - padL - padR) * Math.min(1, Math.max(0, v));
      const toY = (v: number) => h - padB - (h - padB - padT) * (v / pMax);

      ctx.strokeStyle = "rgba(29,26,74,0.14)";
      ctx.lineWidth = 1;
      for (let k = 0; k <= 4; k++) {
        const y = padT + ((h - padB - padT) * k) / 4;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(w - padR, y);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(29,26,74,0.58)";
      ctx.beginPath();
      ctx.moveTo(padL, padT);
      ctx.lineTo(padL, h - padB);
      ctx.lineTo(w - padR, h - padB);
      ctx.stroke();

      ctx.fillStyle = "rgba(29,26,74,0.62)";
      ctx.font = "600 18px monospace";
      ctx.textAlign = "right";
      ctx.fillText(`${Math.round(pMax)}`, padL - 8, padT + 8);
      ctx.fillText("0", padL - 8, h - padB + 4);
      ctx.save();
      ctx.translate(16, (h - padB + padT) / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "center";
      ctx.fillText(yUnit, 0, 0);
      ctx.restore();

      const [xl, xm, xr] = xTicks;
      ctx.textAlign = "left";
      ctx.fillText(xl, padL + 4, h - 12);
      ctx.textAlign = "right";
      ctx.fillText(xr, w - padR, h - 12);
      ctx.textAlign = "center";
      ctx.fillText(xm, (padL + w) / 2, h - 12);

      const bounds = KAGEX_META.bounds;
      ctx.lineWidth = 3.2;
      ctx.lineJoin = "round";
      for (let s = 0; s < KAGEX_PHASES.length; s++) {
        const a = bounds[s];
        const bEnd = s + 1 < bounds.length ? bounds[s + 1] : 360;
        const len = Math.max(1, bEnd - a);
        ctx.strokeStyle = KAGEX_PHASES[s].color;
        ctx.beginPath();
        const steps = 28;
        for (let k = 0; k <= steps; k++) {
          const rawPhi = a + (len * k) / steps;
          const phi = rawPhi >= 360 ? 359.999 : rawPhi;
          const x = toX(xFn(phi));
          const y = toY(yFn(phi, input));
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      const curPhi = mod(phiFocused, 360);
      const dx = toX(xFn(curPhi));
      const dy = toY(yFn(curPhi, input));
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(dx, dy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
  }, [evaluateX, evaluateY, input, phiFocused, theta, xTicks, yMin, yUnit]);

  useEffect(() => {
    drawRef.current = draw;
    draw();
  }, [draw]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ro = new ResizeObserver(() => drawRef.current());
    ro.observe(cv);
    return () => ro.disconnect();
  }, []);

  return <canvas ref={canvasRef} className={className ?? "block aspect-[560/280] w-full"} />;
}

/** Multi-row scrubbable Inkworks Canvas 2D cycle chart (rows = parallel microVMs). */
export function InkworksCycleChart({
  theta,
  focus,
  rowLabels,
  offsets,
  phases = KAGEX_PHASES,
  bounds = KAGEX_META.bounds,
  markers = KAGEX_META.chart.markers,
  onScrub,
  onSelectFocus,
}: {
  theta: number;
  focus: number;
  rowLabels: string[];
  offsets: number[];
  phases?: PhaseSpec[];
  bounds?: number[];
  markers?: { at: number; kind: "spark" | "tick" }[];
  onScrub: (nextTheta: number) => void;
  onSelectFocus: (idx: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef<() => void>(() => {});
  const draggingRef = useRef(false);
  const thetaRef = useRef(theta);
  useEffect(() => {
    thetaRef.current = theta;
  }, [theta]);

  const GUT = 62;
  const rows = Math.max(1, rowLabels.length);

  const scrubPointer = useCallback(
    (clientX: number, rect: DOMRect) => {
      const frac = Math.min(1, Math.max(0, (clientX - rect.left - GUT) / Math.max(1, rect.width - GUT - 8)));
      const deg = frac * 360;
      let delta = deg - mod(thetaRef.current, 360);
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      onScrub(thetaRef.current + delta);
    },
    [onScrub],
  );

  const draw = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const nextW = Math.round(r.width * dpr);
    const nextH = Math.round(r.height * dpr);
    if (cv.width !== nextW || cv.height !== nextH) {
      cv.width = nextW;
      cv.height = nextH;
    }
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const W = r.width;
      const H = r.height;
      ctx.clearRect(0, 0, W, H);
      const top = 4;
      const axisH = 18;
      const rowH = (H - top - axisH) / rows;
      const xOf = (deg: number) => GUT + ((W - GUT - 8) * deg) / 360;

      ctx.font = "600 10.5px monospace";
      ctx.textBaseline = "middle";

      for (let i = 0; i < rows; i++) {
        const y = top + i * rowH;
        const isFocus = i === focus;
        const off = offsets[i] ?? 0;
        ctx.fillStyle = isFocus ? INK_HEX : "rgba(29,26,74,0.52)";
        ctx.textAlign = "left";
        ctx.fillText(rowLabels[i], 4, y + rowH / 2);

        for (let s = 0; s < phases.length; s++) {
          const nextBound = s + 1 < bounds.length ? bounds[s + 1] : 360;
          const len = Math.max(1, nextBound - bounds[s]);
          const start = mod(off + bounds[s], 360);
          const segs: [number, number][] =
            start + len > 360 ? [[start, 360], [0, start + len - 360]] : [[start, start + len]];

          for (const [a, z] of segs) {
            const x0 = xOf(a);
            const x1 = xOf(z);
            const barW = Math.max(0, x1 - x0 - 2.5);
            const barH = Math.max(5, rowH - 6);
            ctx.fillStyle = phases[s].color;
            ctx.globalAlpha = isFocus ? 0.94 : 0.28;
            ctx.beginPath();
            ctx.roundRect(x0 + 1, y + 3, barW, barH, 3.5);
            ctx.fill();
            if (isFocus && barW > 4) {
              ctx.strokeStyle = INK_HEX;
              ctx.lineWidth = 1.1;
              ctx.stroke();
            }
            ctx.globalAlpha = 1;
            if (x1 - x0 > ctx.measureText(phases[s].short).width + 12) {
              ctx.fillStyle = isFocus ? "#ffffff" : "rgba(29,26,74,0.72)";
              ctx.fillText(phases[s].short, x0 + 6, y + rowH / 2 + 0.5);
            }
          }
        }

        for (const m of markers) {
          const sx = xOf(mod(off + m.at, 360));
          ctx.strokeStyle = isFocus ? "#ffffff" : INK_HEX;
          ctx.fillStyle = isFocus ? "#ffffff" : INK_HEX;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          if (m.kind === "spark") {
            ctx.moveTo(sx, y + 1);
            ctx.lineTo(sx + 3.2, y + 4.5);
            ctx.lineTo(sx, y + 8);
            ctx.lineTo(sx - 3.2, y + 4.5);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.moveTo(sx, y + 2);
            ctx.lineTo(sx, y + 7);
            ctx.moveTo(sx, y + rowH - 7);
            ctx.lineTo(sx, y + rowH - 2);
            ctx.stroke();
          }
        }
      }

      ctx.strokeStyle = "rgba(29,26,74,0.35)";
      ctx.lineWidth = 1;
      ctx.fillStyle = "rgba(29,26,74,0.58)";
      ctx.textAlign = "center";
      for (let d = 0; d <= 360; d += 45) {
        const x = xOf(d);
        ctx.beginPath();
        ctx.moveTo(x, H - axisH);
        ctx.lineTo(x, H - axisH + 4);
        ctx.stroke();
        if (W > 460 || d % 90 === 0) {
          ctx.fillText(`${d}°`, Math.min(Math.max(x, GUT + 10), W - 16), H - 7);
        }
      }

      const playX = xOf(mod(theta, 360));
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(playX, 0);
      ctx.lineTo(playX, H - axisH);
      ctx.stroke();
      ctx.fillStyle = INK_HEX;
      ctx.beginPath();
      ctx.moveTo(playX - 5, 0);
      ctx.lineTo(playX + 5, 0);
      ctx.lineTo(playX, 6);
      ctx.fill();
  }, [bounds, focus, markers, offsets, phases, rowLabels, rows, theta]);

  useEffect(() => {
    drawRef.current = draw;
    draw();
  }, [draw]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ro = new ResizeObserver(() => drawRef.current());
    ro.observe(cv);
    return () => ro.disconnect();
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{ height: `${22 + rows * 21}px` }}
      aria-label="Interactive multi-sandbox cycle chart. Drag horizontally to scrub or click a sandbox label to focus."
      onPointerDown={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX - r.left < GUT) {
          const idx = Math.floor((e.clientY - r.top - 4) / ((r.height - 22) / rows));
          if (idx >= 0 && idx < rows) onSelectFocus(idx);
          return;
        }
        e.currentTarget.setPointerCapture(e.pointerId);
        draggingRef.current = true;
        scrubPointer(e.clientX, r);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        scrubPointer(e.clientX, e.currentTarget.getBoundingClientRect());
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
      className="block w-full cursor-ew-resize touch-none select-none"
    />
  );
}
