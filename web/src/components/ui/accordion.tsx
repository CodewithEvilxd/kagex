"use client";

import * as React from "react";
import { Accordion as AccordionPrimitive } from "radix-ui";
import { at, isReducedMotion, kira, ticks } from "@/lib/sakuga-fx";
import { cn } from "@/lib/utils";

function Accordion({ className, ...props }: React.ComponentProps<typeof AccordionPrimitive.Root>) {
  return (
    <AccordionPrimitive.Root
      data-slot="accordion"
      className={cn("flex w-full flex-col gap-3.5", className)}
      {...props}
    />
  );
}

function AccordionItem({ className, ...props }: React.ComponentProps<typeof AccordionPrimitive.Item>) {
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      className={cn(
        "sk-card px-5 transition-[border-color,background-color,box-shadow] duration-200 sm:px-6",
        "!border-l-[7px] !border-l-soft hover:border-ink hover:!border-l-pri",
        "data-[state=open]:border-ink data-[state=open]:!border-l-pri-deep data-[state=open]:bg-chip/35 data-[state=open]:shadow-[6px_7px_0_var(--sk-soft)]",
        className,
      )}
      {...props}
    />
  );
}

function AccordionTrigger({
  className,
  children,
  onClick,
  ...props
}: React.ComponentProps<typeof AccordionPrimitive.Trigger>) {
  return (
    <AccordionPrimitive.Header className="flex">
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        onClick={(e) => {
          onClick?.(e);
          if (!isReducedMotion()) {
            const willOpen = e.currentTarget.getAttribute("data-state") !== "open";
            const badge = e.currentTarget.querySelector("[data-acc-badge]") as HTMLElement | null;
            if (badge) {
              const c = at(badge);
              ticks(c.x, c.y - c.h / 2 - 4, { dir: -Math.PI / 2, n: 3, r: 4, len: 10 });
              if (willOpen) kira(c.x + 8, c.y - 8, { r: 11, life: 0.55 });
            }
          }
        }}
        className={cn(
          "group/acc flex flex-1 cursor-pointer items-center justify-between gap-4 py-4.5 text-left font-display text-[17.5px] leading-[1.3] font-extrabold tracking-[-0.02em] text-ink transition-colors duration-150 outline-none sm:text-[19px]",
          "focus-visible:outline-[2.5px] focus-visible:outline-offset-[3px] focus-visible:outline-acc",
          className,
        )}
        {...props}
      >
        {children}
        <span
          data-acc-badge
          aria-hidden="true"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] border-[2.4px] border-ink bg-bg font-mono text-[16px] font-bold text-ink -skew-x-12 shadow-[3px_3px_0_var(--sk-soft)] transition-[background-color,color,box-shadow,transform] duration-200 ease-(--kx-ease-out) group-hover/acc:bg-chip group-hover/acc:shadow-[3px_3px_0_var(--sk-acc)] group-active/acc:scale-90 group-data-[state=open]/acc:bg-pri group-data-[state=open]/acc:text-white group-data-[state=open]/acc:shadow-[3px_3px_0_var(--sk-acc)]"
        >
          <span className="inline-block skew-x-12 group-data-[state=open]/acc:hidden">+</span>
          <span className="hidden skew-x-12 group-data-[state=open]/acc:inline">−</span>
        </span>
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  );
}

function AccordionContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof AccordionPrimitive.Content>) {
  return (
    <AccordionPrimitive.Content
      data-slot="accordion-content"
      className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down"
      {...props}
    >
      <div className={cn("max-w-[640px] border-t-[1.5px] border-line pt-3.5 pb-5 text-[15px] leading-[1.6] font-medium text-fg-muted", className)}>
        {children}
      </div>
    </AccordionPrimitive.Content>
  );
}

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent };
