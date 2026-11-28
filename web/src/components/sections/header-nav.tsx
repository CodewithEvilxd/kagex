"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { animate, AnimatePresence, LayoutGroup, motion, useScroll, useSpring } from "framer-motion";
import { BorderBeam } from "@/components/ui/border-beam";
import { BoxCorners } from "@/components/ui/box-frame";
import { CandyButton } from "@/components/ui/candy-button";
import { Logo } from "@/components/ui/logo";
import { showSakugaToast } from "@/components/ui/sakuga-toast";
import { at, isReducedMotion, kira, ticks } from "@/lib/sakuga-fx";
import { cn } from "@/lib/utils";

export type NavItem = {
  href: string;
  id: string;
  label: string;
  icon: "arch" | "speed" | "cli" | "faq";
};

function NavIcon({ kind, className }: { kind: NavItem["icon"]; className?: string }) {
  const props = {
    viewBox: "0 0 20 20",
    "aria-hidden": true as const,
    focusable: false,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: cn("size-4 shrink-0", className),
  };

  switch (kind) {
    case "arch":
      return (
        <svg {...props}>
          <path d="M10 2.5 3 6l7 3.5L17 6l-7-3.5Z" />
          <path d="M3 10l7 3.5 7-3.5" />
          <path d="M3 14l7 3.5 7-3.5" />
        </svg>
      );
    case "speed":
      return (
        <svg {...props}>
          <path d="M11.5 2.5 4.5 11h5.5l-1.5 6.5 7-8.5H10l1.5-6.5Z" />
        </svg>
      );
    case "cli":
      return (
        <svg {...props}>
          <rect x="2.5" y="3.5" width="15" height="13" rx="2.5" />
          <path d="m6.5 8 2.5 2-2.5 2M10.5 12H13.5" />
        </svg>
      );
    case "faq":
      return (
        <svg {...props}>
          <circle cx="10" cy="10" r="7.5" />
          <path d="M7.8 7.8a2.3 2.3 0 0 1 4.4.8c0 1.5-2.2 1.8-2.2 3.1" />
          <circle cx="10" cy="14.2" r="0.6" fill="currentColor" stroke="none" />
        </svg>
      );
  }
}

function NotchNavLink({
  item,
  active,
  highlighted,
  onHover,
  onLeave,
  onClick,
}: {
  item: NavItem;
  active: boolean;
  highlighted: boolean;
  onHover: (id: string) => void;
  onLeave: () => void;
  onClick: (id: string, e: React.MouseEvent<HTMLAnchorElement>) => void;
}) {
  return (
    <a
      href={item.href}
      data-nav-id={item.id}
      aria-current={active ? "location" : undefined}
      onMouseEnter={() => onHover(item.id)}
      onFocus={() => onHover(item.id)}
      onBlur={onLeave}
      onClick={(e) => onClick(item.id, e)}
      className={cn(
        "group relative inline-flex items-center px-3 py-1 font-sans text-[13.5px] whitespace-nowrap transition-colors duration-150 outline-none focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-acc",
        highlighted || active ? "font-extrabold text-ink" : "font-semibold text-fg-muted hover:text-ink",
      )}
    >
      {highlighted && (
        <motion.span
          layoutId="kx-nav-pill"
          transition={{ type: "spring", stiffness: 400, damping: 28 }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[6px] border-[1.8px] border-ink bg-chip -skew-x-12 shadow-[2.5px_2.5px_0_var(--sk-acc)]"
        />
      )}
      <span className="relative z-10 inline-flex items-center gap-1.5">
        <NavIcon
          kind={item.icon}
          className={cn(
            "transition-colors",
            highlighted || active ? "text-pri-deep" : "opacity-75 group-hover:text-pri-deep group-hover:opacity-100",
          )}
        />
        <span>{item.label}</span>
        {active && (
          <svg viewBox="0 0 12 12" aria-hidden="true" className="kx-twinkle ml-0.5 size-2.5 fill-acc stroke-ink stroke-[1]">
            <path d="M6 1 7.4 4.6 11 6 7.4 7.4 6 11 4.6 7.4 1 6 4.6 4.6Z" strokeLinejoin="round" />
          </svg>
        )}
      </span>
    </a>
  );
}

// Vengeance UI–inspired 3-slice SVG cutout NotchNavbar + SpotlightNavbar cursor/spring beam + Sakuga click FX.
export function HeaderNav({
  leftLinks,
  rightLinks,
  cliCommand,
  starSlot,
}: {
  leftLinks: NavItem[];
  rightLinks: NavItem[];
  cliCommand: string;
  starSlot: React.ReactNode;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [spotlightVisible, setSpotlightVisible] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [copiedCli, setCopiedCli] = useState(false);

  const bridgeRef = useRef<HTMLDivElement | null>(null);
  const drawerWrapRef = useRef<HTMLDivElement | null>(null);
  const toggleBtnRef = useRef<HTMLButtonElement | null>(null);
  const spotlightX = useRef(0);
  const ambienceX = useRef(0);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 260, damping: 30, restDelta: 0.001 });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 14);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const allLinks = [...leftLinks, ...rightLinks];
    const els = allLinks.map((l) => document.getElementById(l.id)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;

    const io = new IntersectionObserver(
      (entries) => {
        if (window.scrollY < 220) {
          setActiveId(null);
          return;
        }
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-32% 0px -52% 0px", threshold: 0.01 },
    );

    for (const el of els) io.observe(el);
    const onTop = () => {
      if (window.scrollY < 220) setActiveId(null);
    };
    window.addEventListener("scroll", onTop, { passive: true });

    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onTop);
    };
  }, [leftLinks, rightLinks]);

  // VengeanceUI SpotlightNavbar pointer tracking & spring return inside the Notch bridge
  useEffect(() => {
    const bridge = bridgeRef.current;
    if (!bridge) return;

    const getTargetCenter = (id: string | null) => {
      const br = bridge.getBoundingClientRect();
      if (id) {
        const el = bridge.querySelector<HTMLElement>(`[data-nav-id="${id}"]`);
        if (el) {
          const er = el.getBoundingClientRect();
          return er.left - br.left + er.width / 2;
        }
      }
      return br.width / 2;
    };

    const initCenter = getTargetCenter(activeId);
    if (spotlightX.current === 0) {
      spotlightX.current = initCenter;
      bridge.style.setProperty("--spotlight-x", `${initCenter}px`);
    }
    if (ambienceX.current === 0) {
      ambienceX.current = initCenter;
      bridge.style.setProperty("--ambience-x", `${initCenter}px`);
    }

    const onMove = (e: MouseEvent) => {
      if (isReducedMotion()) return;
      const rect = bridge.getBoundingClientRect();
      const x = e.clientX - rect.left;
      spotlightX.current = x;
      bridge.style.setProperty("--spotlight-x", `${x}px`);
      setSpotlightVisible(true);
    };

    const onLeave = () => {
      setHoveredId(null);
      setSpotlightVisible(false);
      const targetX = getTargetCenter(activeId);
      animate(spotlightX.current, targetX, {
        type: "spring",
        stiffness: 220,
        damping: 22,
        onUpdate: (v) => {
          spotlightX.current = v;
          bridge.style.setProperty("--spotlight-x", `${v}px`);
        },
      });
    };

    bridge.addEventListener("mousemove", onMove);
    bridge.addEventListener("mouseleave", onLeave);
    return () => {
      bridge.removeEventListener("mousemove", onMove);
      bridge.removeEventListener("mouseleave", onLeave);
    };
  }, [activeId]);

  // VengeanceUI SpotlightNavbar spring ambience beam gliding toward active or hovered link
  useEffect(() => {
    const bridge = bridgeRef.current;
    if (!bridge) return;
    const targetId = hoveredId ?? activeId;
    const br = bridge.getBoundingClientRect();
    let targetX = br.width / 2;
    if (targetId) {
      const el = bridge.querySelector<HTMLElement>(`[data-nav-id="${targetId}"]`);
      if (el) {
        const er = el.getBoundingClientRect();
        targetX = er.left - br.left + er.width / 2;
      }
    }
    const ctrl = animate(ambienceX.current, targetX, {
      type: "spring",
      stiffness: 240,
      damping: 24,
      onUpdate: (v) => {
        ambienceX.current = v;
        bridge.style.setProperty("--ambience-x", `${v}px`);
      },
    });
    return () => ctrl.stop();
  }, [hoveredId, activeId]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      const inDrawer = drawerWrapRef.current?.contains(target);
      const inToggle = toggleBtnRef.current?.contains(target);
      if (!inDrawer && !inToggle) setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [menuOpen]);

  const handleNavClick = (id: string, e: React.MouseEvent<HTMLAnchorElement>) => {
    setActiveId(id);
    setHoveredId(null);
    setMenuOpen(false);
    if (!isReducedMotion()) {
      const c = at(e.currentTarget);
      ticks(c.x, c.y - c.h / 2 - 3, { dir: -Math.PI / 2, n: 3, r: 4, len: 10 });
      kira(c.x + c.w / 2 - 4, c.y - c.h / 2 + 2, { r: 10, life: 0.55 });
    }
  };

  const handleCopyCli = async (e: React.MouseEvent<HTMLButtonElement>) => {
    const btn = e.currentTarget;
    try {
      await navigator.clipboard.writeText(cliCommand);
    } catch {
      // Fallback confirmation still fires cleanly
    }
    setCopiedCli(true);
    window.setTimeout(() => setCopiedCli(false), 1600);
    showSakugaToast("Copied Kagex MCP quick-setup command!");
    if (!isReducedMotion()) {
      const c = at(btn);
      kira(c.x + c.w / 2 - 4, c.y - c.h / 2, { r: 12, life: 0.6 });
      ticks(c.x, c.y - c.h / 2 - 4, { dir: -Math.PI / 2, n: 3, r: 4, len: 10 });
    }
  };

  const outerStrokeOpacity = scrolled ? 0.98 : 0.72;
  const innerStrokeOpacity = scrolled ? 0.95 : 0.82;
  const highlightedId = hoveredId ?? activeId;
  const allLinks = [...leftLinks, ...rightLinks];

  return (
    <>
      <LayoutGroup id="kx-notch-nav">
        <motion.header
          initial={{ y: -18, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 280, damping: 24 }}
          data-scrolled={scrolled}
          className="pointer-events-none fixed inset-x-0 top-0 z-50 flex h-16 px-0"
        >
          {/* Left Side Shelf (40px height) */}
          <div className="pointer-events-auto relative z-20 h-10 min-w-0 flex-1 bg-bg/94 backdrop-blur-md">
            <svg className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden="true">
              <line x1="0" y1="39" x2="100%" y2="39" stroke="var(--sk-ink)" strokeOpacity={outerStrokeOpacity} strokeWidth={2} />
              <line x1="0" y1="35" x2="100%" y2="35" stroke="var(--sk-soft)" strokeOpacity={innerStrokeOpacity} strokeWidth={1.6} />
            </svg>
          </div>

          {/* Center 3-Slice Cutout Notch Container */}
          <div className="pointer-events-auto relative z-10 -ml-px flex h-16 max-w-[calc(100%-10px)] shrink-0 sm:max-w-[calc(100%-24px)] lg:max-w-[980px]">
            {/* Left Curved Transition Slice */}
            <div className="relative h-full w-[50px] shrink-0">
              <div
                className="absolute inset-0 bg-bg/94 backdrop-blur-md"
                style={{ clipPath: "path('M0 0 H50 V64 C25 64 25 40 0 40 Z')" }}
              />
              <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 50 64" aria-hidden="true">
                <path
                  d="M0 39 C25 39 25 63 50 63"
                  fill="none"
                  stroke="var(--sk-ink)"
                  strokeOpacity={outerStrokeOpacity}
                  strokeWidth={2}
                />
                <path
                  d="M0 35 C25 35 25 59 50 59"
                  fill="none"
                  stroke="var(--sk-soft)"
                  strokeOpacity={innerStrokeOpacity}
                  strokeWidth={1.6}
                />
              </svg>
            </div>

            {/* Center Notch Content Bridge with VengeanceUI Spotlight & Ambience */}
            <div ref={bridgeRef} className="relative -ml-px h-full min-w-0 flex-1 overflow-x-clip">
              <div className="absolute inset-0 bg-bg/94 backdrop-blur-md">
                {/* Cursor-following Spotlight Halo */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-[1] transition-opacity duration-300"
                  style={{
                    opacity: spotlightVisible ? 1 : 0,
                    background:
                      "radial-gradient(140px circle at var(--spotlight-x, 50%) 85%, rgb(143 141 247 / 0.24) 0%, rgb(255 95 168 / 0.1) 42%, transparent 72%)",
                  }}
                />
                {/* Spring-animated Active/Hover Ambience Line along bottom of Notch */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-[3px] left-0 z-[2] h-[3px] w-full"
                  style={{
                    background:
                      "radial-gradient(95px circle at var(--ambience-x, 50%) 50%, var(--sk-acc) 0%, var(--sk-pri) 48%, transparent 100%)",
                  }}
                />
                {/* Spring Scroll Progress Micro-Bar */}
                <motion.div
                  aria-hidden="true"
                  style={{ scaleX: smoothProgress, transformOrigin: "0% 50%" }}
                  className="pointer-events-none absolute bottom-0 left-0 z-[3] h-[2px] w-full bg-gradient-to-r from-pri via-acc to-pri-deep opacity-85"
                />
                <svg className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden="true">
                  <line x1="0" y1="63" x2="100%" y2="63" stroke="var(--sk-ink)" strokeOpacity={outerStrokeOpacity} strokeWidth={2} />
                  <line x1="0" y1="59" x2="100%" y2="59" stroke="var(--sk-soft)" strokeOpacity={innerStrokeOpacity} strokeWidth={1.6} />
                </svg>
              </div>

              <div className="relative z-10 flex h-full w-full items-center justify-between gap-2 px-2 pt-0.5 pb-1 md:gap-4 md:px-5">
                {/* Desktop Left Nav */}
                <nav
                  aria-label="Primary left"
                  onMouseLeave={() => setHoveredId(null)}
                  className="hidden shrink-0 items-center gap-1 md:flex"
                >
                  {leftLinks.map((item) => (
                    <NotchNavLink
                      key={item.href}
                      item={item}
                      active={activeId === item.id}
                      highlighted={highlightedId === item.id}
                      onHover={setHoveredId}
                      onLeave={() => setHoveredId(null)}
                      onClick={handleNavClick}
                    />
                  ))}
                </nav>

                {/* Mobile Menu Button (Left) */}
                <button
                  ref={toggleBtnRef}
                  type="button"
                  aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
                  aria-expanded={menuOpen}
                  aria-controls="mobile-nav-drawer"
                  onClick={(e) => {
                    setMenuOpen((v) => !v);
                    if (!isReducedMotion()) {
                      const c = at(e.currentTarget);
                      ticks(c.x, c.y - c.h / 2 - 3, { dir: -Math.PI / 2, n: 2, r: 4, len: 8 });
                    }
                  }}
                  className="inline-grid size-8 shrink-0 cursor-pointer place-items-center rounded-[7px] border-[1.8px] border-ink bg-bg text-ink -skew-x-10 shadow-[2px_2px_0_var(--sk-soft)] transition-transform duration-150 hover:bg-chip active:scale-90 md:hidden"
                >
                  <svg viewBox="0 0 20 20" className="size-4 skew-x-10 fill-none stroke-current stroke-[2.2]" aria-hidden="true">
                    {menuOpen ? (
                      <path d="M5 5 15 15M15 5 5 15" strokeLinecap="round" />
                    ) : (
                      <path d="M3.5 5.5h13M3.5 10h13M3.5 14.5h13" strokeLinecap="round" />
                    )}
                  </svg>
                </button>

                {/* Center Brand Logo with Spring Bounce */}
                <div className="mx-1 flex shrink-0 justify-center md:mx-2">
                  <motion.div
                    whileHover={{ scale: 1.06, rotate: -1.5 }}
                    whileTap={{ scale: 0.95 }}
                    transition={{ type: "spring", stiffness: 420, damping: 20 }}
                  >
                    <Link
                      href="/"
                      aria-label="Kagex home"
                      onClick={(e) => {
                        setActiveId(null);
                        setHoveredId(null);
                        if (!isReducedMotion()) {
                          const c = at(e.currentTarget);
                          kira(c.x + c.w / 2, c.y - c.h / 2 + 4, { r: 10, life: 0.55 });
                        }
                      }}
                      className="-m-1 inline-flex items-center rounded-[10px] p-1"
                    >
                      <Logo className="gap-1.5 [&>img]:size-[32px] [&>span]:text-[18px] sm:gap-2 sm:[&>img]:size-[36px] sm:[&>span]:text-[20px]" />
                    </Link>
                  </motion.div>
                </div>

                {/* Desktop Right Nav + Actions */}
                <nav
                  aria-label="Primary right"
                  onMouseLeave={() => setHoveredId(null)}
                  className="hidden shrink-0 items-center gap-1 md:flex"
                >
                  {rightLinks.map((item) => (
                    <NotchNavLink
                      key={item.href}
                      item={item}
                      active={activeId === item.id}
                      highlighted={highlightedId === item.id}
                      onHover={setHoveredId}
                      onLeave={() => setHoveredId(null)}
                      onClick={handleNavClick}
                    />
                  ))}
                  <span aria-hidden="true" className="mx-1.5 h-5 w-[1.5px] bg-line" />
                  <CandyButton
                    active={copiedCli}
                    onClick={handleCopyCli}
                    aria-label="Copy quick MCP install command"
                    className="h-8 px-2.5 font-mono text-[11.5px]"
                  >
                    <span aria-hidden="true" className={copiedCli ? "text-white" : "text-acc"}>
                      {copiedCli ? "✓" : "$"}
                    </span>
                    <span>{copiedCli ? "Copied" : "Copy CLI"}</span>
                  </CandyButton>
                  {starSlot}
                </nav>

                {/* Mobile Right Action */}
                <div className="flex shrink-0 items-center md:hidden">{starSlot}</div>
              </div>
            </div>

            {/* Right Curved Transition Slice */}
            <div className="relative -ml-px h-full w-[50px] shrink-0">
              <div
                className="absolute inset-0 bg-bg/94 backdrop-blur-md"
                style={{ clipPath: "path('M0 0 H50 V40 C25 40 25 64 0 64 Z')" }}
              />
              <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 50 64" aria-hidden="true">
                <path
                  d="M0 63 C25 63 25 39 50 39"
                  fill="none"
                  stroke="var(--sk-ink)"
                  strokeOpacity={outerStrokeOpacity}
                  strokeWidth={2}
                />
                <path
                  d="M0 59 C25 59 25 35 50 35"
                  fill="none"
                  stroke="var(--sk-soft)"
                  strokeOpacity={innerStrokeOpacity}
                  strokeWidth={1.6}
                />
              </svg>
            </div>
          </div>

          {/* Right Side Shelf (40px height) */}
          <div className="pointer-events-auto relative z-20 -ml-px h-10 min-w-0 flex-1 bg-bg/94 backdrop-blur-md">
            <svg className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden="true">
              <line x1="0" y1="39" x2="100%" y2="39" stroke="var(--sk-ink)" strokeOpacity={outerStrokeOpacity} strokeWidth={2} />
              <line x1="0" y1="35" x2="100%" y2="35" stroke="var(--sk-soft)" strokeOpacity={innerStrokeOpacity} strokeWidth={1.6} />
            </svg>
          </div>
        </motion.header>
      </LayoutGroup>

      {/* Animated Mobile Cel-Card Navigation Drawer (AnimatePresence + BorderBeam) */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            ref={drawerWrapRef}
            id="mobile-nav-drawer"
            initial={{ opacity: 0, y: -14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
            className="sk-cel-card fixed top-[72px] right-4 left-4 z-50 bg-bg p-4 shadow-[6px_7px_0_var(--sk-soft)] md:hidden"
          >
            <BorderBeam size={160} duration={10} />
            <BoxCorners />
            <p className="font-mono text-[11px] font-semibold tracking-[0.08em] text-fg-dim uppercase">Navigation</p>
            <nav aria-label="Mobile" className="mt-2.5 grid gap-2">
              {allLinks.map((item, idx) => (
                <motion.a
                  key={item.href}
                  href={item.href}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.04, duration: 0.18 }}
                  onClick={(e) => handleNavClick(item.id, e)}
                  className={cn(
                    "flex items-center justify-between rounded-[8px] border-[1.8px] px-3.5 py-2.5 font-display text-[15px] font-extrabold -skew-x-6 transition-colors",
                    activeId === item.id
                      ? "border-ink bg-chip text-ink shadow-[3px_3px_0_var(--sk-acc)]"
                      : "border-transparent bg-chip/55 text-ink hover:border-line hover:bg-chip",
                  )}
                >
                  <span className="flex skew-x-6 items-center gap-2.5">
                    <NavIcon kind={item.icon} className="text-pri-deep" />
                    <span>{item.label}</span>
                  </span>
                  <span aria-hidden="true" className="skew-x-6 font-mono text-[13px] text-acc">
                    →
                  </span>
                </motion.a>
              ))}
            </nav>
            <CandyButton
              active={copiedCli}
              onClick={(e) => {
                handleCopyCli(e);
                setMenuOpen(false);
              }}
              className="mt-3.5 h-9 w-full justify-center font-mono text-[12.5px]"
            >
              <span aria-hidden="true" className={copiedCli ? "text-white" : "text-acc"}>
                $
              </span>
              <span>Copy quick setup command</span>
            </CandyButton>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
