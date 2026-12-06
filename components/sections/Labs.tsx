"use client";

import { Cpu, ShieldHalf, Terminal } from "lucide-react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import LabRack from "@/components/scenes/LabRack";
import SectionHeading from "@/components/ui/SectionHeading";

const FirewallLab = dynamic(() => import("@/components/labs/FirewallLab"), { ssr: false, loading: () => <LabSkeleton /> });
const FerLab = dynamic(() => import("@/components/labs/FerLab"), { ssr: false, loading: () => <LabSkeleton /> });
const HeadersLab = dynamic(() => import("@/components/labs/HeadersLab"), { ssr: false, loading: () => <LabSkeleton /> });

function LabSkeleton() {
  return <div className="h-64 animate-pulse rounded bg-white/[0.02]" />;
}

type Tab = "firewall" | "fer" | "headers";
const TABS: { id: Tab; icon: ReactNode }[] = [
  { id: "firewall", icon: <ShieldHalf className="size-5" /> },
  { id: "fer", icon: <Cpu className="size-5" /> },
  { id: "headers", icon: <Terminal className="size-5" /> },
];

export default function Labs() {
  const t = useTranslations("labs");
  const [tab, setTab] = useState<Tab>("firewall");

  return (
    <section id="labs" className="relative mx-auto max-w-7xl px-5 py-28 sm:px-8 md:py-40">
      <SectionHeading
        as="h1"
        index={t("index")}
        eyebrow={t("eyebrow")}
        title={
          <>
            {t("title")} <span className="text-mute">{t("titleMuted")}</span>
          </>
        }
        lede={t("lede")}
      />

      <LabRack units={TABS.map(({ id, icon }) => ({ id, icon, label: t(`tabs.${id}`) }))} active={tab} onSelect={setTab} label={t("eyebrow")}>
        <h3 className="mb-6 text-2xl font-semibold tracking-tight">{t(`${tab}.title`)}</h3>
        {tab === "firewall" && <FirewallLab />}
        {tab === "fer" && <FerLab />}
        {tab === "headers" && <HeadersLab />}
      </LabRack>
    </section>
  );
}
