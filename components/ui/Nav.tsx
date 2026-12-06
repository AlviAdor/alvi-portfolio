"use client";

import gsap from "gsap";
import { Menu, SquareTerminal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { playCue } from "@/lib/audio";
import { prefersReducedMotion } from "@/lib/device";
import { scrollBus } from "@/lib/scroll";
import { site } from "@/lib/site";
import { useSceneStore } from "@/lib/store";
import DisplayPanel from "./DisplayPanel";
import LanguageSwitcher from "./LanguageSwitcher";

/** The site's pages, in navigation order. */
export const NAV_LINKS = [
  ["about", "/about"],
  ["labs", "/labs"],
  ["research", "/research"],
  ["builds", "/builds"],
  ["security", "/security"],
  ["contact", "/contact"],
] as const;

/** Case studies live under /projects but belong to Builds. */
const isActive = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`) || (href === "/builds" && pathname.startsWith("/projects/"));

export default function Nav() {
  const t = useTranslations("nav");
  const tc = useTranslations("common");
  const setTerminalOpen = useSceneStore((s) => s.setTerminalOpen);
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // a navigation closes the menu
  useEffect(() => setOpen(false), [pathname]);

  // phone menu: hold the page still, take Escape, and fold the links in
  useEffect(() => {
    if (!open) return;
    scrollBus.stop();
    const el = panel.current;
    const links = el?.querySelectorAll("[data-menu-link]");
    if (links?.length && !prefersReducedMotion()) {
      gsap.fromTo(links, { autoAlpha: 0, rotationX: -70, y: 24, transformPerspective: 900, transformOrigin: "50% 0%" }, { autoAlpha: 1, rotationX: 0, y: 0, duration: 0.7, ease: "expo.out", stagger: 0.05 });
    }
    el?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const button = toggle.current;
    return () => {
      window.removeEventListener("keydown", onKey);
      scrollBus.start();
      button?.focus({ preventScroll: true });
    };
  }, [open]);

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-all duration-500 ${scrolled || open ? "border-b border-line bg-obsidian/95 shadow-[0_20px_60px_-30px_rgb(0_0_0/0.9)] backdrop-blur-md" : "border-b border-transparent"}`}
      >
        <nav aria-label={t("primary")} className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            href="/"
            onClick={() => playCue("click")}
            className="flex items-center gap-3 font-mono text-xs tracking-[0.2em] uppercase"
            aria-current={pathname === "/" ? "page" : undefined}
          >
            <span className="grid size-8 place-items-center border border-neon/50 text-neon">AA</span>
            <span className="hidden text-ink xl:inline">{site.handle}</span>
          </Link>

          <ul className="hidden items-center gap-8 lg:flex">
            {NAV_LINKS.map(([key, href]) => {
              const active = isActive(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={() => playCue("click")}
                    onMouseEnter={() => playCue("hover")}
                    aria-current={active ? "page" : undefined}
                    className={`relative font-mono text-[11px] tracking-[0.16em] uppercase transition-colors ${active ? "text-neon" : "text-mute hover:text-ink"}`}
                  >
                    {t(key)}
                    <span className={`absolute -bottom-1.5 left-0 h-px bg-neon transition-all duration-500 ${active ? "w-full" : "w-0"}`} />
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center gap-3 sm:gap-4">
            <LanguageSwitcher compact />
            <DisplayPanel />
            <button
              type="button"
              onClick={() => setTerminalOpen(true)}
              className="flex h-8 items-center gap-2 border border-line px-3 font-mono text-[11px] tracking-[0.14em] text-ink uppercase transition-colors hover:border-neon hover:text-neon"
            >
              <SquareTerminal className="size-3.5" aria-hidden />
              <span className="hidden sm:inline">{t("terminal")}</span>
              <kbd className="hidden text-faint xl:inline">`</kbd>
            </button>
            <button
              ref={toggle}
              type="button"
              onClick={() => {
                playCue(open ? "close" : "open");
                setOpen((v) => !v);
              }}
              aria-expanded={open}
              aria-controls="site-menu"
              aria-label={open ? tc("close") : t("menu")}
              className="grid size-8 place-items-center border border-line text-ink transition-colors hover:border-neon hover:text-neon lg:hidden"
            >
              {open ? <X className="size-4" aria-hidden /> : <Menu className="size-4" aria-hidden />}
            </button>
          </div>
        </nav>
      </header>

      {/* a sibling of the header, not a child: the bar's backdrop blur would
          otherwise become the containing block of this fixed panel and
          squeeze it into the bar's 64px */}
      {open && (
        <div
          ref={panel}
          id="site-menu"
          className="fixed inset-x-0 top-16 bottom-0 z-[39] overflow-y-auto overscroll-contain border-t border-line bg-abyss px-5 pt-8 pb-12 sm:px-8 lg:hidden"
          data-lenis-prevent
        >
          <ul className="mx-auto flex max-w-7xl flex-col">
            {[["home", "/"] as const, ...NAV_LINKS].map(([key, href]) => {
              const active = href === "/" ? pathname === "/" : isActive(pathname, href);
              return (
                <li key={href} data-menu-link className="border-b border-line">
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => playCue("click")}
                    className={`flex items-baseline justify-between py-5 text-4xl font-semibold tracking-[-0.03em] transition-colors ${active ? "text-neon" : "text-ink hover:text-neon"}`}
                  >
                    {key === "home" ? site.handle : t(key)}
                    <span className="font-mono text-[11px] tracking-[0.16em] text-faint uppercase">{href === "/" ? "/" : href}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}
