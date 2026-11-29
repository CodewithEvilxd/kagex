import { SEO_LAST_MODIFIED } from "@/lib/seo-guides";
import { renderUrlSet, xmlResponse } from "@/lib/seo-xml";
import { site } from "@/site.config";

export function GET() {
  const og = `${site.url}/opengraph-image`;
  return xmlResponse(
    renderUrlSet([
      {
        loc: site.url,
        lastmod: SEO_LAST_MODIFIED,
        changefreq: "weekly",
        priority: 1,
        image: { loc: og, title: site.title, caption: site.description },
      },
      {
        loc: site.cutawayUrl,
        lastmod: SEO_LAST_MODIFIED,
        changefreq: "weekly",
        priority: 0.95,
        image: {
          loc: og,
          title: "Kagex MK-IV 3D Hypervisor Cutaway Blueprint",
          caption: "Interactive Three.js microVM blade cutaway with #1–10 inspectable hardware callouts and live CLI.",
        },
      },
      {
        loc: site.guidesUrl,
        lastmod: SEO_LAST_MODIFIED,
        changefreq: "weekly",
        priority: 0.9,
        image: {
          loc: og,
          title: "Kagex Engineering Guides & MicroVM Security Knowledge Base",
          caption: "Complete guides for Antigravity, Cursor, Claude Code, Codex, Firecracker KVM, and Ghost Secrets.",
        },
      },
    ]),
  );
}
