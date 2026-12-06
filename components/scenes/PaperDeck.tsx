"use client";

import { Check, Copy, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import PaperBody, { useCopyBibtex } from "@/components/sections/PaperBody";
import { playCue } from "@/lib/audio";
import type { Paper } from "@/lib/types";
import { useScrollScene } from "@/lib/use-scroll-scene";

/*
 * Research: the papers as a stack of sheets. Scrolling lifts the top sheet
 * off the pile (it tips back and flies up past the viewer) and the next one
 * rises into its place; the BibTeX button turns the sheet over to its
 * citation. The index beside the stack jumps to a paper, and tabbing into a
 * sheet further down brings it to the top, so every link stays reachable from
 * the keyboard. Below the large breakpoint the index becomes a row of
 * numbers above the pile, and on phones a long summary scrolls inside its
 * sheet so the whole sheet stays on screen. Reduced motion gets `fallback`
 * (the card grid).
 */
export default function PaperDeck({ papers, fallback }: { papers: Paper[]; fallback: ReactNode }) {
  const t = useTranslations("research");
  const n = papers.length;
  const [active, setActive] = useState(0);
  const [flipped, setFlipped] = useState<number | null>(null);
  const activeRef = useRef(0);
  const onProgress = useCallback(
    (p: number) => {
      const next = Math.round(p * (n - 1));
      if (next === activeRef.current) return;
      activeRef.current = next;
      setActive(next);
      playCue("key");
    },
    [n],
  );
  const { track, scene, still, jumpTo } = useScrollScene(onProgress);

  // a sheet that leaves the top of the pile turns back to its front
  useEffect(() => setFlipped(null), [active]);

  const goTo = (i: number) => {
    playCue("click");
    jumpTo(i / (n - 1));
  };

  if (still || n < 2) return <>{fallback}</>;

  return (
    <div ref={track} className="relative" style={{ height: `${100 + (n - 1) * 65}svh` }}>
      <div className="sticky top-0 flex h-[100svh] items-center pt-20 pb-8">
        <div ref={scene} className="deck-scene grid w-full items-center gap-5 lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-12" style={{ "--n": n } as CSSProperties}>
          <nav aria-label={t("papersNav")} className="flex gap-1 lg:hidden">
            {papers.map((paper, i) => (
              <button
                key={paper.id}
                type="button"
                onClick={() => goTo(i)}
                aria-current={i === active ? "step" : undefined}
                aria-label={paper.title}
                className={`min-h-9 flex-1 border-b px-1 font-mono text-[10px] tracking-[0.18em] transition-colors ${i === active ? "border-neon text-neon" : "border-line text-faint hover:text-mute"}`}
              >
                R-{String(i + 1).padStart(2, "0")}
              </button>
            ))}
          </nav>
          <div className="deck mx-auto w-full max-w-3xl">
            {papers.map((paper, i) => (
              <Sheet
                key={paper.id}
                paper={paper}
                index={i}
                active={i === active}
                flipped={flipped === i}
                onFlip={(open) => {
                  playCue(open ? "open" : "close");
                  setFlipped(open ? i : null);
                }}
                onFocusInside={() => {
                  if (i !== active) jumpTo(i / (n - 1));
                }}
              />
            ))}
          </div>

          <nav aria-label={t("papersNav")} className="relative hidden lg:block">
            <span aria-hidden className="absolute top-0 bottom-0 left-0 w-px bg-line" />
            <span aria-hidden className="deck-progress absolute top-0 bottom-0 left-0 w-px bg-neon" />
            <ol>
              {papers.map((paper, i) => (
                <li key={paper.id}>
                  <button
                    type="button"
                    onClick={() => goTo(i)}
                    aria-current={i === active ? "step" : undefined}
                    className={`group block w-full py-3 pl-6 text-left transition-colors ${i === active ? "text-ink" : "text-faint hover:text-mute"}`}
                  >
                    <span className="flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] uppercase">
                      <span className={i === active ? "text-neon" : ""}>R-{String(i + 1).padStart(2, "0")}</span>· {t(`status.${paper.status === "in-progress" ? "inProgress" : paper.status}`)}
                    </span>
                    <span className="mt-1 line-clamp-2 block text-sm leading-snug">{paper.title}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      </div>
    </div>
  );
}

function Sheet({ paper, index, active, flipped, onFlip, onFocusInside }: { paper: Paper; index: number; active: boolean; flipped: boolean; onFlip: (open: boolean) => void; onFocusInside: () => void }) {
  const backId = useId();
  const t = useTranslations("research");
  const tc = useTranslations("common");
  const { copied, copy } = useCopyBibtex(paper.bibtex);
  // the pile is stacked by hand: each sheet underneath sits a little askew
  const skew = (((index * 7) % 5) - 2) * 0.55;

  return (
    <article
      aria-label={paper.title}
      data-active={active}
      onFocus={onFocusInside}
      className="deck-sheet"
      style={{ "--i": index, "--skew": `${skew}deg` } as CSSProperties}
    >
      <div className="deck-flip" data-flipped={flipped}>
        <div className="deck-face flex flex-col p-5 sm:p-9" inert={flipped}>
          <PaperBody paper={paper} index={index} bibOpen={flipped} onBib={onFlip} bibId={backId} compact />
        </div>
        <div id={backId} className="deck-face deck-back flex flex-col p-5 sm:p-9" inert={!flipped}>
          <p className="font-mono text-[10px] tracking-[0.18em] text-faint uppercase">R-{String(index + 1).padStart(2, "0")} · BibTeX</p>
          <pre data-lenis-prevent className="mt-5 min-h-0 flex-1 overflow-auto border border-line bg-abyss/70 p-5 font-mono text-[12px] leading-relaxed whitespace-pre text-ion-soft">
            {paper.bibtex}
          </pre>
          <div className="mt-6 flex items-center gap-5 font-mono text-[11px] tracking-[0.12em] uppercase">
            <button type="button" onClick={() => void copy()} className="inline-flex items-center gap-2 text-neon hover:text-ink">
              {copied ? <Check className="size-3.5 text-signal" aria-hidden /> : <Copy className="size-3.5" aria-hidden />} {copied ? tc("copied") : tc("copy")}
            </button>
            <button type="button" onClick={() => onFlip(false)} className="ml-auto inline-flex items-center gap-2 text-mute hover:text-neon">
              <Undo2 className="size-3.5" aria-hidden /> {t("back")}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
