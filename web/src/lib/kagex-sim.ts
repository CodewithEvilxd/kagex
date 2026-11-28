export type SimVm = {
  id: string;
  driver: string;
  state: "running" | "paused";
  spec: string;
};

export type SimSecret = {
  key: string;
  placeholder: string;
  hostValue: string;
};

export type SimDiffHunk = {
  file: string;
  add: number;
  del: number;
  hunk: string[];
};

export type SimTone = "ok" | "block" | "info";
export type SimEffect = "run" | "allow" | "block" | "undo" | "ingress" | "none";

export type KagexSimState = {
  vms: SimVm[];
  allowlist: string[];
  deniedCidrs: string[];
  secrets: SimSecret[];
  diffs: SimDiffHunk[];
  blockedCount: number;
  allowedCount: number;
};

export type SimExecResult = {
  state: KagexSimState;
  effect: SimEffect;
  tag: string;
  tone: SimTone;
  msg: string;
  cmd: string;
};

export const INITIAL_KAGEX_SIM: KagexSimState = {
  vms: [
    { id: "sbx_7f3", driver: "vz/kvm", state: "running", spec: "2 vCPU · 2 GB" },
    { id: "sbx_2c9", driver: "vz/kvm", state: "running", spec: "2 vCPU · 2 GB" },
    { id: "sbx_e41", driver: "vz/kvm", state: "running", spec: "2 vCPU · 2 GB" },
  ],
  allowlist: ["api.github.com", "api.openai.com", "registry.npmjs.org"],
  deniedCidrs: ["169.254.169.254", "127.0.0.1/8", "10.0.0.0/8"],
  secrets: [
    { key: "GITHUB_TOKEN", placeholder: "kgx_ghost_gh_9f3a", hostValue: "ghp_live_••••••••k8Q2" },
    { key: "OPENAI_API_KEY", placeholder: "kgx_ghost_oa_4c1e", hostValue: "sk-proj-••••••••91Zx" },
  ],
  diffs: [
    {
      file: "src/agent/fetch.ts",
      add: 2,
      del: 1,
      hunk: [
        "- return fetch(url, { timeout: 5000 });",
        "+ // verified inside isolated microVM sbx_7f3",
        "+ return fetch(url, { timeout: 1200, keepalive: true });",
      ],
    },
    {
      file: "package.json",
      add: 1,
      del: 1,
      hunk: [
        '- "test": "vitest"',
        '+ "test": "vitest --run --reporter=dot"',
      ],
    },
  ],
  blockedCount: 0,
  allowedCount: 0,
};

function sanitizeHost(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, "")
    .split("/")[0]
    .toLowerCase();
}

function isHardDeniedHost(host: string, deniedCidrs: string[]): boolean {
  if (!host) return true;
  if (host === "localhost" || host.startsWith("127.") || host.startsWith("10.") || host.startsWith("192.168.")) return true;
  return deniedCidrs.some((c) => host.startsWith(c.split("/")[0]));
}

function makeFreshDiff(podId: string, stepSeed: number): SimDiffHunk {
  const n = (stepSeed % 3) + 1;
  return {
    file: `src/worker/task_${n}.ts`,
    add: n + 1,
    del: 1,
    hunk: [
      `- const retries = 1;`,
      `+ const retries = ${n + 2}; // tested in ${podId}`,
      `+ export const sandboxVerified = true;`,
    ],
  };
}

/** Evaluates an allowlist/host probe for any domain against live KagexSimState. */
export function probeHost(sim: KagexSimState, rawHost: string, podId: string): SimExecResult {
  const host = sanitizeHost(rawHost);
  if (!host) {
    return {
      state: sim,
      effect: "none",
      tag: "usage",
      tone: "info",
      msg: "Specify a host (e.g. sandboxctl curl api.github.com)",
      cmd: "sandboxctl curl api.github.com",
    };
  }
  const hardDeny = isHardDeniedHost(host, sim.deniedCidrs);
  const allowed = !hardDeny && sim.allowlist.includes(host);

  if (allowed) {
    const firstSecret = sim.secrets[0];
    return {
      state: { ...sim, allowedCount: sim.allowedCount + 1 },
      effect: "allow",
      tag: "200 swapped",
      tone: "ok",
      msg: firstSecret
        ? `${podId}: Host swapped $${firstSecret.key} -> ${host} (guest sees ${firstSecret.placeholder})`
        : `${podId}: Egress allowlisted -> ${host} (200 OK)`,
      cmd: `sandboxctl curl ${host}`,
    };
  }

  return {
    state: { ...sim, blockedCount: sim.blockedCount + 1 },
    effect: "block",
    tag: "403 dropped",
    tone: "block",
    msg: hardDeny
      ? `Blocked ${podId} -> ${host} host/IMDS CIDR at firewall shutter`
      : `Blocked ${podId} -> ${host} unlisted host (run: sandboxctl allow add ${host})`,
    cmd: `sandboxctl curl ${host}`,
  };
}

/** Executes a live `sandboxctl` command against simulated Kagex state & triggers matching 3D engine choreography. */
export function runKagexCommand(sim: KagexSimState, rawInput: string, focusIndex: number): SimExecResult {
  const podId = sim.vms[focusIndex]?.id ?? "sbx_7f3";
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { state: sim, effect: "none", tag: "ready", tone: "info", msg: "Type a command (help, ls, exec, curl, allow, secret, diff, undo)", cmd: "sandboxctl doctor" };
  }

  const normalized = trimmed.replace(/^\$\s*/, "");
  const parts = normalized.split(/\s+/);
  const cmd = parts[0].toLowerCase() === "sandboxctl" ? (parts[1] ?? "doctor").toLowerCase() : parts[0].toLowerCase();
  const rest = parts[0].toLowerCase() === "sandboxctl" ? parts.slice(2) : parts.slice(1);

  if (cmd === "help") {
    return {
      state: sim,
      effect: "none",
      tag: "commands",
      tone: "info",
      msg: "ls · doctor · exec -- <cmd> · curl <host> · allow add|rm <host> · secret set <KEY> · diff · apply · undo",
      cmd: "sandboxctl help",
    };
  }

  if (cmd === "ls" || cmd === "ps" || cmd === "status") {
    const summary = sim.vms.map((v) => `${v.id}(${v.state})`).join(" · ");
    return {
      state: sim,
      effect: "ingress",
      tag: `${sim.vms.length} VMs`,
      tone: "info",
      msg: `${summary} · ${sim.allowlist.length} allowed hosts · ${sim.diffs.length} diff files`,
      cmd: "sandboxctl ls",
    };
  }

  if (cmd === "doctor") {
    return {
      state: sim,
      effect: "ingress",
      tag: "healthy",
      tone: "ok",
      msg: `daemon ok · 3 warm blades (~32 ms fork) · ${sim.allowlist.length} allowlisted · ${sim.secrets.length} ghost keys`,
      cmd: "sandboxctl doctor",
    };
  }

  if (cmd === "exec" || cmd === "run") {
    const dashIdx = rest.indexOf("--");
    const execText = dashIdx >= 0 ? rest.slice(dashIdx + 1).join(" ") : rest.join(" ") || "npm test";
    const nextDiff = makeFreshDiff(podId, sim.diffs.length + sim.allowedCount + sim.blockedCount);
    const hasFile = sim.diffs.some((d) => d.file === nextDiff.file);
    const nextDiffs = hasFile ? sim.diffs : [nextDiff, ...sim.diffs].slice(0, 4);
    return {
      state: { ...sim, diffs: nextDiffs },
      effect: "run",
      tag: "exec ~32ms",
      tone: "info",
      msg: `${podId} ran "${execText}" -> staged ${nextDiffs.length} CoW overlay file(s)`,
      cmd: `sandboxctl exec ${podId} -- ${execText}`,
    };
  }

  if (cmd === "curl" || cmd === "probe" || cmd === "net") {
    const target = rest.find((a) => !a.startsWith("-")) ?? "api.github.com";
    return probeHost(sim, target, podId);
  }

  if (cmd === "allow") {
    const sub = (rest[0] ?? "").toLowerCase();
    if (sub === "rm" || sub === "del" || sub === "deny") {
      const host = sanitizeHost(rest[1] ?? "");
      if (!host) return { state: sim, effect: "none", tag: "usage", tone: "info", msg: "Usage: sandboxctl allow rm <domain>", cmd: normalized };
      const nextAllow = sim.allowlist.filter((d) => d !== host);
      return {
        state: { ...sim, allowlist: nextAllow },
        effect: "block",
        tag: "policy -1",
        tone: "info",
        msg: `Removed ${host} from allowlist (${nextAllow.length} domains permitted)`,
        cmd: `sandboxctl allow rm ${host}`,
      };
    }
    const candidate = sanitizeHost(sub === "add" ? (rest[1] ?? "") : (rest[0] ?? ""));
    if (!candidate || isHardDeniedHost(candidate, sim.deniedCidrs)) {
      return {
        state: { ...sim, blockedCount: sim.blockedCount + 1 },
        effect: "block",
        tag: "403 policy",
        tone: "block",
        msg: `Refused ${candidate || "target"}: private LAN / IMDS CIDRs stay hard-denied`,
        cmd: normalized,
      };
    }
    const nextAllow = sim.allowlist.includes(candidate) ? sim.allowlist : [...sim.allowlist, candidate];
    return {
      state: { ...sim, allowlist: nextAllow },
      effect: "allow",
      tag: "policy +1",
      tone: "ok",
      msg: `Allowlisted ${candidate} (${nextAllow.length} active domains · probe ready)`,
      cmd: `sandboxctl allow add ${candidate}`,
    };
  }

  if (cmd === "secret" || cmd === "secrets") {
    const sub = (rest[0] ?? "ls").toLowerCase();
    if (sub === "set") {
      const rawKey = (rest[1] ?? "STRIPE_KEY").toUpperCase().replace(/[^A-Z0-9_]/g, "");
      if (!rawKey) return { state: sim, effect: "none", tag: "usage", tone: "info", msg: "Usage: sandboxctl secret set <ENV_NAME>", cmd: normalized };
      const short = rawKey.slice(0, 4).toLowerCase();
      const exists = sim.secrets.some((s) => s.key === rawKey);
      const nextSecrets = exists
        ? sim.secrets
        : [{ key: rawKey, placeholder: `kgx_ghost_${short}_****`, hostValue: `live_••••••••7f9A` }, ...sim.secrets].slice(0, 4);
      return {
        state: { ...sim, secrets: nextSecrets },
        effect: "allow",
        tag: "vault +1",
        tone: "ok",
        msg: `Stored $${rawKey} in Host RAM Enclave -> guest receives kgx_ghost_${short}_****`,
        cmd: `sandboxctl secret set ${rawKey}`,
      };
    }
    return {
      state: sim,
      effect: "none",
      tag: `${sim.secrets.length} keys`,
      tone: "info",
      msg: `Ghost secrets: ${sim.secrets.map((s) => `$${s.key}`).join(", ")} (Host RAM only)`,
      cmd: "sandboxctl secret ls",
    };
  }

  if (cmd === "diff") {
    const totalAdd = sim.diffs.reduce((acc, d) => acc + d.add, 0);
    const totalDel = sim.diffs.reduce((acc, d) => acc + d.del, 0);
    return {
      state: sim,
      effect: "undo",
      tag: `${sim.diffs.length} files`,
      tone: "info",
      msg: sim.diffs.length
        ? `Staged overlay diff: ${sim.diffs.map((d) => d.file).join(", ")} (+${totalAdd} -${totalDel})`
        : `Clean workspace · 0 staged CoW overlay diffs`,
      cmd: `sandboxctl diff ${podId}`,
    };
  }

  if (cmd === "apply") {
    const count = sim.diffs.length;
    return {
      state: { ...sim, diffs: [] },
      effect: "undo",
      tag: "applied",
      tone: "ok",
      msg: count ? `Committed ${count} verified overlay file(s) to host workspace (+ backup archive)` : `Nothing pending to apply`,
      cmd: `sandboxctl apply ${podId}`,
    };
  }

  if (cmd === "undo" || cmd === "rollback") {
    return {
      state: { ...sim, diffs: [] },
      effect: "undo",
      tag: "diff undo",
      tone: "info",
      msg: `${podId} workspace CoW overlay reverted cleanly (0 host mutations)`,
      cmd: `sandboxctl undo ${podId}`,
    };
  }

  if (cmd === "checkpoint" || cmd === "fork") {
    return {
      state: sim,
      effect: "run",
      tag: "0.5s snap",
      tone: "ok",
      msg: `Saved memory + rootfs checkpoint of ${podId} (~0.5 s CoW fork ready)`,
      cmd: `sandboxctl checkpoint ${podId}`,
    };
  }

  if (cmd === "pause" || cmd === "resume") {
    const targetState = cmd === "pause" ? "paused" : "running";
    const nextVms = sim.vms.map((v, idx) => (idx === focusIndex ? { ...v, state: targetState } : v)) as SimVm[];
    return {
      state: { ...sim, vms: nextVms },
      effect: cmd === "resume" ? "run" : "none",
      tag: targetState,
      tone: "info",
      msg: `${podId} transitioned -> ${targetState}`,
      cmd: `sandboxctl ${cmd} ${podId}`,
    };
  }

  return {
    state: sim,
    effect: "none",
    tag: "unknown",
    tone: "info",
    msg: `Unknown subcommand "${cmd}" — try help, ls, exec -- npm test, curl api.github.com, allow add pypi.org, diff, undo`,
    cmd: normalized,
  };
}

/** Triggers focus on #how-it-works 3D MK-IV cutaway subsystem callout #1..10 from anywhere on the page. */
export function dispatchFocus3DCallout(calloutN: number) {
  if (typeof window === "undefined") return;
  const target = document.getElementById("how-it-works");
  target?.scrollIntoView({ behavior: "smooth", block: "start" });
  window.dispatchEvent(new CustomEvent<number>("kagex:focus-callout", { detail: calloutN }));
}
