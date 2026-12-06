"use client";

import { Download } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useId, useState } from "react";
import PaperDeck from "@/components/scenes/PaperDeck";
import PaperBody from "@/components/sections/PaperBody";
import SectionHeading from "@/components/ui/SectionHeading";
import TiltCard from "@/components/ui/TiltCard";
import { site } from "@/lib/site";
import type { Paper, ResearchData } from "@/lib/types";

function PaperCard({ paper, index }: { paper: Paper; index: number }) {
  const [showBib, setShowBib] = useState(false);
  const bibId = useId();

  return (
    <TiltCard max={4} className="h-full">
      <article className="glass noise flex h-full flex-col p-7 sm:p-9">
        <PaperBody paper={paper} index={index} bibOpen={showBib} onBib={setShowBib} bibId={bibId} />

        <AnimatePresence initial={false}>
          {showBib && (
            <motion.pre
              id={bibId}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              data-lenis-prevent
              className="mt-5 overflow-auto border border-line bg-abyss/60 p-4 font-mono text-[11px] leading-relaxed whitespace-pre text-ion-soft"
            >
              {paper.bibtex}
            </motion.pre>
          )}
        </AnimatePresence>
      </article>
    </TiltCard>
  );
}

export default function Research({ data }: { data: ResearchData }) {
  const synced = new Date(data.fetchedAt);
  const via = [data.sources.datacite && "DataCite (ResearchGate DOIs)", data.sources.openalex && "OpenAlex"].filter(Boolean).join(" + ");

  return (
    <section id="research" className="relative mx-auto max-w-7xl px-5 py-28 sm:px-8 md:py-40">
      <SectionHeading
        as="h1"
        index="04 / 09"
        eyebrow="Research breakthroughs"
        title={
          <>
            Lightweight models, <span className="text-mute">honest evaluation.</span>
          </>
        }
        lede="Efficient facial-emotion recognition, medical imaging and network-security ML. Records sync automatically from the DOI registry that ResearchGate publishes to, with citation counts and open-access PDFs from OpenAlex."
        aside={
          <div className="flex flex-col items-start gap-3 font-mono text-[11px] md:items-end">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/api/research?format=bib" className="inline-flex items-center gap-2 border border-line px-4 py-2.5 tracking-[0.14em] text-ink uppercase transition-colors hover:border-neon hover:text-neon">
              <Download className="size-3.5" /> All citations (.bib)
            </a>
            <a href={site.researchgate} target="_blank" rel="noopener noreferrer" className="tracking-[0.14em] text-mute uppercase hover:text-neon">
              ResearchGate profile ↗
            </a>
          </div>
        }
      />

      <PaperDeck
        papers={data.papers}
        fallback={
          <div className="grid gap-6 [perspective:1600px] lg:grid-cols-2">
            {data.papers.map((p, i) => (
              <div key={p.id} data-reveal="flip" className={i === 0 ? "lg:col-span-2" : ""}>
                <PaperCard paper={p} index={i} />
              </div>
            ))}
          </div>
        }
      />

      <p className="mt-8 flex items-center gap-2 font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
        <span className={`size-1.5 rounded-full ${data.error ? "bg-flare" : "bg-signal"}`} />
        {data.error ?? `Synced via ${via || "curated records"}`} ·{" "}
        <time dateTime={data.fetchedAt}>{synced.toISOString().slice(0, 16).replace("T", " ")} UTC</time>
      </p>
    </section>
  );
}
