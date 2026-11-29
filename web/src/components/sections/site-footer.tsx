import { GitHubIcon, GlobeIcon, MailIcon } from "@/components/ui/brand-icons";
import { LineHoverLink } from "@/components/ui/line-hover-link";
import { Logo } from "@/components/ui/logo";
import { SocialFlipButton, type SocialFlipItem } from "@/components/ui/social-flip-button";
import { site } from "@/site.config";
import { FooterForest } from "./footer-forest";

const NAV_LINKS = [
  { href: "/#how-it-works", label: "Architecture" },
  { href: "/#speed", label: "Benchmarks" },
  { href: "/#get-started", label: "Get started" },
  { href: "/guides", label: "Guides" },
  { href: "/cutaway", label: "3D Sheet" },
];

const FLIP_ITEMS: SocialFlipItem[] = [
  {
    letter: "K",
    label: "Kagex on GitHub",
    href: site.repo.url,
    icon: <GitHubIcon className="size-4" />,
  },
  {
    letter: "A",
    label: "Architecture",
    href: "#how-it-works",
    icon: (
      <svg viewBox="0 0 20 20" className="size-4 fill-none stroke-current stroke-[2]" aria-hidden="true">
        <path d="M10 3 3 6.5 10 10l7-3.5L10 3ZM3 10.5 10 14l7-3.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    letter: "G",
    label: "Get started",
    href: "#get-started",
    icon: (
      <svg viewBox="0 0 20 20" className="size-4 fill-none stroke-current stroke-[2]" aria-hidden="true">
        <rect x="3" y="4" width="14" height="12" rx="2" />
        <path d="m6.5 8.5 2 1.5-2 1.5M10.5 11.5h3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    letter: "E",
    label: "Email codewithevilxd",
    href: site.social.email,
    icon: <MailIcon className="size-4" />,
  },
  {
    letter: "X",
    label: "codewithevilxd portfolio",
    href: site.social.website,
    icon: <GlobeIcon className="size-4" />,
  },
];

export function SiteFooter() {
  return (
    <footer className="relative h-[440px] overflow-hidden border-t-[2px] border-ink bg-bg sm:h-[500px] lg:h-[540px]">
      {/* Full-bleed panoramic ASCII forest & pixel sky spanning the entire footer */}
      <div className="pointer-events-none absolute inset-0">
        <FooterForest />
        <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-bg/70 to-transparent" />
      </div>

      {/* Minimal borderless links leaving the entire ASCII forest + Kagex panorama open */}
      <div className="relative z-10 mx-auto flex h-full max-w-[1080px] flex-col justify-between px-4 py-7 sm:px-6 lg:py-9">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <a
              href="#"
              aria-label="Back to top"
              className="kx-para kx-para-hover bg-bg/95 px-4 py-1"
            >
              <span className="kx-unskew">
                <Logo className="gap-2 [&>img]:size-[30px] [&>span]:text-[18px]" />
              </span>
            </a>
            <nav aria-label="Footer sections" className="hidden items-center gap-5 sm:flex">
              {NAV_LINKS.map((item) => (
                <LineHoverLink
                  key={item.href}
                  variant="double"
                  href={item.href}
                  className="font-sans text-[13.5px] font-bold text-ink transition-colors hover:text-pri-deep"
                >
                  {item.label}
                </LineHoverLink>
              ))}
            </nav>
          </div>

          <nav aria-label="Social">
            <SocialFlipButton items={FLIP_ITEMS} />
          </nav>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="kx-para h-7 bg-bg/95 px-3 font-mono text-[11.5px] font-semibold text-ink">
            <span className="kx-unskew">© 2026 Kagex · Built by {site.author}</span>
          </span>
          <span className="kx-para h-7 bg-bg/95 px-3 font-mono text-[11.5px] font-semibold text-ink">
            <span className="kx-unskew">MIT License · macOS · Windows · Linux</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
