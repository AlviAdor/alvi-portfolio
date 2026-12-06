"use client";

import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import SectionHeading from "@/components/ui/SectionHeading";

const SkillGraph = dynamic(() => import("@/components/canvas/SkillGraph"), {
  ssr: false,
  loading: () => <div className="glass h-[520px] animate-pulse sm:h-[600px]" />,
});

const muted = (chunks: ReactNode) => <span className="text-mute">{chunks}</span>;

export default function Skills() {
  const t = useTranslations("skills");
  return (
    <section id="skills" className="relative mx-auto max-w-7xl px-5 py-28 sm:px-8 md:py-40">
      <SectionHeading
        index="08 / 09"
        eyebrow={t("eyebrow")}
        title={t.rich("title", { muted })}
        lede={t("lede")}
      />
      <div data-reveal>
        <SkillGraph />
      </div>
    </section>
  );
}
