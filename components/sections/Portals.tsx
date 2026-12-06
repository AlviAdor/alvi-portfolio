"use client";

import { ArrowUpRight, BookOpen, Boxes, FlaskConical, Mail, ShieldCheck, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ComponentType } from "react";
import TiltCard from "@/components/ui/TiltCard";
import { Link } from "@/i18n/navigation";
import { playCue } from "@/lib/audio";

const PORTALS: { key: "about" | "labs" | "research" | "builds" | "security" | "contact"; href: string; icon: ComponentType<{ className?: string }> }[] = [
  { key: "about", href: "/about", icon: UserRound },
  { key: "research", href: "/research", icon: BookOpen },
  { key: "builds", href: "/builds", icon: Boxes },
  { key: "labs", href: "/labs", icon: FlaskConical },
  { key: "security", href: "/security", icon: ShieldCheck },
  { key: "contact", href: "/contact", icon: Mail },
];

/** The end of the home page: one door into each of the site's pages. */
export default function Portals() {
  const t = useTranslations("portals");
  const tn = useTranslations("nav");
  return (
    <section aria-labelledby="portals-title" className="relative mx-auto max-w-7xl px-5 pt-16 pb-28 sm:px-8 md:pb-40">
      <h2 id="portals-title" data-reveal="mask" data-velocity className="max-w-4xl text-4xl leading-[1.02] font-semibold tracking-[-0.035em] text-balance sm:text-5xl">
        {t("title")}
      </h2>
      <ul className="mt-12 grid gap-4 [perspective:1600px] sm:grid-cols-2 lg:grid-cols-3">
        {PORTALS.map(({ key, href, icon: Icon }) => (
          <li key={key} data-reveal="flip">
            <TiltCard max={7} className="h-full">
              <Link
                href={href}
                onClick={() => playCue("click")}
                onMouseEnter={() => playCue("hover")}
                className="glass noise group flex h-full flex-col p-7 transition-colors hover:border-neon/40"
              >
                <span className="flex items-center justify-between">
                  <Icon className="size-5 text-neon" aria-hidden />
                  <ArrowUpRight className="size-4 text-faint transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-neon" aria-hidden />
                </span>
                <span className="mt-8 text-2xl font-semibold tracking-tight transition-colors group-hover:text-neon">{tn(key)}</span>
                <span className="mt-3 text-sm leading-relaxed text-mute">{t(key)}</span>
              </Link>
            </TiltCard>
          </li>
        ))}
      </ul>
    </section>
  );
}
