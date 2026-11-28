import { BorderBeam } from "@/components/ui/border-beam";
import { cn } from "@/lib/utils";

type Status = "running" | "paused" | "stopped" | "blocked";

const dot: Record<Status, string> = {
  running: "bg-acc",
  paused: "bg-amber",
  stopped: "bg-track",
  blocked: "bg-red",
};

type BoxFrameProps = {
  caption: string;
  command?: string;
  footerSlot?: React.ReactNode;
  status?: { label: string; tone: Status };
  headerExtra?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
};

const corner =
  "pointer-events-none absolute font-mono text-[14px] font-semibold leading-none text-pri-deep select-none";

export function BoxCorners() {
  return (
    <>
      <span aria-hidden="true" className={cn(corner, "-top-[13px] -left-[10px]")}>┌</span>
      <span aria-hidden="true" className={cn(corner, "-top-[13px] -right-[10px]")}>┐</span>
      <span aria-hidden="true" className={cn(corner, "-bottom-[13px] -left-[10px]")}>└</span>
      <span aria-hidden="true" className={cn(corner, "-right-[10px] -bottom-[13px]")}>┘</span>
    </>
  );
}

export function BoxFrame({
  caption,
  command,
  footerSlot,
  status = { label: "live", tone: "running" },
  headerExtra,
  className,
  bodyClassName,
  children,
}: BoxFrameProps) {
  return (
    <figure className={cn("sk-cel-card relative min-w-0", className)}>
      <BorderBeam duration={11} size={200} />
      <BoxCorners />
      <figcaption className="flex flex-wrap items-center justify-between gap-2 rounded-t-[14px] border-b-[1.5px] border-line bg-chip px-4 py-2.5 font-hand text-[15.5px] leading-[1.35] font-bold text-ink/80">
        <span className="min-w-0 truncate">{caption}</span>
        <div className="flex shrink-0 items-center gap-2">
          {headerExtra}
          <span className="kx-para shrink-0 bg-bg px-2.5 py-0.5 font-hand text-[13.5px] font-bold text-ink">
            <span className="kx-unskew gap-1.5">
              <span aria-hidden="true" className={cn("size-2 rotate-45 border border-ink", dot[status.tone])} />
              <span>{status.label}</span>
            </span>
          </span>
        </div>
      </figcaption>
      <div className={cn("kx-notes-paper relative overflow-hidden", bodyClassName)}>{children}</div>
      {footerSlot ? (
        <div className="rounded-b-[14px] border-t-[1.5px] border-line bg-chip px-3.5 py-2 sm:px-4">{footerSlot}</div>
      ) : (
        command && (
          <div className="kx-scroll overflow-x-auto rounded-b-[14px] border-t-[1.5px] border-line bg-chip px-4 py-2.5 font-hand text-[15.5px] leading-[1.35] whitespace-nowrap">
            <span className="font-bold text-acc">$ </span>
            <span className="font-bold text-ink">{command}</span>
          </div>
        )
      )}
    </figure>
  );
}
