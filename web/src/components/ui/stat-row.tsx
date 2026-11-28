import { StatsCounter } from "@/components/ui/stats-counter";
import { cn } from "@/lib/utils";

export type Stat = {
  label: string;
  value: string;
  counter?: { value: number; prefix?: string; suffix?: string; decimals?: number };
  note?: string;
  className?: string;
};

export function StatRow({ stats, className }: { stats: Stat[]; className?: string }) {
  return (
    <dl
      data-reveal
      className={cn("grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5", className)}
    >
      {stats.map((s) => (
        <div
          key={s.label}
          className={cn(
            "sk-card relative flex flex-col justify-between overflow-hidden px-5 py-6 transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-ink hover:shadow-[5px_6px_0_var(--sk-soft)] sm:py-7",
            s.className,
          )}
        >
          <span aria-hidden="true" className="kx-pixel-dash absolute inset-x-0 top-0 h-[3px]" />
          <dt className="font-mono text-[11.5px] leading-[1.35] font-semibold tracking-[0.09em] text-fg-dim uppercase">
            {s.label}
          </dt>
          <dd className="mt-4">
            <span className="sk-badge text-[24px] leading-none whitespace-nowrap lg:text-[26px]">
              <span>
                {s.counter ? (
                  <StatsCounter
                    value={s.counter.value}
                    prefix={s.counter.prefix}
                    suffix={s.counter.suffix}
                    decimals={s.counter.decimals}
                  />
                ) : (
                  s.value
                )}
              </span>
            </span>
          </dd>
          {s.note && <dd className="mt-3 font-mono text-[12px] leading-[1.4] text-fg-dim">{s.note}</dd>}
        </div>
      ))}
    </dl>
  );
}
