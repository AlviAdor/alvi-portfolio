"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight, Pause, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { Link } from "@/i18n/navigation";
import { localeNames, localeTags, locales } from "@/i18n/routing";
import { playCue } from "@/lib/audio";
import { prefersReducedMotion } from "@/lib/device";
import { evidenceChapters, figureText, type ProofFigure } from "@/lib/proof";
import { scrollBus } from "@/lib/scroll";
import { site } from "@/lib/site";
import { useSceneStore } from "@/lib/store";

gsap.registerPlugin(ScrollTrigger);

/*
 * The proof, cut like a product film. The pinned stage is a timeline the
 * scroll scrubs (or the play button runs at film speed, about 16 seconds):
 *
 *   the artefacts stacked into one slab → the slab explodes into its layers
 *   → a motion-blurred dive into each layer in turn, where one figure is
 *     called out with a leader line to the exact detail it was read from
 *   → a pull back to the stack, which snaps shut over the wordmark.
 *
 * Every figure and detail point comes from lib/proof.ts, read off the
 * artefact or its case study. A close-up turns about its detail point, so
 * whatever the camera does that point stays where the callout's leader line
 * ends. Reduced motion (and the server) get the still version: the same
 * callouts as a grid.
 */

type Pose = { rx: number; ry: number; rz: number; s: number };
type Cut = "dive" | "whipL" | "whipU" | "spin";
/** Where the detail lands (a) and the callout's top-left corner (c), as fractions of the stage; zoom sizes the artefact. */
interface Frame {
  a: [number, number];
  c: [number, number];
  zoom: number;
}
interface Direction {
  cut: Cut;
  wide: Frame;
  tall: Frame;
  from: Pose;
  to: Pose;
}

/** Art direction for each close-up, on a wide stage and on a tall (phone) one. */
const DIRECTION: Record<string, Direction> = {
  scan: { cut: "dive", wide: { a: [0.63, 0.5], c: [0.07, 0.3], zoom: 1.45 }, tall: { a: [0.56, 0.68], c: [0.07, 0.12], zoom: 2.1 }, from: { rx: 14, ry: -26, rz: -3, s: 1 }, to: { rx: 9, ry: -17, rz: -1.5, s: 1.09 } },
  train: { cut: "whipL", wide: { a: [0.72, 0.42], c: [0.07, 0.08], zoom: 1.1 }, tall: { a: [0.66, 0.46], c: [0.07, 0.12], zoom: 2.4 }, from: { rx: 8, ry: -24, rz: 2, s: 1 }, to: { rx: 4, ry: -15, rz: 1, s: 1.08 } },
  measure: { cut: "whipU", wide: { a: [0.62, 0.58], c: [0.07, 0.56], zoom: 0.72 }, tall: { a: [0.5, 0.4], c: [0.07, 0.66], zoom: 1.45 }, from: { rx: 18, ry: -13, rz: 4, s: 1 }, to: { rx: 11, ry: -6, rz: 2, s: 1.1 } },
  encrypt: { cut: "spin", wide: { a: [0.6, 0.3], c: [0.07, 0.5], zoom: 0.78 }, tall: { a: [0.3, 0.6], c: [0.08, 0.12], zoom: 1.55 }, from: { rx: 10, ry: 24, rz: -4, s: 1.18 }, to: { rx: 5, ry: 15, rz: -2, s: 1.28 } },
  game: { cut: "whipL", wide: { a: [0.63, 0.47], c: [0.07, 0.28], zoom: 1.3 }, tall: { a: [0.56, 0.74], c: [0.07, 0.12], zoom: 1.95 }, from: { rx: -12, ry: -21, rz: 3, s: 1.14 }, to: { rx: -6, ry: -12, rz: 1, s: 1.24 } },
  languages: { cut: "whipU", wide: { a: [0.57, 0.52], c: [0.07, 0.36], zoom: 0.82 }, tall: { a: [0.5, 0.4], c: [0.07, 0.66], zoom: 0.86 }, from: { rx: 20, ry: -16, rz: -6, s: 0.94 }, to: { rx: 13, ry: -8, rz: -3, s: 1.02 } },
};

interface Shot {
  id: string;
  /** Case study the artefact comes from; its title is messages → projects.<slug>.title. */
  slug: string | null;
  src: string | null;
  ar: number;
  detail: [number, number];
  plot: boolean;
  figure: ProofFigure;
  readout?: string[];
}

const SHOTS: Shot[] = [
  ...evidenceChapters.map((c) => ({ id: c.id, slug: c.slug, src: c.shot.src, ar: c.shot.width / c.shot.height, detail: c.detail, plot: c.plot, figure: c.figure, readout: c.readout })),
  { id: "languages", slug: null, src: null, ar: 1.6, detail: [0.5, 0.5], plot: false, figure: { value: locales.length } },
];

// timeline, in seconds of film
const FIRST = 4; // the first close-up
const STEP = 1.65; // each close-up
const BACK = FIRST + SHOTS.length * STEP; // the pull back to the stack
const END = BACK + 2.3;
const SCROLL_PER_SECOND = 38; // svh of scrolling per second of film
const BLUR = "blur(26px) brightness(1.6)";
const SHARP = "blur(0px) brightness(1)";

/** Start of each chapter: the opening, one per close-up, the ending. */
const CHAPTERS = [0, ...SHOTS.map((_, i) => FIRST + i * STEP), BACK];

const ENTER: Record<Cut, gsap.TweenVars> = {
  dive: { scale: 2.6 },
  whipL: { xPercent: 55, scaleX: 1.3 },
  whipU: { yPercent: 55, scaleY: 1.3 },
  spin: { rotation: 24, scale: 1.5 },
};
const EXIT: Record<Cut | "pull", gsap.TweenVars> = {
  dive: { scale: 3.2 },
  whipL: { xPercent: -55, scaleX: 1.3 },
  whipU: { yPercent: -55, scaleY: 1.3 },
  spin: { rotation: -24, scale: 1.5 },
  pull: { scale: 0.42 },
};

/** Leader lines run from the callout's underline to the detail; drawn in stage pixels whenever the stage resizes. */
function drawLeads(stage: HTMLElement) {
  const W = stage.clientWidth;
  const H = stage.clientHeight;
  if (!W || !H) return;
  const tall = W < H;
  stage.querySelectorAll<HTMLElement>("[data-shot]").forEach((shot) => {
    const direction = DIRECTION[shot.dataset.shot ?? ""];
    const block = shot.querySelector<HTMLElement>("[data-callout]");
    const svg = shot.querySelector("svg");
    const lead = svg?.querySelector("[data-lead]");
    if (!direction || !block || !svg || !lead) return;
    const frame = tall ? direction.tall : direction.wide;
    const mx = frame.a[0] * W;
    const my = frame.a[1] * H;
    const left = block.offsetLeft;
    const right = left + block.offsetWidth;
    // a rule over the callout when the detail is above it, under it otherwise, so the line never crosses the text
    const overline = block.offsetTop - 12;
    const y = my < overline ? overline : block.offsetTop + block.offsetHeight + 10;
    const dy = Math.abs(my - y);
    // along the rule, then a 45° run to the detail (steeper when the rule would have to double back)
    const x =
      mx > (left + right) / 2
        ? mx > right + 14
          ? Math.max(right + 14, mx - dy)
          : Math.min(mx, Math.max(left + 24, mx - dy))
        : mx < left - 14
          ? Math.min(left - 14, mx + dy)
          : Math.max(mx, Math.min(right - 24, mx + dy));
    const d = mx > (left + right) / 2 ? `M${left} ${y} H${x} L${mx} ${my}` : `M${right} ${y} H${x} L${mx} ${my}`;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    lead.setAttribute("d", d);
    svg.querySelectorAll("[data-mark]").forEach((c) => {
      c.setAttribute("cx", String(mx));
      c.setAttribute("cy", String(my));
    });
  });
}

function Figure({ figure }: { figure: ProofFigure }) {
  return (
    <>
      {figure.prefix}
      <span data-count={figure.value}>{figure.value}</span>
      {figure.suffix}
    </>
  );
}

function Languages() {
  return (
    <div className="@container grid h-full grid-cols-3 grid-rows-2">
      {locales.map((locale) => (
        <span key={locale} lang={localeTags[locale]} className="grid place-items-center border-line text-[5.4cqw] font-semibold tracking-tight [&:not(:nth-child(3n))]:border-r [&:nth-child(-n+3)]:border-b">
          {localeNames[locale]}
        </span>
      ))}
    </div>
  );
}

export default function Hypermotion() {
  const t = useTranslations("proof");
  const tp = useTranslations("projects");
  const reducedPref = useSceneStore((s) => s.reducedMotion);

  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const trigger = useRef<ScrollTrigger | null>(null);
  const sways = useRef<{ x: (v: number) => void; y: (v: number) => void; k: number }[]>([]);
  const shown = useRef(0);

  const [still, setStill] = useState(true);
  const [eager, setEager] = useState(false);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);

  // fetch the artefacts shortly before the film scrolls in, never in competition with the hero
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let idle = 0;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        idle = window.setTimeout(() => setEager(true), 300);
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
    setStill(prefersReducedMotion());
  }, [reducedPref]);

  useEffect(() => {
    const el = stage.current;
    const trackEl = track.current;
    if (still || !el || !trackEl) return;

    const ctx = gsap.context(() => {
      const stackshot = el.querySelector<HTMLElement>("[data-stackshot]");
      const stack = el.querySelector<HTMLElement>("[data-stack]");
      const hook = el.querySelectorAll("[data-hook]");
      const word = el.querySelector<HTMLElement>("[data-word]");
      const outro = el.querySelectorAll("[data-outro]");
      const fills = gsap.utils.toArray<HTMLElement>("[data-fill]");
      if (!stackshot || !stack || !word) return;

      const tl = gsap.timeline({
        defaults: { ease: "expo.out" },
        onUpdate: () => {
          const time = tl.time();
          let index = 0;
          for (let i = 0; i < CHAPTERS.length; i++) if (time >= (CHAPTERS[i] ?? 0) - 0.08) index = i;
          if (index !== shown.current) {
            shown.current = index;
            setActive(index);
            playCue("key");
          }
        },
      });

      // ── the product: one slab, turning
      tl.set(stackshot, { autoAlpha: 1, scale: 0.78, yPercent: 0, filter: SHARP, transformOrigin: "50% 50%" }, 0);
      tl.set(stack, { "--spread": 0, "--tilt": "64deg" }, 0);
      tl.fromTo(stack, { "--orbit": "-34deg" }, { "--orbit": "6deg", duration: FIRST, ease: "none" }, 0);
      tl.fromTo(hook, { autoAlpha: 1, yPercent: 0, filter: "blur(0px)" }, { autoAlpha: 0, yPercent: -30, filter: "blur(10px)", duration: 0.5, stagger: 0.06, ease: "power2.in" }, 0.85);
      // ── exploded view
      tl.to(stackshot, { scale: 1, duration: 1.7, ease: "power2.inOut" }, 0.9);
      tl.to(stack, { "--spread": 1, duration: 1.7, ease: "power3.inOut" }, 1);
      // ── dive into the first layer (its centre sits two gaps, about 18% of the stage, above the stack's)
      tl.set(stackshot, { transformOrigin: "50% 32%" }, FIRST - 0.66);
      tl.to(stackshot, { scale: 3.4, filter: BLUR, autoAlpha: 0, duration: 0.72, ease: "power3.in" }, FIRST - 0.66);

      // ── close-ups
      SHOTS.forEach((shot, i) => {
        const node = el.querySelector<HTMLElement>(`[data-shot="${shot.id}"]`);
        const direction = DIRECTION[shot.id];
        if (!node || !direction) return;
        const at = FIRST + i * STEP;
        const plate = node.querySelector("[data-plate]");
        const callout = node.querySelector("[data-callout]");
        const lead = node.querySelector("[data-lead]");
        const marks = node.querySelectorAll("[data-mark]");
        const lines = node.querySelectorAll("[data-readout] span");
        const next = SHOTS[i + 1];
        const exit = next ? EXIT[DIRECTION[next.id]?.cut ?? "dive"] : EXIT.pull;

        // in through the blur of the cut
        tl.fromTo(node, { ...ENTER[direction.cut], filter: BLUR, autoAlpha: 0 }, { xPercent: 0, yPercent: 0, scale: 1, scaleX: 1, scaleY: 1, rotation: 0, filter: SHARP, autoAlpha: 1, duration: 0.42 }, at - 0.06);
        // the slow macro move, turning about the detail
        if (plate) {
          tl.fromTo(plate, { rotationX: direction.from.rx, rotationY: direction.from.ry, rotation: direction.from.rz, scale: direction.from.s }, { rotationX: direction.to.rx, rotationY: direction.to.ry, rotation: direction.to.rz, scale: direction.to.s, duration: STEP + 0.3, ease: "none" }, at - 0.1);
          tl.fromTo(plate, { "--sheen": "130%" }, { "--sheen": "-40%", duration: 1.3, ease: "power1.inOut" }, at + 0.15);
        }
        // the callout: figure counts up, leader line draws to the detail, the mark pops
        if (callout) tl.fromTo(callout, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.5 }, at + 0.12);
        node.querySelectorAll<HTMLElement>("[data-count]").forEach((count) => {
          tl.fromTo(count, { textContent: 0 }, { textContent: Number(count.dataset.count), duration: 0.6, ease: "power3.out", snap: { textContent: 1 } }, at + 0.12);
        });
        if (lead) tl.fromTo(lead, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.45, ease: "power2.inOut" }, at + 0.28);
        if (marks.length) tl.fromTo(marks, { scale: 0, transformOrigin: "50% 50%" }, { scale: 1, duration: 0.35, ease: "back.out(3)", stagger: 0.05 }, at + 0.62);
        if (lines.length) tl.fromTo(lines, { autoAlpha: 0, x: -8 }, { autoAlpha: 1, x: 0, duration: 0.3, stagger: 0.07 }, at + 0.5);
        // out through the blur of the next cut
        tl.to(node, { ...exit, filter: BLUR, autoAlpha: 0, duration: 0.34, ease: "power3.in" }, at + STEP - 0.28);
      });

      // ── pull back: the exploded stack, snapping shut over the wordmark
      // (later tweens on elements the opening already animated must not render their start early)
      tl.set(stackshot, { transformOrigin: "50% 50%" }, BACK - 0.06);
      tl.set(stack, { "--spread": 1 }, BACK - 0.06);
      tl.fromTo(stackshot, { autoAlpha: 0, scale: 2.4, filter: BLUR }, { autoAlpha: 1, scale: 1, filter: SHARP, duration: 0.5, immediateRender: false }, BACK - 0.06);
      tl.fromTo(stack, { "--orbit": "-20deg", "--tilt": "64deg" }, { "--orbit": "18deg", "--tilt": "70deg", duration: END - BACK, ease: "none", immediateRender: false }, BACK - 0.06);
      tl.to(stack, { "--spread": 0, duration: 0.7, ease: "power4.inOut" }, BACK + 0.35);
      tl.to(stackshot, { scale: 0.78, yPercent: -12, duration: 0.8, ease: "power3.inOut" }, BACK + 0.6);
      tl.fromTo(word, { autoAlpha: 0, letterSpacing: "0.9em", filter: "blur(16px)" }, { autoAlpha: 1, letterSpacing: "0.34em", filter: "blur(0px)", duration: 0.8 }, BACK + 0.9);
      tl.fromTo(outro, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.1 }, BACK + 1.3);
      tl.to({}, { duration: 0.01 }, END - 0.01);

      // progress ticks fill across their chapter
      fills.forEach((fill, i) => {
        const from = CHAPTERS[i] ?? 0;
        const to = CHAPTERS[i + 1] ?? END;
        tl.fromTo(fill, { scaleX: 0 }, { scaleX: 1, duration: to - from, ease: "none" }, from);
      });

      trigger.current = ScrollTrigger.create({ trigger: trackEl, start: "top top", end: "bottom bottom", scrub: 0.6, animation: tl });

      sways.current = gsap.utils.toArray<HTMLElement>("[data-sway]").map((node) => ({
        x: gsap.quickTo(node, "rotationY", { duration: 1, ease: "power3.out" }),
        y: gsap.quickTo(node, "rotationX", { duration: 1, ease: "power3.out" }),
        k: Number(node.dataset.sway) || 3,
      }));
    }, el);

    // leader lines follow the layout
    const redraw = () => drawLeads(el);
    redraw();
    void document.fonts?.ready.then(redraw);
    const ro = new ResizeObserver(redraw);
    ro.observe(el);

    ScrollTrigger.refresh();

    return () => {
      ro.disconnect();
      trigger.current = null;
      sways.current = [];
      ctx.revert();
      el.querySelectorAll<HTMLElement>("[data-count]").forEach((node) => {
        node.textContent = node.dataset.count ?? "";
      });
    };
  }, [still]);

  // a hand on the wheel (or the keys) takes the film back
  useEffect(() => {
    if (!playing) return;
    const stop = () => {
      scrollBus.halt();
      setPlaying(false);
    };
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchstart", stop, { passive: true });
    window.addEventListener("keydown", stop);
    return () => {
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("keydown", stop);
    };
  }, [playing]);

  const togglePlay = () => {
    const st = trigger.current;
    if (!st) return;
    if (playing) {
      scrollBus.halt();
      setPlaying(false);
      playCue("close");
      return;
    }
    // from the start again once it has finished
    if (st.progress > 0.995) scrollBus.jump(st.start);
    const from = st.progress > 0.995 ? 0 : st.progress;
    playCue("open");
    if (scrollBus.play(st.end, (1 - from) * END, () => setPlaying(false))) setPlaying(true);
  };

  const jump = (index: number) => {
    const st = trigger.current;
    if (!st) return;
    playCue("click");
    // land where the chapter's callout is fully in
    const time = index === 0 ? 0 : index === CHAPTERS.length - 1 ? END : (CHAPTERS[index] ?? 0) + 0.9;
    scrollBus.to(st.start + (time / END) * (st.end - st.start), 0);
  };

  const onPointer = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || !sways.current.length) return;
    const r = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
    for (const s of sways.current) {
      s.x(nx * s.k);
      s.y(-ny * s.k * 0.7);
    }
  }, []);
  const onLeave = useCallback(() => {
    for (const s of sways.current) {
      s.x(0);
      s.y(0);
    }
  }, []);

  const caseTitle = (shot: Shot | undefined) => (shot?.slug ? tp(`${shot.slug}.title`) : null);
  const titleOf = (i: number) => {
    if (i === 0) return t("hookA");
    if (i === CHAPTERS.length - 1) return t("endA");
    const shot = SHOTS[i - 1];
    return caseTitle(shot) ?? t(`claims.${shot?.id ?? "languages"}`);
  };
  const current = SHOTS[active - 1];
  const caseLink = "inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.16em] text-ink uppercase transition-colors hover:text-neon";

  // every claim as text, whichever version is on screen
  const claims = (
    <ol className="sr-only">
      {SHOTS.map((shot) => (
        <li key={shot.id}>
          {figureText(shot.figure)} {t(`claims.${shot.id}`)}
          {shot.slug && (
            <>
              {" "}
              <Link href={`/projects/${shot.slug}`}>{t("openCase", { title: caseTitle(shot) ?? "" })}</Link>
            </>
          )}
        </li>
      ))}
    </ol>
  );

  if (still) {
    return (
      <section id="proof" aria-labelledby="proof-title" className="relative mx-auto max-w-7xl px-5 py-24 sm:px-8">
        <h2 id="proof-title" className="max-w-4xl text-4xl leading-[1.02] font-semibold tracking-[-0.035em] text-balance sm:text-5xl">
          {t("hookA")} <span className="text-neon">{t("hookB")}</span>
        </h2>
        <ul className="mt-12 grid gap-5 [perspective:1600px] sm:grid-cols-2 lg:grid-cols-3">
          {SHOTS.map((shot) => {
            const body = (
              <>
                {/* one frame for every card, cropped around the detail so the mark stays on it */}
                <span className="relative block aspect-[1.4] overflow-hidden border-b border-line bg-abyss">
                  {shot.src ? <Image src={shot.src} alt="" fill sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw" className={`object-cover ${shot.plot ? "hm-plot" : ""}`} style={{ objectPosition: `${shot.detail[0] * 100}% ${shot.detail[1] * 100}%` }} /> : <Languages />}
                  <span aria-hidden className="hm-still-mark" style={{ left: `${shot.detail[0] * 100}%`, top: `${shot.detail[1] * 100}%` }} />
                </span>
                <span className="block p-6">
                  <span className="block text-5xl leading-none font-bold tracking-[-0.04em] tabular-nums">{figureText(shot.figure)}</span>
                  <span className="mt-3 block font-mono text-[11px] leading-relaxed tracking-[0.14em] text-mute uppercase">{t(`claims.${shot.id}`)}</span>
                </span>
              </>
            );
            return (
              <li key={shot.id} data-reveal="flip" className="glass noise overflow-hidden">
                {shot.slug ? (
                  <Link href={`/projects/${shot.slug}`} aria-label={t("openCase", { title: caseTitle(shot) ?? "" })} className="block transition-colors hover:bg-white/[0.02]">
                    {body}
                  </Link>
                ) : (
                  body
                )}
              </li>
            );
          })}
        </ul>
        <p className="mt-10 text-2xl font-semibold tracking-tight">
          {t("endA")} <span className="text-mute">{t("endB")}</span>
        </p>
      </section>
    );
  }

  return (
    <section id="proof" aria-labelledby="proof-title" className="relative">
      <h2 id="proof-title" className="sr-only">
        {t("label")}
      </h2>
      {claims}
      <div ref={track} className="hm-track relative" style={{ "--track": `calc(${(END * SCROLL_PER_SECOND).toFixed(0)}svh + 100svh)` } as CSSProperties}>
        <div className="sticky top-0 h-[100svh] pt-16">
          <div ref={stage} onPointerMove={onPointer} onPointerLeave={onLeave} className="hm-stage h-full w-full">
            {/* the product, exploded and reassembled */}
            <div aria-hidden data-stackshot className="hm-stackshot">
              <div data-sway="6" className="hm-stack-sway">
                <div data-stack className="hm-stack">
                  <div className="hm-slab hm-glass" style={{ "--i": 0, "--tw": "-8deg" } as CSSProperties}>
                    <span className="hm-slab-face grid place-items-center">
                      <span className="hm-etch">AA</span>
                    </span>
                  </div>
                  {SHOTS.map((shot, i) => (
                    <div key={shot.id} className="hm-slab" style={{ "--i": i + 1, "--tw": `${i % 2 ? 7 : -6}deg` } as CSSProperties}>
                      <span className="hm-slab-face">
                        {shot.src ? (
                          <Image src={shot.src} alt="" fill sizes="(orientation: portrait) 170vw, 130vw" loading={eager ? "eager" : "lazy"} className={`object-cover ${shot.plot ? "hm-plot" : ""}`} draggable={false} />
                        ) : (
                          <Languages />
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* the close-ups */}
            {SHOTS.map((shot) => {
              const direction = DIRECTION[shot.id]!;
              const vars = {
                "--lax": direction.wide.a[0],
                "--lay": direction.wide.a[1],
                "--lcx": direction.wide.c[0],
                "--lcy": direction.wide.c[1],
                "--lzoom": direction.wide.zoom,
                "--pax": direction.tall.a[0],
                "--pay": direction.tall.a[1],
                "--pcx": direction.tall.c[0],
                "--pcy": direction.tall.c[1],
                "--pzoom": direction.tall.zoom,
                "--dx": shot.detail[0],
                "--dy": shot.detail[1],
                "--ar": shot.ar,
              } as CSSProperties;
              return (
                <div key={shot.id} aria-hidden data-shot={shot.id} className="hm-shot" style={vars}>
                  <div data-sway="3" className="hm-sway">
                    <div data-plate className="hm-plate">
                      {shot.src ? (
                        <Image src={shot.src} alt="" fill sizes="(orientation: portrait) 170vw, 130vw" loading={eager ? "eager" : "lazy"} className={`object-cover ${shot.plot ? "hm-plot" : ""}`} draggable={false} />
                      ) : (
                        <Languages />
                      )}
                    </div>
                  </div>
                  <svg className="hm-lines">
                    <path data-lead className="hm-lead" pathLength={1} />
                    <circle data-mark className="hm-ring" r={9} />
                    <circle data-mark className="hm-dot" r={2.6} />
                  </svg>
                  <div data-callout className="hm-callout">
                    <p className="hm-figure">
                      <Figure figure={shot.figure} />
                    </p>
                    <p className="hm-caption">{t(`claims.${shot.id}`)}</p>
                    {shot.readout && (
                      <p data-readout className="hm-readout">
                        {shot.readout.map((line) => (
                          <span key={line} className="block">
                            {line}
                          </span>
                        ))}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}

            {/* opening and closing type */}
            <div aria-hidden className="hm-hook">
              <span data-hook className="block">
                {t("hookA")}
              </span>
              <span data-hook className="block text-neon">
                {t("hookB")}
              </span>
            </div>
            <div className="hm-end">
              <p aria-hidden data-word className="hm-word">
                {site.handle}
              </p>
              <p data-outro className="hm-tag">
                {t("endA")} <span className="text-neon">{t("endB")}</span>
              </p>
              <p data-outro className="mt-6">
                <Link href="/builds" onClick={() => playCue("click")} className="inline-flex items-center gap-2 border border-line px-5 py-3 font-mono text-[11px] tracking-[0.16em] text-ink uppercase transition-colors hover:border-neon hover:text-neon">
                  {t("cta")} <ArrowUpRight className="size-3.5" aria-hidden />
                </Link>
              </p>
            </div>

            {/* controls */}
            <div className="hm-bar">
              <button type="button" onClick={togglePlay} aria-pressed={playing} className="flex shrink-0 items-center gap-2 border border-line bg-abyss/60 px-3 py-2 font-mono text-[10px] tracking-[0.16em] text-ink uppercase transition-colors hover:border-neon hover:text-neon">
                {playing ? <Pause className="size-3.5" aria-hidden /> : <Play className="size-3.5" aria-hidden />}
                <span className="hidden sm:inline">{playing ? t("pause") : t("play")}</span>
                <span className="sr-only sm:hidden">{playing ? t("pause") : t("play")}</span>
              </button>
              <ol className="flex flex-1 items-center gap-1.5">
                {CHAPTERS.map((_, i) => (
                  <li key={i} className="flex-1">
                    <button type="button" onClick={() => jump(i)} aria-label={t("chapter", { n: i + 1, total: CHAPTERS.length, title: titleOf(i) })} aria-current={i === active ? "step" : undefined} className="group block w-full py-3">
                      <span className="relative block h-px overflow-hidden bg-white/15 transition-colors group-hover:bg-white/35">
                        <span data-fill className="absolute inset-0 origin-left bg-neon" />
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
              <div className="hidden w-56 shrink-0 justify-end md:flex">
                {active === 0 && <span className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">{t("hint")}</span>}
                {current?.slug && (
                  <Link href={`/projects/${current.slug}`} aria-label={t("openCase", { title: caseTitle(current) ?? "" })} className={caseLink}>
                    {caseTitle(current)} <ArrowUpRight className="size-3.5" aria-hidden />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
