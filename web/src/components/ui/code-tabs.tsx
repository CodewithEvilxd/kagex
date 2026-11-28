"use client";

import { Fragment, useMemo, useState } from "react";
import type { Snippet } from "@/components/sections/connect-snippets";
import { BorderBeam } from "@/components/ui/border-beam";
import { CommandLine, type Line } from "@/components/ui/command-line";
import { CopyButton, useCopy } from "@/components/ui/copy-button";
import { SakugaCheckbox, SakugaInput, SakugaRadioOption } from "@/components/ui/sakuga-controls";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { site } from "@/site.config";

const DEFAULT_PROJECT = site.install.project;

function rewriteProject(text: string, customProject: string) {
  const clean = customProject.trim() || DEFAULT_PROJECT;
  return text.split(DEFAULT_PROJECT).join(clean);
}

function Panel({
  s,
  project,
  showFiles,
}: {
  s: Snippet;
  project: string;
  showFiles: boolean;
}) {
  const copyValue = useMemo(
    () => (s.group === "agent" ? rewriteProject(s.copy, project) : s.copy),
    [s, project],
  );
  const { copied, copy } = useCopy(copyValue, `Copied ${s.copyLabel}!`);

  const lines: Line[] | null = useMemo(() => {
    if (s.kind !== "shell") return null;
    const mapped = s.lines.map((l) => ({ ...l, text: rewriteProject(l.text, project) }));
    return showFiles ? mapped : mapped.filter((l) => l.kind === "cmd");
  }, [s, project, showFiles]);

  return (
    <div className="relative w-full min-w-0 max-w-full overflow-hidden rounded-[12px] border-[2.6px] border-ink bg-chip">
      <CopyButton copied={copied} onCopy={copy} label={s.copyLabel} className="absolute top-3 right-3 z-10" />
      <div
        tabIndex={0}
        role="region"
        aria-label={`${s.label} example`}
        className="kx-scroll w-full min-w-0 max-w-full overflow-x-auto focus-visible:-outline-offset-2"
      >
        {s.kind === "shell" && lines ? (
          <CommandLine lines={lines} className="w-max min-w-full px-4 py-3.5 pr-24" />
        ) : (
          <pre className="w-max min-w-full px-4 py-3.5 pr-24 font-mono text-[13.5px] leading-[1.7] font-medium text-ink [tab-size:4]">
            <code>{s.kind === "code" ? s.code : ""}</code>
          </pre>
        )}
      </div>
    </div>
  );
}

export function CodeTabs({ snippets }: { snippets: Snippet[] }) {
  const [active, setActive] = useState(snippets[0].value);
  const [pathPreset, setPathPreset] = useState<"custom" | "dot">("custom");
  const [customPath, setCustomPath] = useState<string>(DEFAULT_PROJECT);
  const [showFiles, setShowFiles] = useState(true);

  const activeSnippet = snippets.find((s) => s.value === active) ?? snippets[0];
  const effectiveProject = pathPreset === "dot" ? "." : customPath;

  return (
    <Tabs value={active} onValueChange={setActive} className="sk-cel-card relative w-full min-w-0 max-w-full p-5 sm:p-6">
      <BorderBeam duration={14} size={240} delay={2} />
      <TabsList aria-label="Select AI coding agent or direct API client">
        {snippets.map((s, i) => (
          <Fragment key={s.value}>
            {i > 0 && s.group !== snippets[i - 1].group && (
              <span aria-hidden="true" className="w-[2.4px] shrink-0 self-stretch bg-ink/30" />
            )}
            <TabsTrigger value={s.value}>{s.label}</TabsTrigger>
          </Fragment>
        ))}
      </TabsList>

      {activeSnippet.group === "agent" && (
        <div className="flex flex-col gap-3 rounded-[12px] border-[1.5px] border-line bg-chip/65 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <SakugaRadioOption
              name="project-preset"
              value="custom"
              checked={pathPreset === "custom"}
              onSelect={() => setPathPreset("custom")}
              label="Repo path"
            />
            <SakugaRadioOption
              name="project-preset"
              value="dot"
              checked={pathPreset === "dot"}
              onSelect={() => setPathPreset("dot")}
              label="Here (.)"
            />
            {pathPreset === "custom" && (
              <div className="min-w-[160px] flex-1">
                <SakugaInput
                  label="Target repository path"
                  value={customPath}
                  onChange={setCustomPath}
                  placeholder="~/code/app"
                  className="py-1.5 text-[13px]"
                />
              </div>
            )}
          </div>
          <SakugaCheckbox
            checked={showFiles}
            onChange={setShowFiles}
            label="Show generated files"
            className="shrink-0"
          />
        </div>
      )}

      {snippets.map((s) => (
        <TabsContent key={s.value} value={s.value} tabIndex={-1}>
          <Panel s={s} project={effectiveProject} showFiles={showFiles} />
        </TabsContent>
      ))}
    </Tabs>
  );
}
