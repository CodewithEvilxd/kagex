import type { Metadata } from "next";
import { Suspense } from "react";
import { CutawaySheet } from "@/components/inkworks/cutaway-sheet";

export const metadata: Metadata = {
  title: "Kagex · 3D MicroVM Cutaway Engineering Sheet",
  description:
    "Interactive Inkworks 3D cutaway of Kagex: step through MCP ingress, warm CoW microVM forks, allowlist firewall proxy, and diff verification.",
};

export default function CutawayPage() {
  return (
    <Suspense
      fallback={
        <div className="kx-notes-paper grid min-h-screen place-items-center bg-bg font-hand text-[22px] font-bold text-ink">
          Loading Kagex 3D Drafting Sheet...
        </div>
      }
    >
      <CutawaySheet />
    </Suspense>
  );
}
