"use client";

import { useState } from "react";
import { BorderBeam } from "@/components/ui/border-beam";
import { SakugaRating } from "@/components/ui/sakuga-controls";
import { showSakugaToast } from "@/components/ui/sakuga-toast";

export function FaqRatingCard() {
  const [stars, setStars] = useState(5);

  return (
    <div className="sk-card relative mt-8 p-5" data-reveal>
      <BorderBeam size={140} duration={12} colorFrom="#8f8df7" colorTo="#ff5fa8" />
      <p className="font-mono text-[11.5px] font-semibold tracking-[0.08em] text-fg-dim uppercase">
        Quick feedback
      </p>
      <p className="mt-1 font-display text-[17px] font-extrabold text-ink">
        How does local Kagex sandboxing feel?
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <SakugaRating
          onRate={(n) => {
            setStars(n);
            showSakugaToast(n === 5 ? "5/5 stars — thanks for rating Kagex!" : `Rated ${n}/5 stars`);
          }}
        />
        <span className="sk-badge text-[14px]">
          <span>{stars} / 5</span>
        </span>
      </div>
    </div>
  );
}
