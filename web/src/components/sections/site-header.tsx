import { Suspense } from "react";
import { GitHubIcon, StarIcon } from "@/components/ui/brand-icons";
import { formatStars, getStarCount } from "@/lib/github";
import { site } from "@/site.config";
import { HeaderNav, type NavItem } from "./header-nav";

const LEFT_LINKS: NavItem[] = [
  { href: "#how-it-works", id: "how-it-works", label: "Architecture", icon: "arch" },
  { href: "#speed", id: "speed", label: "Benchmarks", icon: "speed" },
];

const RIGHT_LINKS: NavItem[] = [
  { href: "#get-started", id: "get-started", label: "Get started", icon: "cli" },
  { href: "#faq", id: "faq", label: "FAQs", icon: "faq" },
];

function StarButton({ stars }: { stars: number | null }) {
  return (
    <a
      href={site.repo.url}
      aria-label={stars === null ? "Star Kagex on GitHub" : `Star Kagex on GitHub, ${stars} stars`}
      className="sk-pill group h-8 bg-bg px-2.5 text-[12.5px] sm:px-3"
    >
      <span className="kx-unskew gap-1.5">
        <GitHubIcon className="size-3.5 text-ink sm:size-4" />
        <span>Star</span>
        <StarIcon className="size-3 fill-transparent text-acc transition-[fill,transform] duration-200 ease-(--kx-ease-out) group-hover:scale-110 group-hover:fill-acc sm:size-3.5" />
        {stars !== null && <span className="font-mono text-[11.5px] font-semibold tabular-nums">{formatStars(stars)}</span>}
      </span>
    </a>
  );
}

async function LiveStarButton() {
  return <StarButton stars={await getStarCount()} />;
}

export function SiteHeader() {
  return (
    <HeaderNav
      leftLinks={LEFT_LINKS}
      rightLinks={RIGHT_LINKS}
      cliCommand={site.install.mcp.antigravity}
      starSlot={
        <Suspense fallback={<StarButton stars={null} />}>
          <LiveStarButton />
        </Suspense>
      }
    />
  );
}
