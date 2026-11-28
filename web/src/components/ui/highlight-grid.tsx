"use client";

import * as React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CopyButton, useCopy } from "@/components/ui/copy-button";
import { dispatchFocus3DCallout } from "@/lib/kagex-sim";
import { cn } from "@/lib/utils";

export interface HighlightItem {
  label: string;
  color?: string;
  metric?: string;
  detail?: string;
  cmd?: string;
  calloutN?: number;
}

export interface HighlightGridProps {
  rows: HighlightItem[][];
  colors?: string[];
  transitionDuration?: number;
  highlightFirst?: boolean;
  className?: string;
}

const DEFAULT_COLORS = ["#5a4fd8", "#8f8df7", "#ff5fa8", "#6d5ce6"];

/**
 * HighlightGrid — Adapted from Ashutoshx7/VengeanceUI highlight-grid
 * with gliding cursor-aware colored backdrop themed in Kagex palette.
 */
export function HighlightGrid({
  rows,
  colors = DEFAULT_COLORS,
  transitionDuration = 240,
  highlightFirst = true,
  className,
}: HighlightGridProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<Map<number, HTMLElement>>(new Map());
  const activeRef = useRef<{ gi: number; color: string } | null>(null);
  const [active, setActive] = useState<number | null>(highlightFirst ? 0 : null);

  const gridRows = useMemo(() => {
    let gi = 0;
    return rows.map((row) =>
      row.map((item) => {
        const idx = gi++;
        return {
          ...item,
          color: item.color ?? colors[idx % colors.length],
          gi: idx,
        };
      }),
    );
  }, [rows, colors]);

  const flatItems = useMemo(() => gridRows.flat(), [gridRows]);
  const selectedItem = flatItems.find((it) => it.gi === active) ?? flatItems[0];
  const { copied, copy } = useCopy(selectedItem?.cmd ?? "", `Copied ${selectedItem?.label ?? "command"}!`);

  const moveTo = useCallback((gi: number, color: string) => {
    const grid = gridRef.current;
    const highlight = highlightRef.current;
    const el = cellRefs.current.get(gi);
    if (!grid || !highlight || !el) return;

    const rect = el.getBoundingClientRect();
    const crect = grid.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    highlight.style.opacity = "1";
    highlight.style.transform = `translate(${rect.left - crect.left}px, ${rect.top - crect.top}px)`;
    highlight.style.width = `${rect.width}px`;
    highlight.style.height = `${rect.height}px`;
    highlight.style.backgroundColor = color;
    activeRef.current = { gi, color };
  }, []);

  useEffect(() => {
    let rafId: number;
    const updatePosition = () => {
      if (activeRef.current) {
        moveTo(activeRef.current.gi, activeRef.current.color);
      } else if (highlightFirst && gridRows[0]?.[0]) {
        const first = gridRows[0][0];
        const h = highlightRef.current;
        if (h) {
          h.style.transitionDuration = "0s";
          moveTo(first.gi, first.color);
          rafId = requestAnimationFrame(() => {
            if (h) h.style.transitionDuration = `${transitionDuration}ms`;
          });
        }
      }
    };

    rafId = requestAnimationFrame(updatePosition);
    let resizeRaf: number;
    const onResize = () => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        if (activeRef.current) moveTo(activeRef.current.gi, activeRef.current.color);
      });
    };

    const grid = gridRef.current;
    const ro = grid ? new ResizeObserver(onResize) : null;
    if (grid && ro) ro.observe(grid);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(resizeRaf);
      ro?.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [gridRows, highlightFirst, moveTo, transitionDuration]);

  return (
    <div className={cn("sk-cel-card overflow-hidden p-4 sm:p-5", className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="font-hand text-[16px] font-bold text-ink/85">
          Kagex runtime matrix · hover to inspect
        </span>
        <span className="kx-para bg-chip px-3 py-0.5 font-hand text-[14px] font-bold text-pri-deep">
          <span className="kx-unskew">macOS · Windows · Linux</span>
        </span>
      </div>
      <div
        ref={gridRef}
        className="kx-notes-paper relative flex w-full flex-col overflow-hidden rounded-[12px] border-[2px] border-ink"
      >
        <div
          ref={highlightRef}
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 z-0 opacity-0"
          style={{
            backgroundImage:
              "radial-gradient(120% 120% at 50% 0%, rgba(255,255,255,0.28), rgba(255,255,255,0) 55%), linear-gradient(180deg, rgba(255,255,255,0) 50%, rgba(29,26,74,0.18))",
            transitionProperty: "transform, width, height, background-color, opacity",
            transitionDuration: `${transitionDuration}ms`,
            transitionTimingFunction: "ease",
          }}
        />

        {gridRows.map((row, r) => (
          <div
            key={r}
            className={cn(
              "grid flex-1",
              row.length === 3 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2 sm:grid-cols-4",
              r < gridRows.length - 1 && "border-b-[1.5px] border-line",
            )}
          >
            {row.map((cell, c) => {
              const isActive = active === cell.gi;
              return (
                <div
                  key={cell.gi}
                  ref={(el) => {
                    if (el) cellRefs.current.set(cell.gi, el);
                    else cellRefs.current.delete(cell.gi);
                  }}
                  onMouseEnter={() => {
                    setActive(cell.gi);
                    moveTo(cell.gi, cell.color);
                  }}
                  onClick={() => {
                    setActive(cell.gi);
                    moveTo(cell.gi, cell.color);
                  }}
                  onFocus={() => {
                    setActive(cell.gi);
                    moveTo(cell.gi, cell.color);
                  }}
                  tabIndex={0}
                  className={cn(
                    "flex min-h-[54px] cursor-pointer items-center justify-center px-3 py-2.5 text-center outline-none focus-visible:outline-[2px] focus-visible:outline-offset-[-2px] focus-visible:outline-acc",
                    row.length === 4
                      ? "border-r-[1.5px] border-b-[1.5px] border-line [&:nth-child(2n)]:border-r-0 [&:nth-child(n+3)]:border-b-0 sm:[&:nth-child(2n)]:border-r-[1.5px] sm:[&:last-child]:border-r-0 sm:border-b-0"
                      : c < row.length - 1 && "border-b-[1.5px] border-line sm:border-r-[1.5px] sm:border-b-0",
                  )}
                >
                  <span
                    className={cn(
                      "relative z-[2] font-hand text-[16px] font-bold tracking-[0.01em] transition-colors duration-200 select-none sm:text-[17px]",
                      isActive ? "text-white" : "text-ink",
                    )}
                  >
                    {cell.label}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {selectedItem?.detail && (
        <div className="mt-3 flex flex-col justify-between gap-3 rounded-[11px] border-[2px] border-ink bg-chip/55 px-3.5 py-2.5 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-hand text-[16.5px] font-bold text-ink">{selectedItem.label}</span>
              {selectedItem.metric && (
                <span className="kx-para bg-bg px-2 py-0.5 font-mono text-[10.5px] font-bold text-pri-deep shadow-[1.5px_1.5px_0_var(--sk-soft)]">
                  <span className="kx-unskew">{selectedItem.metric}</span>
                </span>
              )}
            </div>
            <p className="mt-0.5 font-hand text-[14.5px] leading-[1.35] text-ink/80">{selectedItem.detail}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {selectedItem.cmd && (
              <div className="flex max-w-full items-center gap-1.5 rounded-[7px] border-[1.4px] border-ink bg-bg px-2 py-1 font-mono text-[11px] text-ink">
                <span className="max-w-[200px] truncate">$ {selectedItem.cmd}</span>
                <CopyButton copied={copied} onCopy={copy} label={`Copy ${selectedItem.label} command`} />
              </div>
            )}
            {selectedItem.calloutN && (
              <button
                type="button"
                onClick={() => dispatchFocus3DCallout(selectedItem.calloutN!)}
                className="kx-para kx-para-hover cursor-pointer bg-pri px-2.5 py-1 font-mono text-[10.5px] font-bold text-white shadow-[2px_2px_0_var(--sk-soft)]"
              >
                <span className="kx-unskew">Trace in 3D ↑</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
