"use client";

import * as React from "react";
import { useCallback, useEffect, useRef } from "react";
import { Tabs as TabsPrimitive } from "radix-ui";
import { at, isReducedMotion, later, lines, puff, Spring, ticks } from "@/lib/sakuga-fx";
import { cn } from "@/lib/utils";

function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex w-full min-w-0 max-w-full flex-col gap-3", className)} {...props} />;
}

// Animated sliding folder-tab indicator matching finktheartist/sakuga-vfx tabs.js
function TabsList({ className, children, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const indRef = useRef<HTMLSpanElement | null>(null);
  const sx = useRef(new Spring(0, 320, 23));
  const sw = useRef(new Spring(40, 320, 26));
  const up = useRef(new Spring(0, 420, 13));
  const pending = useRef(false);
  const dirRef = useRef(1);
  const activeElRef = useRef<HTMLElement | null>(null);
  const rafRef = useRef(0);
  const initialized = useRef(false);

  const drive = useCallback(() => {
    if (rafRef.current) return;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.034, (now - last) / 1000);
      last = now;
      const ind = indRef.current;
      if (!ind) {
        rafRef.current = 0;
        return;
      }

      const x = sx.current.step(dt);
      const baseW = sw.current.step(dt);
      const smear = Math.min(44, Math.abs(sx.current.v) * 0.055);
      const w = baseW + smear;
      const u = up.current.step(dt);

      ind.style.transform = `translate(${(x - (sx.current.v < 0 ? 0 : w - sw.current.x)).toFixed(2)}px, ${u.toFixed(2)}px)`;
      ind.style.width = `${w.toFixed(2)}px`;

      if (pending.current && Math.abs(x - sx.current.to) < 3) {
        pending.current = false;
        up.current.x = -6;
        if (activeElRef.current && !isReducedMotion()) {
          const c = at(activeElRef.current);
          const d = dirRef.current;
          ticks(c.x, c.y - c.h / 2 - 10, { dir: -Math.PI / 2, n: 3, r: 4, len: 14, fan: 0.5, life: 0.45 });
          puff(c.x - d * (c.w / 2 + 10), c.y - 4, { size: 8, n: 4, vx: -d * 18, vy: -10, life: 0.65 });
          later(90, () => puff(c.x - d * (c.w / 2 + 18), c.y + 12, { size: 5.5, n: 3, vx: -d * 14, life: 0.5 }));
          lines(c.x - d * (c.w / 2), c.y, { n: 4, dir: d > 0 ? Math.PI : 0, len: 30, spread: 10 });
        }
      }

      if (sx.current.settled && sw.current.settled && up.current.settled && !pending.current) {
        ind.style.transform = `translate(${sx.current.to.toFixed(2)}px, 0px)`;
        ind.style.width = `${sw.current.to.toFixed(2)}px`;
        rafRef.current = 0;
        return;
      }
      rafRef.current = requestAnimationFrame(frame);
    };

    rafRef.current = requestAnimationFrame(frame);
  }, []);

  const syncToActive = useCallback(
    (quiet: boolean) => {
      const list = listRef.current;
      const ind = indRef.current;
      if (!list || !ind) return;
      const active = list.querySelector<HTMLElement>('[role="tab"][data-state="active"]');
      if (!active) return;

      if (!quiet) {
        active.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
      }
      activeElRef.current = active;
      const targetX = active.offsetLeft;
      const targetW = active.offsetWidth;

      if (quiet || isReducedMotion() || !initialized.current) {
        initialized.current = true;
        sx.current.x = targetX;
        sx.current.to = targetX;
        sx.current.v = 0;
        sw.current.x = targetW;
        sw.current.to = targetW;
        sw.current.v = 0;
        up.current.x = 0;
        up.current.to = 0;
        ind.style.opacity = "1";
        ind.style.transform = `translate(${targetX}px, 0px)`;
        ind.style.width = `${targetW}px`;
        return;
      }

      if (Math.abs(targetX - sx.current.to) < 1 && Math.abs(targetW - sw.current.to) < 1) return;
      dirRef.current = Math.sign(targetX - sx.current.to) || 1;
      sx.current.to = targetX;
      sw.current.to = targetW;
      up.current.x = -5;
      pending.current = true;
      drive();
    },
    [drive],
  );

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    syncToActive(true);

    const mo = new MutationObserver(() => syncToActive(false));
    mo.observe(list, { attributes: true, subtree: true, attributeFilter: ["data-state", "aria-selected"] });

    const ro = new ResizeObserver(() => syncToActive(true));
    ro.observe(list);

    return () => {
      mo.disconnect();
      ro.disconnect();
      cancelAnimationFrame(rafRef.current);
    };
  }, [syncToActive]);

  return (
    <div className="kx-scroll kx-fade-right w-full min-w-0 max-w-full overflow-x-auto pt-3.5 pb-1.5">
      <TabsPrimitive.List
        ref={listRef}
        data-slot="tabs-list"
        className={cn(
          "relative inline-flex w-max pr-5 items-stretch rounded-[12px] border-[3px] border-ink bg-chip shadow-[5px_6px_0_var(--sk-soft)]",
          className,
        )}
        {...props}
      >
        <span
          ref={indRef}
          aria-hidden="true"
          style={{ opacity: 0 }}
          className="pointer-events-none absolute -top-[10px] -bottom-[3px] left-0 -ml-[3px] rounded-t-[13px] border-[3px] border-b-0 border-ink bg-bg will-change-transform"
        />
        {children}
      </TabsPrimitive.List>
    </div>
  );
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "relative z-10 inline-flex h-9 shrink-0 cursor-pointer items-center border-l-[2px] border-ink/30 px-2.5 sm:px-3.5 font-sans text-[12.5px] sm:text-[13.5px] leading-none font-semibold whitespace-nowrap text-fg-muted transition-[color,transform] duration-180 ease-[cubic-bezier(0.3,1.6,0.5,1)] outline-none first:border-l-0",
        "hover:text-ink focus-visible:z-20 focus-visible:outline-[2.5px] focus-visible:-outline-offset-2 focus-visible:outline-acc",
        "data-[state=active]:-translate-y-[4px] data-[state=active]:border-l-transparent data-[state=active]:font-extrabold data-[state=active]:text-ink",
        "[[data-state=active]+&]:border-l-transparent",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn(
        "w-full min-w-0 max-w-full outline-none focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-acc",
        className,
      )}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
