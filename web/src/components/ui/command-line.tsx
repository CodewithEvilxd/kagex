import { cn } from "@/lib/utils";

export type Line = { kind: "cmd" | "out" | "ok" | "err"; text: string };

function Row({ line }: { line: Line }) {
  switch (line.kind) {
    case "cmd":
      return (
        <>
          <span className="mr-3 font-bold text-acc select-none">$</span>
          <span className="font-medium text-ink">{line.text}</span>
        </>
      );
    case "ok":
      return (
        <>
          <span className="font-bold text-pri-deep">✓ </span>
          <span className="font-medium text-ink">{line.text}</span>
        </>
      );
    case "err":
      return (
        <>
          <span className="font-bold text-red">✗ </span>
          <span className="font-medium text-ink">{line.text}</span>
        </>
      );
    default:
      return <span className="text-fg-muted">{line.text}</span>;
  }
}

export function CommandLine({ lines, className }: { lines: Line[]; className?: string }) {
  return (
    <div data-stream className={cn("font-mono text-[13.5px] leading-[1.75]", className)}>
      {lines.map((line, i) => (
        <div key={i} className="kx-line whitespace-pre" style={{ "--i": i } as React.CSSProperties}>
          <Row line={line} />
        </div>
      ))}
    </div>
  );
}
