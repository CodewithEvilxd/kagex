import { EmberRule } from "@/components/ui/ember-rule";
import { cn } from "@/lib/utils";

export function Accent({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-pri-deep underline decoration-acc decoration-[3px] underline-offset-[5px]">
      {children}
    </span>
  );
}

export function SectionHeader({
  id,
  eyebrow,
  title,
  lead,
  handwritten = false,
  className,
}: {
  id: string;
  eyebrow?: string;
  title: React.ReactNode;
  lead?: React.ReactNode;
  handwritten?: boolean;
  className?: string;
}) {
  return (
    <header className={cn("max-w-[660px]", className)} data-reveal>
      {eyebrow && (
        <div className="mb-3.5">
          <span
            className={cn(
              "kx-para kx-para-hover bg-chip px-3.5 py-1 font-extrabold text-pri-deep shadow-[3px_3px_0_var(--sk-acc)]",
              handwritten ? "font-hand text-[15px] tracking-[0.02em]" : "font-mono text-[11px] tracking-[0.12em] uppercase",
            )}
          >
            <span className="kx-unskew gap-2">
              <svg viewBox="0 0 16 16" aria-hidden="true" className="kx-twinkle size-3 fill-acc stroke-ink stroke-[1.3]">
                <path d="M8 1.5 9.8 6.2 14.5 8 9.8 9.8 8 14.5 6.2 9.8 1.5 8 6.2 6.2Z" strokeLinejoin="round" />
              </svg>
              <span>{eyebrow}</span>
            </span>
          </span>
        </div>
      )}
      <h2
        id={id}
        className={cn(
          "leading-[1.12] text-ink",
          handwritten
            ? "font-hand text-[36px] font-bold tracking-[-0.005em] lg:text-[46px]"
            : "font-display text-[32px] font-black tracking-[-0.025em] lg:text-[42px]",
        )}
      >
        {title}
      </h2>
      {lead && (
        <p
          className={cn(
            "mt-3.5 leading-[1.55] font-normal text-fg-muted",
            handwritten ? "font-hand text-[19px] text-ink/80 lg:text-[20.5px]" : "font-sans text-[16px] lg:text-[17.5px]",
          )}
        >
          {lead}
        </p>
      )}
    </header>
  );
}

export function Section({
  id,
  labelledBy,
  className,
  children,
}: {
  id: string;
  labelledBy: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn("kx-section relative overflow-x-clip border-t-[1.5px] border-line bg-bg py-[72px] lg:py-[112px]", className)}
    >
      <EmberRule />
      <div className="relative mx-auto max-w-[1080px] px-4 sm:px-6">{children}</div>
    </section>
  );
}
