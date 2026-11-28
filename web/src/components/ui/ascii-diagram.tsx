import { BASELINE, BOX, CH, CW, type Prim } from "@/components/ui/box-glyphs";
import { cn } from "@/lib/utils";

const R = (x: number, y: number, w: number, h: number): Prim => [0, x, y, w, h];

// Arrowheads are polygons in cell units.
const TRIANGLES: Record<number, { stub: Prim; points: string }> = {
  0x25bc: { stub: R(3.3, 0, 1.4, 6), points: "1,5 7,5 4,12.5" }, // ▼
  0x25b6: { stub: R(0, 7.3, 2.5, 1.4), points: "1.5,4 7.2,8 1.5,12" }, // ▶
};

const LINE = "#5a4fd8";
const ACTIVE_LINE = "#ff5fa8";
const DIM_LINE = "#b8b3ff";
const NAME = "#1d1a4a";
const LABEL = "#2f2a68";
const DIM_TEXT = "#8a84b8";
const NAMES =
  /(kagex-mcp|kagex firewall|kagex \/ sandboxd|sandboxd|sbx_[0-9a-f]{3}|Firecracker KVM|verified hosts only|virtio vsock)/g;

const STAGE_BANDS: Record<"ask" | "run" | "contain", [number, number]> = {
  ask: [0, 8],
  run: [9, 15],
  contain: [16, 23],
};

function colors(line: string, active: boolean, dimmed: boolean) {
  const baseLabel = dimmed ? DIM_TEXT : LABEL;
  const baseName = dimmed ? DIM_TEXT : NAME;
  const out: string[] = [...line].map(() => baseLabel);
  for (const m of line.matchAll(NAMES)) {
    for (let i = 0; i < m[0].length; i++) out[m.index + i] = active ? "#1d1a4a" : baseName;
  }
  return out;
}

export function AsciiDiagram({
  lines,
  scale = 1.07,
  activeStage = null,
  className,
}: {
  lines: string[];
  scale?: number;
  activeStage?: "ask" | "run" | "contain" | null;
  className?: string;
}) {
  const cols = Math.max(...lines.map((l) => [...l].length));
  const w = cols * CW;
  const h = lines.length * CH;
  const band = activeStage ? STAGE_BANDS[activeStage] : null;
  const paths = new Map<string, string>();
  const tris: React.ReactNode[] = [];
  const texts: React.ReactNode[] = [];
  const addRect = (fill: string, x: number, y: number, p: Prim) => {
    if (p[0] !== 0) return;
    paths.set(fill, (paths.get(fill) ?? "") + `M${x + p[1]} ${y + p[2]}h${p[3]}v${p[4]}h${-p[3]}z`);
  };

  lines.forEach((line, r) => {
    const chars = [...line];
    const inBand = band ? r >= band[0] && r <= band[1] : true;
    const dimmed = band !== null && !inBand;
    const lineColor = band ? (inBand ? ACTIVE_LINE : DIM_LINE) : LINE;
    const tone = colors(line, band !== null && inBand, dimmed);
    const y = r * CH;

    // Group contiguous readable phrases separated by 2+ spaces or box glyphs
    // so handwritten iPad notes flow naturally with crisp kerning instead of splitting every word.
    let startX: number | null = null;
    let spans: { text: string; fill: string; bold: boolean }[] = [];
    let curText = "";
    let curFill = "";
    let curBold = false;

    const pushSpan = () => {
      if (!curText) return;
      spans.push({ text: curText, fill: curFill, bold: curBold });
      curText = "";
    };

    const flushPhrase = () => {
      pushSpan();
      const joined = spans.map((s) => s.text).join("").trim();
      if (joined && startX !== null) {
        // Trim leading spaces from start offset
        const firstText = spans[0].text;
        const leadSpaces = firstText.length - firstText.trimStart().length;
        spans[0] = { ...spans[0], text: firstText.trimStart() };
        const lastIdx = spans.length - 1;
        spans[lastIdx] = { ...spans[lastIdx], text: spans[lastIdx].text.trimEnd() };
        const nonEmptySpans = spans.filter((s) => s.text.length > 0);
        const alignedX = startX + leadSpaces * CW;

        texts.push(
          <text key={`${r}-${startX}`} x={alignedX} y={y + BASELINE + 0.8}>
            {nonEmptySpans.map((sp, idx) => (
              <tspan key={idx} fill={sp.fill} fontWeight={sp.bold ? 700 : 400}>
                {sp.text}
              </tspan>
            ))}
          </text>,
        );
      }
      startX = null;
      spans = [];
      curText = "";
    };

    chars.forEach((ch, c) => {
      const code = ch.charCodeAt(0);
      const x = c * CW;
      const tri = TRIANGLES[code];
      const box = BOX[code];
      if (tri || box) {
        flushPhrase();
        if (tri) {
          addRect(lineColor, x, y, tri.stub);
          tris.push(
            <polygon
              key={`${r}-${c}`}
              transform={`translate(${x} ${y})`}
              points={tri.points}
              fill={band && inBand ? ACTIVE_LINE : "#ff5fa8"}
              opacity={dimmed ? 0.35 : 1}
            />,
          );
        } else {
          box!.forEach((p) => addRect(lineColor, x, y, p));
        }
        return;
      }

      if (ch === " " && (c + 1 >= chars.length || chars[c + 1] === " " || chars[c - 1] === " ")) {
        flushPhrase();
        return;
      }

      if (startX === null) {
        if (ch === " ") return;
        startX = x;
      }

      const nextFill = tone[c];
      const nextBold = nextFill === NAME;
      if (curText && (nextFill !== curFill || nextBold !== curBold)) {
        pushSpan();
      }
      if (!curText) {
        curFill = nextFill;
        curBold = nextBold;
      }
      curText += ch;
    });
    flushPhrase();
  });

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={w * scale}
      height={h * scale}
      aria-hidden="true"
      focusable="false"
      className={cn("block h-auto w-full max-w-[540px]", className)}
      style={{ fontFamily: "var(--font-hand), 'Kalam', 'Patrick Hand', cursive, sans-serif", fontSize: 12.6, letterSpacing: "0.015em" }}
    >
      {band && (
        <rect
          x={-4}
          y={band[0] * CH - 2}
          width={w + 8}
          height={(band[1] - band[0] + 1) * CH + 4}
          rx={10}
          fill="#f4f3fc"
          stroke="#dcdaf0"
          strokeWidth={1.5}
        />
      )}
      {[...paths].map(([fill, d]) => (
        <path key={fill} d={d} fill={fill} />
      ))}
      {tris}
      {texts}
    </svg>
  );
}
