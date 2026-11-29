import Link from "next/link";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Section, SectionHeader } from "@/components/ui/section-header";
import { SEO_GUIDES } from "@/lib/seo-guides";
import { FaqRatingCard } from "./faq-rating-card";

const code = "sk-code-chip";

const FAQ: { q: string; a: React.ReactNode }[] = [
  {
    q: "What systems and coding tools does Kagex support?",
    a: (
      <>
        <strong>macOS 14+</strong> (Apple Silicon via Virtualization.framework — rootless),{" "}
        <strong>Windows 10/11</strong> (WSL2 with <span className={code}>/dev/kvm</span>, set up cleanly by{" "}
        <span className={code}>scripts\setup-windows.ps1</span>), and <strong>Linux</strong> (<span className={code}>x86_64</span> /{" "}
        <span className={code}>arm64</span> with Firecracker KVM). Connects out of the box to Antigravity, Cursor,
        Claude Code, Codex, plus Go, Python, and HTTP automation.
      </>
    ),
  },
  {
    q: "Does Windows have full parity with macOS and Linux?",
    a: (
      <>
        Yes. Behind the scenes Windows runs <span className={code}>WSL2 + Firecracker KVM</span> while keeping the exact
        same workflow: detached background daemon (<span className={code}>127.0.0.1:17070</span> loopback + token), HKCU
        login auto-start without Admin, synced <span className={code}>config.yaml</span>, spaces-safe Windows workspace
        paths, bidirectional <span className={code}>cp</span>, <span className={code}>--auto-pull</span>,
        checkpoints/forks, nested <span className={code}>dockerd</span>, and all 11 MCP tools.
      </>
    ),
  },
  {
    q: "How do API keys stay safe if the agent has root?",
    a: (
      <>
        Agents never see real credentials. Store secrets on the host with <span className={code}>sandboxctl secret set</span>{" "}
        or <span className={code}>set-git</span>; the guest VM receives a harmless synthetic placeholder, and the host
        egress proxy swaps in the real secret only on host-verified domains and Git branch rules.
      </>
    ),
  },
  {
    q: "Can an AI agent corrupt my local repository?",
    a: (
      <>
        No. Edits happen inside the microVM&apos;s isolated workspace copy. Inspect changes anytime with{" "}
        <span className={code}>sandboxctl diff</span>, pull or merge back safely with <span className={code}>pull</span>{" "}
        or <span className={code}>apply</span> (which always creates a backup archive), and revert in one command using{" "}
        <span className={code}>sandboxctl undo</span>.
      </>
    ),
  },
  {
    q: "How many parallel sandboxes can run on one machine?",
    a: (
      <>
        <span className={code}>sandboxd</span> reserves ~50% of host RAM on macOS/Linux (and computes safe WSL2 headroom
        on Windows), giving each VM 1–2 GB by default and supporting instant memory-backed snapshot forks. Override limits
        anytime via <span className={code}>budgets.max_mem_mb</span> in <span className={code}>config.yaml</span>.
      </>
    ),
  },
  {
    q: "What does Kagex cost to run?",
    a: "Zero. Kagex is 100% MIT open-source software and executes strictly on hardware you already own—no cloud VM bills, no cold vendor queues, and no usage limits.",
  },
];

export function Faq() {
  return (
    <Section id="faq" labelledBy="faq-title">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
        <div>
          <SectionHeader
            id="faq-title"
            eyebrow="Questions & Answers"
            title="Questions & Answers"
            lead="Everything you need to know about local isolation, Windows WSL2 parity, ghost secrets, and reversible diffs."
          />
          <FaqRatingCard />
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Link
              href="/guides"
              className="kx-para kx-para-hover inline-flex bg-chip px-4 py-1.5 font-mono text-[12px] font-bold text-ink shadow-[3px_3px_0_var(--sk-acc)] hover:bg-pri hover:text-white"
            >
              <span className="kx-unskew">Browse {SEO_GUIDES.length} Guides →</span>
            </Link>
            <Link
              href="/topics"
              className="kx-para kx-para-hover inline-flex bg-bg px-4 py-1.5 font-mono text-[12px] font-bold text-ink shadow-[3px_3px_0_var(--sk-soft)] hover:bg-chip"
            >
              <span className="kx-unskew">Key Points &amp; Glossary →</span>
            </Link>
          </div>
        </div>
        <div data-reveal>
          <Accordion type="single" collapsible defaultValue="q0">
            {FAQ.map((f, i) => (
              <AccordionItem key={f.q} value={`q${i}`}>
                <AccordionTrigger>{f.q}</AccordionTrigger>
                <AccordionContent>{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </Section>
  );
}
