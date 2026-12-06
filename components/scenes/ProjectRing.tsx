"use client";

import { AppWindow, ArrowLeft, ArrowRight, ArrowUpRight, Box, BrainCircuit, Layers, ShieldCheck, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { useCallback, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { playCue } from "@/lib/audio";
import type { Project } from "@/lib/projects";
import { useScrollScene } from "@/lib/use-scroll-scene";

/*
 * Builds: the case studies stand on a ring that turns as the page scrolls,
 * the one in front described beside it. Drag the ring to spin it (it settles
 * on the nearest card when let go), click a card to bring it round, click the
 * front card to open its case study. The ring itself is decorative for
 * assistive tech: the caption, the arrows and the list under it carry the
 * same links. Reduced motion shows `fallback` (the card grid) instead.
 */
/** Builds without screenshots get a drawn cover instead of an empty frame. */
const COVER_ICON: Record<Project["category"], LucideIcon> = {
  security: ShieldCheck,
  ml: BrainCircuit,
  fullstack: Layers,
  graphics: Box,
  apps: AppWindow,
};

export default function ProjectRing({ projects, fallback }: { projects: Project[]; fallback: ReactNode }) {
  const t = useTranslations("builds");
  const n = projects.length;
  const [active, setActive] = useState(0);
  const router = useRouter();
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
  const { track, scene, still, jumpTo, nudge, progress } = useScrollScene(onProgress);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);

  const goTo = (i: number) => {
    playCue("click");
    jumpTo(Math.max(0, Math.min(n - 1, i)) / (n - 1));
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    drag.current = { x: e.clientX, moved: false };
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 6) return;
    if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
    d.moved = true;
    d.x = e.clientX;
    // one stage-width of drag turns the ring by about two cards
    nudge((-dx / e.currentTarget.clientWidth) * (2 / (n - 1)));
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.moved) jumpTo(Math.round(progress() * (n - 1)) / (n - 1));
  };
  const onCard = (i: number, slug: string) => {
    if (drag.current?.moved) return;
    if (i === active) {
      playCue("open");
      router.push(`/projects/${slug}`);
    } else goTo(i);
  };

  if (still) return <>{fallback}</>;
  const current = projects[active] ?? projects[0]!;

  return (
    <div ref={track} className="relative" style={{ height: `${Math.max(240, n * 34)}svh` }}>
      <div className="sticky top-0 flex h-[100svh] items-center pt-16 pb-6">
        <div ref={scene} className="orbit-scene grid w-full items-center gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]" style={{ "--n": n } as CSSProperties}>
          <div
            aria-hidden
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            className="orbit-stage relative cursor-grab touch-pan-y select-none active:cursor-grabbing"
          >
            <div className="orbit">
              {projects.map((project, i) => {
                const shot = project.shots[0];
                return (
                  <button
                    key={project.slug}
                    type="button"
                    tabIndex={-1}
                    onClick={() => onCard(i, project.slug)}
                    data-active={i === active}
                    className="orbit-card flex flex-col overflow-hidden text-left"
                    style={{ "--i": i } as CSSProperties}
                  >
                    <span className="relative block aspect-[16/10] overflow-hidden border-b border-line bg-abyss">
                      {shot ? (
                        <Image src={shot.src} alt="" fill sizes="380px" className="object-cover object-top" draggable={false} />
                      ) : (
                        <ProjectCover project={project} />
                      )}
                    </span>
                    <span className="block p-4">
                      <span className="block font-mono text-[10px] tracking-[0.18em] text-neon uppercase">{t(`category.${project.category}`)}</span>
                      <span className="mt-1.5 block text-lg leading-tight font-semibold tracking-tight">{project.title}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative">
            <p className="font-mono text-[11px] tracking-[0.18em] text-faint uppercase">
              {String(active + 1).padStart(2, "0")} / {String(n).padStart(2, "0")} · {current.kicker}
            </p>
            <h2 className="mt-3 text-3xl leading-tight font-semibold tracking-tight text-balance">{current.title}</h2>
            <p className="mt-4 text-sm leading-relaxed text-mute">{current.summary}</p>
            <ul className="mt-5 flex flex-wrap gap-1.5">
              {current.stack.slice(0, 5).map((s) => (
                <li key={s} className="border border-line px-2 py-0.5 font-mono text-[10px] text-ink/60">
                  {s}
                </li>
              ))}
            </ul>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href={`/projects/${current.slug}`}
                onClick={() => playCue("click")}
                className="inline-flex items-center gap-2 bg-neon px-5 py-3 font-mono text-xs tracking-[0.14em] text-obsidian uppercase transition-shadow hover:shadow-[0_0_40px_-6px_rgb(0_240_255/0.7)]"
              >
                Open case study <ArrowUpRight className="size-4" aria-hidden />
              </Link>
              <button type="button" onClick={() => goTo(active - 1)} disabled={active === 0} aria-label={t("ring.prev")} className="grid size-11 place-items-center border border-line text-ink transition-colors hover:border-neon hover:text-neon disabled:opacity-40">
                <ArrowLeft className="size-4" aria-hidden />
              </button>
              <button type="button" onClick={() => goTo(active + 1)} disabled={active === n - 1} aria-label={t("ring.next")} className="grid size-11 place-items-center border border-line text-ink transition-colors hover:border-neon hover:text-neon disabled:opacity-40">
                <ArrowRight className="size-4" aria-hidden />
              </button>
            </div>
            <p className="mt-6 hidden font-mono text-[10px] tracking-[0.16em] text-faint uppercase md:block">{t("ring.hint")}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProjectCover({ project }: { project: Project }) {
  const Icon = COVER_ICON[project.category];
  return (
    <span className="blueprint absolute inset-0 flex flex-col items-center justify-center gap-4">
      <span aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgb(0_240_255/0.16),transparent_62%)]" />
      <Icon className="relative size-10 text-neon/80" strokeWidth={1.25} aria-hidden />
      <span className="relative font-mono text-[10px] tracking-[0.18em] text-mute uppercase">{project.stack.slice(0, 3).join(" · ")}</span>
    </span>
  );
}
