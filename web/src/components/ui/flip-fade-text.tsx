"use client";

import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface FlipFadeTextProps {
  words?: string[];
  interval?: number;
  className?: string;
  textClassName?: string;
  letterDuration?: number;
  staggerDelay?: number;
  exitStaggerDelay?: number;
}

const DEFAULT_WORDS = ["ISOLATED", "DISPOSABLE", "REVERSIBLE", "ZERO-TRUST"];

const Letter = memo(function Letter({
  char,
  letterDuration,
}: {
  char: string;
  letterDuration: number;
}) {
  return (
    <motion.span
      style={{ transformStyle: "preserve-3d" }}
      variants={{
        initial: {
          rotateX: 65,
          y: 4,
          opacity: 0.2,
        },
        animate: {
          rotateX: 0,
          y: 0,
          opacity: 1,
          transition: {
            duration: letterDuration,
            ease: [0.2, 0.65, 0.3, 0.9],
          },
        },
        exit: {
          rotateX: -65,
          y: -4,
          opacity: 0,
          transition: {
            duration: letterDuration * 0.45,
            ease: "easeIn",
          },
        },
      }}
      className="inline-block"
    >
      {char === " " ? "\u00A0" : char}
    </motion.span>
  );
});

const Word = memo(function Word({
  text,
  staggerDelay,
  exitStaggerDelay,
  letterDuration,
  textClassName,
}: {
  text: string;
  staggerDelay: number;
  exitStaggerDelay: number;
  letterDuration: number;
  textClassName?: string;
}) {
  const letters = useMemo(() => text.split(""), [text]);

  return (
    <motion.div
      className={cn(
        "flex items-center gap-[0.06em] font-mono text-[11.5px] font-bold tracking-[0.14em] text-pri-deep uppercase",
        textClassName,
      )}
      initial="initial"
      animate="animate"
      exit="exit"
      variants={{
        initial: { opacity: 1 },
        animate: { opacity: 1, transition: { staggerChildren: staggerDelay } },
        exit: { opacity: 1, transition: { staggerChildren: exitStaggerDelay } },
      }}
    >
      {letters.map((char, i) => (
        <Letter key={`${text}-${i}`} char={char} letterDuration={letterDuration} />
      ))}
    </motion.div>
  );
});

/**
 * FlipFadeText — Adapted from Ashutoshx7/VengeanceUI flip-fade-text
 * with 3D letter-by-letter flip transitions tuned for compact Kagex badges.
 */
export function FlipFadeText({
  words = DEFAULT_WORDS,
  interval = 2800,
  className,
  textClassName,
  letterDuration = 0.22,
  staggerDelay = 0.022,
  exitStaggerDelay = 0.012,
}: FlipFadeTextProps) {
  const [index, setIndex] = useState(0);

  const advance = useCallback(() => {
    setIndex((prev) => (prev + 1) % words.length);
  }, [words.length]);

  useEffect(() => {
    const timer = window.setInterval(advance, interval);
    return () => window.clearInterval(timer);
  }, [advance, interval]);

  const currentWord = words[index] ?? words[0];

  return (
    <div className={cn("inline-flex min-w-[92px] items-center justify-center", className)}>
      <div className="relative flex min-h-[18px] items-center justify-center overflow-hidden" style={{ perspective: "800px" }}>
        <AnimatePresence mode="popLayout" initial={false}>
          <Word
            key={currentWord}
            text={currentWord}
            staggerDelay={staggerDelay}
            exitStaggerDelay={exitStaggerDelay}
            letterDuration={letterDuration}
            textClassName={textClassName}
          />
        </AnimatePresence>
      </div>
    </div>
  );
}
