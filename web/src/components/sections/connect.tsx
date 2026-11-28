import { CodeTabs } from "@/components/ui/code-tabs";
import { InstallBox } from "@/components/ui/install-box";
import { Accent, Section, SectionHeader } from "@/components/ui/section-header";
import { SNIPPETS } from "./connect-snippets";

const code = "sk-code-chip";

function Step({
  n,
  title,
  children,
  panel,
}: {
  n: number;
  title: string;
  children: React.ReactNode;
  panel: React.ReactNode;
}) {
  return (
    <li
      className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.7fr)] lg:gap-12"
      data-reveal
    >
      <div className="min-w-0 lg:pt-1">
        <div className="flex items-center gap-3.5">
          <span
            aria-hidden="true"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-[8px] border-[2.8px] border-ink bg-pri font-display text-[16px] leading-none font-black text-white -skew-x-10 shadow-[4px_4px_0_var(--sk-soft)]"
          >
            <span className="inline-block skew-x-10">{n}</span>
          </span>
          <h3 className="font-display text-[22px] leading-[1.15] font-extrabold tracking-[-0.02em] text-ink lg:text-[24px]">
            <span className="sr-only">Step {n}: </span>
            {title}
          </h3>
        </div>
        <p className="mt-4 font-sans text-[15.5px] leading-[1.65] font-normal text-fg-muted">{children}</p>
      </div>
      <div className="min-w-0">{panel}</div>
    </li>
  );
}

export function Connect() {
  return (
    <Section id="get-started" labelledBy="connect-title">
      <SectionHeader
        id="connect-title"
        eyebrow="Two-Step Quickstart"
        title={
          <>
            Up and running in <Accent>two steps</Accent>
          </>
        }
        lead="Clone once on macOS, Windows, or Linux. Kagex installs its background engine and plugs straight into your AI coding stack."
      />
      <ol className="mt-12 grid min-w-0 grid-cols-1 gap-14 lg:mt-16 lg:gap-20">
        <Step n={1} title="Install the Kagex runtime" panel={<InstallBox id="install" />}>
          Builds native binaries and prepares the Ubuntu 24.04 guest runtime. On Windows,{" "}
          <span className={code}>setup-windows.ps1</span> sets up WSL2 + Firecracker KVM and launches the detached
          background daemon automatically. On macOS &amp; Linux, <span className={code}>sandboxd install</span> registers
          your login service.
        </Step>
        <Step n={2} title="Attach your coding agent" panel={<CodeTabs snippets={SNIPPETS} />}>
          Pass <span className={code}>--project</span> to generate MCP configuration, tool schemas, and safety rules
          right inside your repository. Prefer SDK automation? Drive microVMs over Python, Go, or HTTP.
        </Step>
      </ol>
    </Section>
  );
}
