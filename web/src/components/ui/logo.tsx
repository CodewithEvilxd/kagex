import Image from "next/image";
import { cn } from "@/lib/utils";

export function LogoGlyph({ className }: { className?: string }) {
  return (
    <Image
      src="/logo.png"
      alt=""
      width={40}
      height={40}
      unoptimized
      priority
      className={cn(
        "size-8 shrink-0 object-contain drop-shadow-[1.5px_2px_0_var(--sk-soft)] select-none",
        className,
      )}
    />
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-ink", className)}>
      <LogoGlyph />
      <span className="font-display text-[22px] leading-none font-black tracking-[-0.03em]">Kagex</span>
    </span>
  );
}
