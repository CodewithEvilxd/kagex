import type { Metadata } from "next";
import { Suspense } from "react";
import { CutawaySheet } from "@/components/inkworks/cutaway-sheet";
import { JsonLd } from "@/components/structured-data";
import { SEO_LAST_MODIFIED } from "@/lib/seo-guides";
import { site } from "@/site.config";

export const metadata: Metadata = {
  title: "MK-IV 3D MicroVM Cutaway Engineering Sheet",
  description:
    "Interactive Inkworks 3D cutaway of Kagex: inspect MCP ingress, warm CoW microVM blades, Ghost Key Enclave secrets, allowlist egress firewall, and live CLI verification.",
  alternates: { canonical: "/cutaway" },
  keywords: [
    "Kagex MK-IV 3D cutaway",
    "microVM architecture diagram 3D",
    "Firecracker Virtualization.framework blueprint",
    "Ghost Key Enclave diagram",
    "interactive AI sandbox engineering sheet",
  ],
  openGraph: {
    type: "article",
    url: site.cutawayUrl,
    title: "Kagex MK-IV 3D MicroVM Cutaway Engineering Sheet",
    description:
      "Interactive 3D blueprint of Kagex's hypervisor blade chassis, Ghost Key Enclave, allowlist firewall shutter, and live sandboxctl CLI.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Kagex MK-IV 3D Hypervisor Cutaway" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Kagex MK-IV 3D MicroVM Cutaway",
    description: "Interactive Three.js cutaway of Kagex's hypervisor blades, allowlist firewall, and CoW sync stack.",
    images: ["/twitter-image"],
  },
};

const CUTAWAY_SCHEMA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "TechArticle",
      headline: "Kagex MK-IV 3D MicroVM Cutaway Engineering Sheet",
      description:
        "Interactive 3D drafting blueprint illustrating Kagex MCP ingress, CoW microVM isolation, Ghost Key Enclave swapping, allowlist egress armor, and reversible diff apply.",
      url: site.cutawayUrl,
      dateModified: SEO_LAST_MODIFIED,
      author: { "@type": "Person", name: site.author, url: site.portfolio },
      image: `${site.url}/opengraph-image`,
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Kagex", item: site.url },
        { "@type": "ListItem", position: 2, name: "3D MK-IV Cutaway", item: site.cutawayUrl },
      ],
    },
  ],
};

export default function CutawayPage() {
  return (
    <>
      <Suspense
        fallback={
          <div className="kx-notes-paper grid min-h-screen place-items-center bg-bg font-hand text-[22px] font-bold text-ink">
            Loading Kagex 3D Drafting Sheet...
          </div>
        }
      >
        <CutawaySheet />
      </Suspense>
      <JsonLd data={CUTAWAY_SCHEMA} />
    </>
  );
}
