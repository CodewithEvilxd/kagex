"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface SocialFlipItem {
  letter: string;
  icon: React.ReactNode;
  label: string;
  href: string;
}

interface SocialFlipButtonProps {
  items: SocialFlipItem[];
  className?: string;
}

function FlipTile({
  item,
  index,
  isGroupHovered,
  tooltipIndex,
  setTooltipIndex,
}: {
  item: SocialFlipItem;
  index: number;
  isGroupHovered: boolean;
  tooltipIndex: number | null;
  setTooltipIndex: (val: number | null) => void;
}) {
  const isExternal = item.href.startsWith("http") || item.href.startsWith("mailto:");
  const flipped = isGroupHovered || tooltipIndex === index;

  return (
    <a
      href={item.href}
      aria-label={item.label}
      {...(item.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : isExternal ? {} : {})}
      className="relative size-8 cursor-pointer outline-none focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-acc sm:size-9"
      style={{ perspective: "900px" }}
      onMouseEnter={() => setTooltipIndex(index)}
      onMouseLeave={() => setTooltipIndex(null)}
      onFocus={() => setTooltipIndex(index)}
      onBlur={() => setTooltipIndex(null)}
    >
      <AnimatePresence>
        {tooltipIndex === index && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.88, x: "-50%" }}
            animate={{ opacity: 1, y: -38, scale: 1, x: "-50%" }}
            exit={{ opacity: 0, y: 8, scale: 0.88, x: "-50%" }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="pointer-events-none absolute left-1/2 z-50 rounded-[8px] border-[1.8px] border-ink bg-ink px-2.5 py-1 font-mono text-[11px] font-bold whitespace-nowrap text-white shadow-[2px_3px_0_var(--sk-soft)]"
          >
            {item.label}
            <span
              aria-hidden="true"
              className="absolute -bottom-1 left-1/2 size-2 -translate-x-1/2 rotate-45 bg-ink"
            />
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        className="relative h-full w-full"
        initial={false}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{
          duration: 0.65,
          type: "spring",
          stiffness: 150,
          damping: 16,
          delay: isGroupHovered ? index * 0.055 : 0,
        }}
        style={{ transformStyle: "preserve-3d" }}
      >
        <div
          className="absolute inset-0 flex items-center justify-center rounded-[9px] border-[1.8px] border-ink bg-chip font-display text-[14px] font-black text-ink shadow-[2px_2px_0_var(--sk-soft)]"
          style={{ backfaceVisibility: "hidden" }}
        >
          {item.letter}
        </div>
        <div
          className="absolute inset-0 flex items-center justify-center rounded-[9px] border-[1.8px] border-ink bg-pri text-[14px] text-white shadow-[2px_2px_0_var(--sk-acc)]"
          style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
        >
          {item.icon}
        </div>
      </motion.div>
    </a>
  );
}

/**
 * SocialFlipButton — Adapted from Ashutoshx7/VengeanceUI social-flip-button
 * in Kagex's cel-ink lavender/periwinkle palette with animated top/bottom sweep lines.
 */
export function SocialFlipButton({ items, className }: SocialFlipButtonProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [tooltipIndex, setTooltipIndex] = useState<number | null>(null);

  return (
    <div
      className={cn(
        "relative inline-flex items-center gap-1.5 rounded-[14px] border-[2px] border-ink bg-bg/95 px-2.5 py-2 shadow-[4px_4px_0_var(--sk-soft)]",
        className,
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setTooltipIndex(null);
      }}
    >
      <div className="pointer-events-none absolute -inset-px overflow-hidden rounded-[14px]" aria-hidden="true">
        <motion.div
          className="absolute top-0 left-0 h-[1.5px] w-full bg-gradient-to-r from-transparent via-acc/70 to-transparent"
          animate={{ x: ["-100%", "100%"] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "linear" }}
        />
        <motion.div
          className="absolute bottom-0 left-0 h-[1.5px] w-full bg-gradient-to-r from-transparent via-pri-deep/65 to-transparent"
          animate={{ x: ["100%", "-100%"] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "linear" }}
        />
      </div>

      {items.map((item, index) => (
        <FlipTile
          key={`${item.label}-${index}`}
          item={item}
          index={index}
          isGroupHovered={isHovered}
          tooltipIndex={tooltipIndex}
          setTooltipIndex={setTooltipIndex}
        />
      ))}
    </div>
  );
}
