"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowDown, ArrowDownRight, ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Link } from "@/i18n/navigation";
import { localeNames, localeTags, locales } from "@/i18n/routing";
import { playCue } from "@/lib/audio";
import { prefersReducedMotion } from "@/lib/device";
import { chapterStarts, evidenceChapters, figureText, proofChapters, proofLength, type EvidenceChapter, type ProofFigure, type ProofLayout } from "@/lib/proof";
import { scrollBus } from "@/lib/scroll";
import { site } from "@/lib/site";
import { useSceneStore } from "@/lib/store";

gsap.registerPlugin(ScrollTrigger);

/*
 * The proof sequence, between the hero and About. The stage pins (CSS sticky)
 * and the visitor's scroll drives one GSAP timeline through it: each chapter
 * wipes in, punches out of a detail of a real artefact, holds on the figure
 * that artefact proves, then the camera flies through it into the next one.
 * Scrolling back runs the whole thing in reverse. On top of the scroll:
 * scroll speed shears the frame, the cursor gives the layers depth, and the
 * chapter rail jumps to any chapter.
 *
 * With reduced motion (OS setting or the site's own toggle) nothing pins and
 * nothing is scrubbed: the stage shows one chapter at a time, stepped by
 * hand. That still mode is also what the server renders.
 */

/* Artefact placement. Phones: a band across the top. From md up: per-chapter. */
const PLATE: Record<ProofLayout, string> = {
  right: "inset-x-0 top-0 h-[56%] md:inset-y-0 md:right-0 md:left-auto md:h-auto md:w-[62%]",
  left: "inset-x-0 top-0 h-[56%] md:inset-y-0 md:right-auto md:left-0 md:h-auto md:w-[62%]",
  top: "inset-x-0 top-0 h-[50%] md:h-[58%]",
  tall: "inset-x-0 top-0 h-[56%] md:inset-y-0 md:right-[7%] md:left-auto md:h-auto md:w-[34%]",
};
const COPY: Record<ProofLayout, string> = {
  right: "md:right-auto md:max-w-[46%]",
  left: "md:left-auto md:max-w-[46%] md:text-right",
  top: "md:max-w-[78%]",
  tall: "md:right-auto md:max-w-[56%]",
};
/* Lines quoted from the artefact take the free corner above the figure (wide stage only). */
const READOUT: Record<ProofLayout, string> = {
  right: "left-[4.4cqw]",
  left: "right-[4.4cqw] text-right",
  top: "left-[4.4cqw]",
  tall: "left-[4.4cqw]",
};
/* The side each plate is uncovered from, so consecutive chapters wipe in from opposite sides. */
const WIPE_FROM: Record<ProofLayout, string> = {
  right: "inset(0% 0% 0% 100%)",
  left: "inset(0% 100% 0% 0%)",
  top: "inset(0% 0% 100% 0%)",
  tall: "inset(100% 0% 0% 0%)",
};
const COPY_BASE = "absolute inset-x-0 bottom-0 p-[6cqw] md:p-[4.4cqw]";
const KICKER = "font-mono text-[clamp(0.62rem,1.05cqw,0.72rem)] tracking-[0.22em] text-neon uppercase";

/** How far (px) each layer travels with the cursor: the artefact away from it, the copy towards it. */
const DEPTH = { plate: -14, copy: 7, readout: 12 } as const;

/** Display line split per word, each behind its own mask (word-level keeps Bengali shaping intact). */
function Slam({ text, className = "" }: { text: string; className?: string }) {
  const words = text.split(" ");
  return (
    <span className={`block ${className}`}>
      {words.map((word, i) => (
        <Fragment key={i}>
          <span className="proof-mask">
            <span data-word className="inline-block will-change-transform">
              {word}
            </span>
          </span>
          {i < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </span>
  );
}

/** The figure a chapter is built around; the digits count with the scroll. */
function Figure({ figure }: { figure: ProofFigure }) {
  return (
    <p className="proof-figure" data-long={figureText(figure).length > 4 ? "" : undefined}>
      <span className="proof-mask">
        <span data-word className="inline-block will-change-transform">
          {figure.prefix}
          {figure.prefix ? figure.value : <span data-count={figure.value}>{figure.value}</span>}
          {figure.suffix}
        </span>
      </span>
    </p>
  );
}

/** Contact strip of every artefact in the sequence; opens and closes it. */
function Strip({ eager }: { eager: boolean }) {
  return (
    <ul className="absolute inset-x-[6cqw] top-[6cqw] grid grid-cols-5 gap-[1.6cqw] md:inset-x-[4.4cqw] md:top-[4.4cqw] md:gap-[1.2cqw]">
      {evidenceChapters.map((evidence) => (
        <li key={evidence.id} data-thumb className="relative aspect-square overflow-hidden bg-panel md:aspect-[5/4]">
          <Image
            src={evidence.shot.src}
            alt=""
            fill
            sizes="(min-width: 768px) 240px, 20vw"
            loading={eager ? "eager" : "lazy"}
            draggable={false}
            className={`object-cover ${evidence.plot ? "proof-plot" : ""}`}
            style={{ objectPosition: `${evidence.detail[0] * 100}% ${evidence.detail[1] * 100}%` }}
          />
        </li>
      ))}
    </ul>
  );
}

function Artefact({ chapter, eager }: { chapter: EvidenceChapter; eager: boolean }) {
  const { shot } = chapter;
  const vars = {
    "--ar": (shot.width / shot.height).toFixed(4),
    "--fx": chapter.focus[0],
    "--fy": chapter.focus[1],
    "--ox": `${chapter.detail[0] * 100}%`,
    "--oy": `${chapter.detail[1] * 100}%`,
    "--rest": chapter.rest,
  } as CSSProperties;
  return (
    <div data-depth={DEPTH.plate} className="absolute inset-0">
      <div data-plate className={`absolute overflow-hidden ${PLATE[chapter.layout]}`}>
        <div className={`proof-plate absolute ${chapter.plot ? "inset-[3.5cqw]" : "inset-0"}`}>
          <div data-zoom data-fit={chapter.fit} className="proof-canvas" style={vars}>
            <Image
              src={shot.src}
              alt=""
              fill
              sizes="(min-width: 768px) 1600px, 100vw"
              loading={eager ? "eager" : "lazy"}
              draggable={false}
              className={chapter.plot ? "proof-plot" : undefined}
            />
            <span data-ring className="proof-ring" style={{ left: `${chapter.detail[0] * 100}%`, top: `${chapter.detail[1] * 100}%` }} />
          </div>
        </div>
        <div className="proof-scrim absolute inset-0" data-side={chapter.layout} />
      </div>
    </div>
  );
}

interface Layer {
  x: (value: number) => void;
  y: (value: number) => void;
  depth: number;
}

export default function Proof() {
  const t = useTranslations("proof");
  const tc = useTranslations("common");
  const reducedPref = useSceneStore((s) => s.reducedMotion);

  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const trigger = useRef<ScrollTrigger | null>(null);
  const layers = useRef<Layer[]>([]);
  const shown = useRef(0);

  const [still, setStill] = useState(true);
  const [eager, setEager] = useState(false);
  const [active, setActive] = useState(0);

  // fetch the artefacts shortly before the sequence scrolls in, never in competition with the hero
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let idle = 0;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        idle = window.setTimeout(() => setEager(true), 400);
      },
      { rootMargin: "120% 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearTimeout(idle);
    };
  }, []);

  useEffect(() => {
    const el = root.current;
    const trackEl = track.current;
    if (!el || !trackEl) return;
    if (prefersReducedMotion()) {
      setStill(true);
      return;
    }
    setStill(false);

    let settle = 0;
    const ctx = gsap.context(() => {
      const shots = gsap.utils.toArray<HTMLElement>("[data-shot]");
      const fills = gsap.utils.toArray<HTMLElement>("[data-fill]");
      const cam = el.querySelector<HTMLElement>("[data-cam]");
      const sweep = el.querySelector<HTMLElement>("[data-sweep]");
      if (shots[0]) gsap.set(shots[0], { autoAlpha: 1 });

      const tl = gsap.timeline({
        defaults: { ease: "expo.out" },
        onUpdate: () => {
          const time = tl.time();
          let index = 0;
          for (let i = 0; i < chapterStarts.length; i++) if (time >= (chapterStarts[i] ?? 0) - 0.01) index = i;
          if (index !== shown.current) {
            shown.current = index;
            setActive(index);
            playCue("key");
          }
        },
      });

      proofChapters.forEach((chapter, i) => {
        const shot = shots[i];
        const fill = fills[i];
        if (!shot) return;
        const at = chapterStarts[i] ?? 0;
        /** A point inside this chapter, as a fraction of its length. */
        const u = (fraction: number) => fraction * chapter.length;
        const last = i === proofChapters.length - 1;

        if (i > 0) {
          tl.set(shot, { autoAlpha: 1 }, at);
          // every cut lands with a camera kick and a light sweep, never a full-frame flash
          if (cam) tl.fromTo(cam, { scale: 1.05 }, { scale: 1, duration: u(0.24) }, at);
          if (sweep) {
            tl.fromTo(sweep, { xPercent: -100, autoAlpha: 1 }, { xPercent: 0, duration: u(0.16), ease: "power3.out" }, at);
            tl.to(sweep, { autoAlpha: 0, duration: u(0.06), ease: "none" }, at + u(0.15));
          }
        }

        const plate = shot.querySelector<HTMLElement>("[data-plate]");
        const zoom = shot.querySelector<HTMLElement>("[data-zoom]");
        const ring = shot.querySelector<HTMLElement>("[data-ring]");
        if (chapter.kind === "evidence" && plate && zoom) {
          // out of the detail, back to the artefact, then a slow push while the chapter holds
          tl.fromTo(plate, { clipPath: WIPE_FROM[chapter.layout] }, { clipPath: "inset(0% 0% 0% 0%)", duration: u(0.16), ease: "power4.out" }, at);
          tl.fromTo(zoom, { scale: chapter.rest * 2.4 }, { scale: chapter.rest, duration: u(0.3) }, at);
          tl.to(zoom, { scale: chapter.rest * 1.08, duration: u(0.54), ease: "none" }, at + u(0.3));
          if (ring) tl.fromTo(ring, { autoAlpha: 0, scale: 2.4 / chapter.rest }, { autoAlpha: 1, scale: 1 / chapter.rest, duration: u(0.2), ease: "back.out(2)" }, at + u(0.14));
        }

        // the opening chapter is already composed when the stage arrives; the rest build in
        if (i > 0) {
          const words = shot.querySelectorAll("[data-word]");
          if (words.length) tl.fromTo(words, { yPercent: 118 }, { yPercent: 0, duration: u(0.22), stagger: u(0.02) }, at + u(0.04));
          const thumbs = shot.querySelectorAll("[data-thumb]");
          if (thumbs.length) tl.fromTo(thumbs, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: u(0.2), stagger: u(0.03) }, at + u(0.12));
          shot.querySelectorAll<HTMLElement>("[data-count]").forEach((node) => {
            tl.fromTo(node, { textContent: 0 }, { textContent: Number(node.dataset.count), duration: u(0.3), ease: "power3.out", snap: { textContent: 1 } }, at + u(0.04));
          });
          const meta = shot.querySelectorAll("[data-meta]");
          if (meta.length) tl.fromTo(meta, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: u(0.18), stagger: u(0.03) }, at + u(0.12));
        }

        if (chapter.kind === "languages") {
          // the six endonyms hard-cut through as the visitor scrolls; the last one holds
          const names = shot.querySelectorAll<HTMLElement>("[data-lang]");
          const step = u(0.66) / names.length;
          names.forEach((name, n) => {
            const on = at + u(0.12) + n * step;
            tl.set(name, { autoAlpha: 1 }, on);
            tl.fromTo(name, { scale: 1.14 }, { scale: 1, duration: step * 0.8 }, on);
            if (n < names.length - 1) tl.set(name, { autoAlpha: 0 }, on + step);
          });
        }

        if (fill) tl.fromTo(fill, { scaleX: 0 }, { scaleX: 1, duration: chapter.length, ease: "none" }, at);

        // fly through the frame into the next chapter
        if (!last) {
          const exit = at + u(0.84);
          if (chapter.kind === "evidence" && zoom) tl.to(zoom, { scale: chapter.rest * 3.6, duration: u(0.16), ease: "power2.in" }, exit);
          tl.to(shot, { autoAlpha: 0, scale: 1.12, duration: u(0.16), ease: "power2.in" }, exit);
        }
      });

      // scroll speed shears the frame; it settles back as soon as the scroll goes quiet
      const shear = cam ? gsap.quickTo(cam, "skewY", { duration: 0.45, ease: "power3.out" }) : null;
      trigger.current = ScrollTrigger.create({
        trigger: trackEl,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.5,
        animation: tl,
        onUpdate: (self) => {
          shear?.(gsap.utils.clamp(-2.5, 2.5, self.getVelocity() / -1400));
          // smooth scrolling never reports a native scroll end, so settle on the first quiet moment
          window.clearTimeout(settle);
          settle = window.setTimeout(() => shear?.(0), 120);
        },
      });

      layers.current = gsap.utils.toArray<HTMLElement>("[data-depth]").map((node) => ({
        x: gsap.quickTo(node, "x", { duration: 0.9, ease: "power3.out" }),
        y: gsap.quickTo(node, "y", { duration: 0.9, ease: "power3.out" }),
        depth: Number(node.dataset.depth),
      }));
    }, el);

    return () => {
      window.clearTimeout(settle);
      trigger.current = null;
      layers.current = [];
      ctx.revert();
      el.querySelectorAll<HTMLElement>("[data-count]").forEach((node) => {
        node.textContent = node.dataset.count ?? "";
      });
    };
  }, [reducedPref]);

  // the track only gets its scroll length once the client takes over: re-measure every trigger below it
  useEffect(() => {
    if (!still) ScrollTrigger.refresh();
  }, [still]);

  const onPointer = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || !layers.current.length) return;
    const r = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
    for (const layer of layers.current) {
      layer.x(nx * layer.depth);
      layer.y(ny * layer.depth * 0.6);
    }
  }, []);
  const onLeave = useCallback(() => {
    for (const layer of layers.current) {
      layer.x(0);
      layer.y(0);
    }
  }, []);

  const jump = useCallback((index: number) => {
    const target = Math.max(0, Math.min(proofChapters.length - 1, index));
    playCue("click");
    const st = trigger.current;
    if (!st) {
      setActive(target);
      return;
    }
    // land on the hold of the chapter, past its build-in, where the figure is fully in
    const into = target === 0 ? 0 : (proofChapters[target]?.length ?? 0) * 0.5;
    const progress = ((chapterStarts[target] ?? 0) + into) / proofLength;
    scrollBus.to(st.start + progress * (st.end - st.start), 0);
  }, []);

  const total = proofChapters.length;
  const current = proofChapters[active] ?? proofChapters[0];
  const titleOf = (i: number): string => {
    const chapter = proofChapters[i];
    if (!chapter) return "";
    if (chapter.kind === "hook") return t("hookA");
    if (chapter.kind === "end") return t("endA");
    return `${figureText(chapter.figure)} ${t(`claims.${chapter.id}`)}`;
  };
  const toBuilds = (e: MouseEvent) => {
    e.preventDefault();
    playCue("click");
    scrollBus.to("#builds");
  };
  const control =
    "inline-flex shrink-0 items-center gap-2 border border-line px-3 py-2 font-mono text-[10px] tracking-[0.14em] text-ink uppercase transition-colors hover:border-neon hover:text-neon disabled:opacity-40";
  const link =
    "inline-flex w-fit max-w-full items-center gap-2 font-mono text-[11px] tracking-[0.14em] whitespace-nowrap text-ink uppercase transition-colors hover:text-neon";

  return (
    <section id="proof" ref={root} aria-labelledby="proof-title" data-proof-still={still ? "" : undefined} className="relative">
      <div ref={track} className="proof-track relative" style={{ "--track": `${proofLength}svh` } as CSSProperties}>
        <div className={`flex flex-col justify-center px-5 sm:px-8 ${still ? "relative py-10" : "sticky top-0 h-[100svh] pt-16 pb-4"}`}>
          <div className="proof-frame">
            <div className="mb-3 flex flex-col gap-2 md:flex-row md:items-center md:justify-between md:gap-6">
              <h2 id="proof-title" className="eyebrow">
                {t("label")}
              </h2>
              {current?.kind === "evidence" ? (
                <Link href={`/projects/${current.slug}`} aria-label={t("openCase", { title: current.title })} className={link}>
                  {current.title} <ArrowUpRight className="size-3.5" aria-hidden />
                </Link>
              ) : (
                <a href="#builds" onClick={toBuilds} className={link}>
                  {t("cta")} <ArrowDownRight className="size-3.5" aria-hidden />
                </a>
              )}
            </div>

            {/* The moving picture is decorative: the same facts are in the list below it for assistive tech. */}
            <div aria-hidden onPointerMove={onPointer} onPointerLeave={onLeave} className="proof-stage @container relative overflow-hidden border border-line bg-abyss select-none">
              <div className="blueprint absolute inset-0 opacity-50" />
              <div data-cam className="absolute inset-0 will-change-transform">
                {proofChapters.map((chapter, i) => (
                  <div key={chapter.id} data-shot data-active={active === i} className="proof-shot absolute inset-0">
                    {chapter.kind === "hook" && (
                      <>
                        <Strip eager={eager} />
                        <div data-depth={DEPTH.copy} className="absolute inset-0">
                          <div className={`${COPY_BASE} flex flex-col justify-end`}>
                            <p className="proof-claim">
                              <Slam text={t("hookA")} />
                              <Slam text={t("hookB")} className="text-neon" />
                            </p>
                            {!still && (
                              <p className="mt-[3cqw] flex items-center gap-2 font-mono text-[clamp(0.66rem,1.15cqw,0.8rem)] tracking-[0.16em] text-mute uppercase">
                                <ArrowDown className="proof-nudge size-[1.2em]" /> {t("hint")}
                              </p>
                            )}
                          </div>
                        </div>
                      </>
                    )}

                    {chapter.kind === "evidence" && (
                      <>
                        <Artefact chapter={chapter} eager={eager} />
                        {chapter.readout && (
                          <div data-depth={DEPTH.readout} className="absolute inset-0 hidden md:block">
                            <pre data-meta className={`proof-readout absolute top-[4.4cqw] ${READOUT[chapter.layout]}`}>
                              {chapter.readout.join("\n")}
                            </pre>
                          </div>
                        )}
                        <div data-depth={DEPTH.copy} className="absolute inset-0">
                          <div className={`${COPY_BASE} ${COPY[chapter.layout]}`}>
                            <p data-meta className={KICKER}>
                              {chapter.title}
                            </p>
                            <Figure figure={chapter.figure} />
                            <p data-meta className="proof-line">
                              {t(`claims.${chapter.id}`)}
                            </p>
                          </div>
                        </div>
                      </>
                    )}

                    {chapter.kind === "languages" && (
                      <>
                        <div data-depth={DEPTH.plate} className="absolute inset-0">
                          <div className={`absolute flex items-center justify-center md:justify-end md:pr-[4.4cqw] ${PLATE.right}`}>
                            <p className="proof-langs">
                              {locales.map((locale) => (
                                <span key={locale} data-lang lang={localeTags[locale]}>
                                  {localeNames[locale]}
                                </span>
                              ))}
                            </p>
                          </div>
                        </div>
                        <div data-depth={DEPTH.copy} className="absolute inset-0">
                          <div className={`${COPY_BASE} ${COPY.right}`}>
                            <p data-meta className={KICKER}>
                              {locales.join(" · ")}
                            </p>
                            <Figure figure={chapter.figure} />
                            <p data-meta className="proof-line">
                              {t(`claims.${chapter.id}`)}
                            </p>
                          </div>
                        </div>
                      </>
                    )}

                    {chapter.kind === "end" && (
                      <>
                        <Strip eager={eager} />
                        <div data-depth={DEPTH.copy} className="absolute inset-0">
                          <div className={`${COPY_BASE} flex flex-col justify-end`}>
                            <p className="proof-claim">
                              <Slam text={t("endA")} />
                              <Slam text={t("endB")} className="text-neon" />
                            </p>
                            <p data-meta className="mt-[3.2cqw] flex items-center gap-3 font-mono text-[clamp(0.62rem,1.15cqw,0.78rem)] tracking-[0.2em] text-ink uppercase">
                              <span className="grid size-[2.6em] place-items-center border border-neon/50 text-neon">AA</span>
                              {site.handle}
                            </p>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
              <div data-sweep className="proof-sweep" />
              <div className="hud-corners pointer-events-none absolute inset-2 opacity-70 sm:inset-3" />
            </div>

            <div className="mt-1 flex items-center gap-3 sm:gap-4">
              {still && (
                <>
                  <button type="button" onClick={() => jump(active - 1)} disabled={active === 0} className={control}>
                    {tc("previous")}
                  </button>
                  <button type="button" onClick={() => jump(active + 1)} disabled={active === total - 1} className={control}>
                    {tc("next")}
                  </button>
                </>
              )}
              <ol className="flex flex-1 items-center gap-1.5">
                {proofChapters.map((chapter, i) => (
                  <li key={chapter.id} style={{ flexGrow: chapter.length }} className="basis-0" data-state={i < active ? "done" : i === active ? "active" : "todo"}>
                    <button
                      type="button"
                      onClick={() => jump(i)}
                      aria-label={t("chapter", { n: i + 1, total, title: titleOf(i) })}
                      aria-current={active === i ? "step" : undefined}
                      className="group block w-full py-4"
                    >
                      <span className="relative block h-0.5 overflow-hidden bg-white/12 transition-[background-color,height] group-hover:bg-white/30">
                        <span data-fill className="proof-fill absolute inset-0 origin-left bg-neon" />
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>

      <ol className="sr-only">
        {proofChapters.map((chapter, i) => (
          <li key={chapter.id}>
            {titleOf(i)}
            {chapter.kind === "hook" ? ` ${t("hookB")}` : chapter.kind === "end" ? ` ${t("endB")}` : chapter.kind === "evidence" ? ` (${chapter.title})` : ""}
          </li>
        ))}
      </ol>
    </section>
  );
}
