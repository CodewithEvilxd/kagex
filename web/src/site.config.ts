// Every URL and install string on the site lives here. Switching to a one-line
// installer later means replacing per-OS install arrays with a single command.

const repoUrl = "https://github.com/CodewithEvilxd/kagex";
const siteUrl = "https://kagex.vercel.app";
const bin = "./_out/bin";
// example repo the agent works in; the MCP output lines on the site use the same path
const project = "~/code/app";

export const site = {
  name: "Kagex",
  url: siteUrl,
  domain: "kagex.vercel.app",
  cutawayUrl: `${siteUrl}/cutaway`,
  guidesUrl: `${siteUrl}/guides`,
  title: "Kagex · Zero-trust local microVM sandboxes for AI agents",
  description:
    "Spin up disposable Ubuntu 24.04 microVMs in milliseconds on macOS, Windows, and Linux. Isolate writes, lock down egress, keep secrets out of guest RAM, and wire your coding agent in one command.",
  tagline: "Give every coding agent its own instant Linux microVM—locally, offline-safe, for $0.",
  repo: {
    owner: "CodewithEvilxd",
    name: "kagex",
    url: repoUrl,
  },
  author: "codewithevilxd",
  email: "codewithevilxd@gmail.com",
  portfolio: "https://nishantgaurav.site",
  social: {
    github: "https://github.com/CodewithEvilxd",
    website: "https://nishantgaurav.site",
    email: "mailto:codewithevilxd@gmail.com",
  },
  install: {
    macos: [`git clone ${repoUrl} && cd kagex`, "make images build", `${bin}/sandboxd install --artifacts _out`],
    windows: [
      `git clone ${repoUrl}; cd kagex`,
      "powershell -ExecutionPolicy Bypass -File .\\scripts\\setup-windows.ps1",
    ],
    linux: [
      `git clone ${repoUrl} && cd kagex`,
      "make images build",
      `sudo ${bin}/sandboxd install --artifacts _out`,
    ],
    project,
    mcp: {
      antigravity: `${bin}/sandboxctl mcp install antigravity --project ${project}`,
      cursor: `${bin}/sandboxctl mcp install cursor --project ${project}`,
      claude: `${bin}/sandboxctl mcp install claude --project ${project}`,
      codex: `${bin}/sandboxctl mcp install codex --project ${project}`,
    },
  },
} as const;
