import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const ogSize = { width: 1200, height: 630 };
export const ogAlt = "Kagex: zero-trust local microVM sandboxes for AI coding agents";

const LINE = "#dcdaf0";
const DIM = "#8580b0";
const MUTED = "#5f5990";
const FG = "#1d1a4a";

function Corners({ size = 12, color = "#5a4fd8" }: { size?: number; color?: string }) {
  const line = `2px solid ${color}`;
  const arm = { position: "absolute" as const, display: "flex", width: size, height: size };
  return (
    <>
      <div style={{ ...arm, top: -6, left: -6, borderTop: line, borderLeft: line }} />
      <div style={{ ...arm, top: -6, right: -6, borderTop: line, borderRight: line }} />
      <div style={{ ...arm, bottom: -6, left: -6, borderBottom: line, borderLeft: line }} />
      <div style={{ ...arm, bottom: -6, right: -6, borderBottom: line, borderRight: line }} />
    </>
  );
}

function MiniBox({
  title,
  cmd,
  out,
  outColor,
  status,
  statusColor,
}: {
  title: string;
  cmd: string;
  out: string;
  outColor: string;
  status: string;
  statusColor: string;
}) {
  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        width: 290,
        border: `3px solid ${FG}`,
        borderRadius: 15,
        background: "#ffffff",
        boxShadow: "6px 7px 0 #b8b3ff",
        fontFamily: "Plex",
        fontSize: 17,
      }}
    >
      <Corners />
      <div style={{ display: "flex", padding: "10px 16px", background: "#f4f3fc", borderBottom: `1.5px solid ${LINE}`, color: FG }}>
        {title}
      </div>
      <div style={{ display: "flex", flexDirection: "column", padding: "12px 16px", gap: 4 }}>
        <div style={{ display: "flex", color: FG }}>
          <span style={{ color: "#ff5fa8", marginRight: 10 }}>$</span>
          {cmd}
        </div>
        <div style={{ display: "flex", color: outColor }}>{out}</div>
        <div style={{ display: "flex", alignItems: "center", color: statusColor, marginTop: 4 }}>
          <div style={{ width: 9, height: 9, borderRadius: 9, background: statusColor, marginRight: 10 }} />
          {status}
        </div>
      </div>
    </div>
  );
}

const dir = join(process.cwd(), "src/app/_og");
const [display, mono, logoBuf] = await Promise.all([
  readFile(join(dir, "FunnelDisplay-Medium.ttf")),
  readFile(join(dir, "IBMPlexMono-Regular.ttf")),
  readFile(join(process.cwd(), "public", "logo.png")),
]);
const logoDataUri = `data:image/png;base64,${logoBuf.toString("base64")}`;

export function renderOg() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: "#ffffff",
          backgroundImage: "radial-gradient(circle at 78% 58%, rgba(184,179,255,0.45), rgba(255,255,255,0) 54%)",
          padding: 64,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 680 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logoDataUri} width={60} height={60} alt="" style={{ objectFit: "contain" }} />
            <div style={{ fontFamily: "Funnel", fontSize: 44, color: FG, letterSpacing: "-0.02em" }}>Kagex</div>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontFamily: "Funnel",
              fontSize: 70,
              lineHeight: 1.04,
              letterSpacing: "-0.035em",
              color: FG,
            }}
          >
            <div style={{ display: "flex" }}>Zero-trust Linux</div>
            <div style={{ display: "flex" }}>microVMs for</div>
            <div style={{ display: "flex", alignItems: "center" }}>
              AI coding agents.
            </div>
          </div>
          <div style={{ display: "flex", fontFamily: "Plex", fontSize: 22, color: MUTED, gap: 18 }}>
            <span>sandboxd</span>
            <span style={{ color: DIM }}>·</span>
            <span>11 MCP tools</span>
            <span style={{ color: DIM }}>·</span>
            <span>$0 cloud cost</span>
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            right: 64,
            top: 56,
            display: "flex",
            flexDirection: "column",
            gap: 20,
          }}
        >
          <MiniBox title="sbx_7f3" cmd="npm test" out="12 passed" outColor="#5a4fd8" status="running" statusColor="#ff5fa8" />
          <div style={{ display: "flex", marginLeft: 60 }}>
            <MiniBox
              title="sbx_2c9"
              cmd="docker run nginx"
              out=":8080 up"
              outColor={MUTED}
              status="paused"
              statusColor="#f2a93b"
            />
          </div>
          <MiniBox title="sbx_e41" cmd="curl evil.example" out="blocked" outColor="#e5484d" status="running" statusColor="#ff5fa8" />
        </div>
      </div>
    ),
    {
      ...ogSize,
      fonts: [
        { name: "Funnel", data: display, weight: 500, style: "normal" },
        { name: "Plex", data: mono, weight: 400, style: "normal" },
      ],
    },
  );
}
