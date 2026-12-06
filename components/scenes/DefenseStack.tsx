"use client";

import gsap from "gsap";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { playCue } from "@/lib/audio";
import { ATTACKS, LAYERS, layerStates, stoppedAt, type Attack, type AttackId, type Stop } from "@/lib/defense";
import { prefersReducedMotion } from "@/lib/device";
import type { SecurityStatus } from "@/lib/types";
import { useScrollScene } from "@/lib/use-scroll-scene";

/*
 * Security: the layers between the internet and the inbox as a stack of glass
 * plates. Scrolling pulls the stack apart, then walks down it one layer at a
 * time; the attack buttons drop a packet through it, each plate checking it
 * in turn, until one stops it. Plates that depend on configuration are lit
 * from GET /api/status: a defence that's off on this deployment shows dashed
 * and the packet passes through it. Below the large breakpoint the scene is
 * a column (stack, then the layer's text, then the attacks as a swipeable
 * row) that always fits one screen. Reduced motion gets the same layers as a
 * list, with the same attacks.
 */

type PlateState = "idle" | "lit" | "checked" | "bypassed" | "blocked" | "breached";
interface Run {
  attack: Attack;
  block: number;
  stop: Stop | null;
  /** The last layer the packet has reached so far. */
  reached: number;
}

const N = LAYERS.length;
/** Share of the scroll spent pulling the stack apart before the walk starts. */
const INTRO = 0.16;
const pad = (i: number) => String(i + 1).padStart(2, "0");

function useLiveStatus() {
  const [status, setStatus] = useState<SecurityStatus | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch("/api/status", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((s: SecurityStatus) => alive && setStatus(s))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);
  return { status, failed };
}

export default function DefenseStack() {
  const t = useTranslations("defense");
  // the descriptions are prose with literal "<script>" and quotes: read raw, not as ICU messages
  const raw = (key: string) => t.raw(key) as string;
  const layerName = (id: string) => raw(`layers.${id}.name`);
  const layerWhat = (id: string) => raw(`layers.${id}.what`);
  const attackName = (id: AttackId) => raw(`attacks.${id}.name`);
  const why = (attack: Attack, stop: Stop) => raw(`attacks.${attack.id}.why.${stop.layer}`);
  const { status, failed } = useLiveStatus();
  const [secure, setSecure] = useState(true);
  useEffect(() => setSecure(window.location.protocol === "https:"), []);
  const on = layerStates(status, secure);

  const [tour, setTour] = useState(-1);
  const [run, setRun] = useState<Run | null>(null);
  const packet = useRef<HTMLDivElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);

  const tourRef = useRef(-1);
  const onProgress = useCallback((p: number) => {
    const next = p < INTRO ? -1 : Math.min(N - 1, Math.floor(((p - INTRO) / (1 - INTRO)) * N));
    if (next === tourRef.current) return;
    tourRef.current = next;
    setTour(next);
    if (next >= 0) playCue("key");
    // scrolling on to another layer puts a finished attack away
    setRun((r) => (r && r.reached === r.block ? null : r));
  }, []);
  const { track, scene, still } = useScrollScene(onProgress);

  useEffect(() => () => void timeline.current?.kill(), []);

  const statusText = (i: number) => {
    const layer = LAYERS[i]!;
    const state = on[layer.id];
    if (state === null) return failed ? t("state.unknown") : t("state.checking");
    if (!state) return layer.id === "tls" ? t("state.offHttp") : t("state.off");
    if (layer.id === "rate" && status) return status.rateLimit === "upstash" ? t("state.shared") : t("state.perInstance");
    return t("state.on");
  };

  const plateState = (i: number): PlateState => {
    if (!run) return i === tour ? "lit" : "idle";
    if (i > run.reached) return "idle";
    if (i === run.block) return run.stop ? "blocked" : "breached";
    return on[LAYERS[i]!.id] === true ? "checked" : "bypassed";
  };

  const launch = (id: AttackId) => {
    const attack = ATTACKS.find((a) => a.id === id);
    if (!attack) return;
    const { at: block, stop } = stoppedAt(attack, on);
    timeline.current?.kill();
    playCue("click");
    const el = packet.current;
    const core = el?.firstElementChild;
    if (still || !el || !core || prefersReducedMotion()) {
      setRun({ attack, block, stop, reached: block });
      return;
    }
    setRun({ attack, block, stop, reached: -1 });
    el.dataset.hit = "false";
    const at = { zi: -1.8 };
    const place = () => el.style.setProperty("--zi", at.zi.toFixed(3));
    place();
    const tl = gsap.timeline();
    tl.fromTo(core, { autoAlpha: 0, scale: 0.4 }, { autoAlpha: 1, scale: 1, duration: 0.25, ease: "power2.out" });
    for (let i = 0; i <= block; i++) {
      tl.to(at, { zi: i - 0.1, duration: i === 0 ? 0.4 : 0.24, ease: "power1.in", onUpdate: place });
      tl.call(() => {
        setRun((r) => (r && r.attack.id === id ? { ...r, reached: i } : r));
        if (i === block) {
          el.dataset.hit = "true";
          playCue(stop ? "error" : "success");
        } else playCue("key");
      });
    }
    tl.to(core, { scale: 3, autoAlpha: 0, duration: 0.7, ease: "expo.out" });
    timeline.current = tl;
  };

  const done = run !== null && run.reached === run.block;
  const blockLayer = run ? LAYERS[run.block]! : null;
  const stop = run?.stop ?? null;
  const passedOff = run && done ? LAYERS.slice(0, run.block).filter((l) => on[l.id] !== true) : [];

  const outcome = run && blockLayer && stop ? t(`outcome.${stop.verb}`, { n: pad(run.block), layer: layerName(blockLayer.id) }) : null;
  const result = run && blockLayer && done && (
    <div>
      <p className="font-mono text-[10px] tracking-[0.18em] uppercase">
        <span className="text-mute">{attackName(run.attack.id)} →</span> <span className="text-flare">{outcome ?? t("reached")}</span>
      </p>
      <p className="mt-3 text-sm leading-relaxed text-ink/85">{stop ? why(run.attack, stop) : t("noStop")}</p>
      {passedOff.length > 0 && (
        <p className="mt-3 font-mono text-[10px] leading-relaxed tracking-[0.12em] text-faint uppercase">{t("passedOff", { layers: passedOff.map((l) => layerName(l.id)).join(", ") })}</p>
      )}
    </div>
  );

  const console_ = (
    <div>
      <div className="flex items-center justify-between">
        <p className="font-mono text-[10px] tracking-[0.2em] text-faint uppercase">{t("tryAttack")}</p>
        {run && (
          <button
            type="button"
            onClick={() => {
              timeline.current?.kill();
              setRun(null);
            }}
            aria-label={t("clear")}
            className="grid size-7 place-items-center text-faint transition-colors hover:text-neon"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        )}
      </div>
      <div className={still ? "mt-3 grid grid-cols-2 gap-2" : "attack-row mt-3"} data-lenis-prevent-horizontal>
        {ATTACKS.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => launch(a.id)}
            disabled={!status && !failed}
            aria-pressed={run?.attack.id === a.id}
            className={`border px-3 py-2.5 text-left font-mono text-[11px] leading-snug transition-colors disabled:opacity-40 ${
              run?.attack.id === a.id ? "border-flare/60 bg-flare/[0.07] text-ink" : "border-line text-mute hover:border-neon/50 hover:text-ink"
            }`}
          >
            {attackName(a.id)}
          </button>
        ))}
      </div>
      <p aria-live="polite" className="sr-only">
        {run && blockLayer && done
          ? stop && outcome
            ? t("live", { attack: attackName(run.attack.id), outcome, why: why(run.attack, stop) })
            : t("liveReached", { attack: attackName(run.attack.id) })
          : ""}
      </p>
    </div>
  );

  if (still) {
    return (
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <ol className="border-t border-line">
          {LAYERS.map((layer, i) => (
            <li key={layer.id} data-reveal className="defense-row border-b border-line px-1 py-4" data-state={plateState(i)} data-on={String(on[layer.id] === true)}>
              <p className="flex flex-wrap items-baseline gap-x-3 font-mono text-[10px] tracking-[0.18em] uppercase">
                <span className="text-faint">{pad(i)}</span>
                <span className="defense-name text-sm tracking-normal normal-case">{layerName(layer.id)}</span>
                <span className="ml-auto text-faint">{statusText(i)}</span>
              </p>
              <p className="mt-2 text-sm leading-relaxed text-mute">{layerWhat(layer.id)}</p>
            </li>
          ))}
        </ol>
        <div className="flex flex-col gap-6 self-start lg:sticky lg:top-24">
          {console_}
          {result && <div className="border border-line bg-abyss/50 p-5">{result}</div>}
        </div>
      </div>
    );
  }

  const current = tour >= 0 ? LAYERS[tour]! : null;

  return (
    <div ref={track} className="relative" style={{ height: `${100 + N * 18}svh` }}>
      <div className="sticky top-0 flex h-[100svh] pt-16 pb-5 lg:items-center lg:pb-6">
        <div ref={scene} className="stack-scene flex w-full flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-center lg:gap-12" style={{ "--n": N } as CSSProperties}>
          <div aria-hidden className="stack-stage relative shrink-0">
            <div className="stack">
              {LAYERS.map((layer, i) => (
                <div key={layer.id} className="plate" data-state={plateState(i)} data-on={on[layer.id] === null ? "unknown" : String(on[layer.id])} data-inbox={layer.id === "inbox"} style={{ "--i": i } as CSSProperties}>
                  <span className="plate-label">
                    <span className="plate-no">{pad(i)}</span>
                    <span className="plate-name">{layerName(layer.id)}</span>
                    {on[layer.id] === false && <span className="plate-tag">{t("state.off")}</span>}
                  </span>
                </div>
              ))}
              <div ref={packet} className="packet">
                <span className="packet-core" />
              </div>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-none lg:gap-8">
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain lg:min-h-[13rem] lg:flex-none lg:overflow-visible">
              {result ??
                (run ? (
                  <p className="font-mono text-[10px] tracking-[0.18em] text-mute uppercase">{t("inFlight", { attack: attackName(run.attack.id) })}</p>
                ) : current ? (
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.18em] uppercase">
                      <span className="text-faint">
                        {pad(tour)} / {pad(N - 1)} ·{" "}
                      </span>
                      <span className={on[current.id] === true ? "text-signal" : "text-mute"}>{statusText(tour)}</span>
                    </p>
                    <h2 className="mt-3 text-2xl leading-tight font-semibold tracking-tight lg:text-3xl">{layerName(current.id)}</h2>
                    <p className="mt-4 text-sm leading-relaxed text-mute">{layerWhat(current.id)}</p>
                  </div>
                ) : (
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.18em] text-faint uppercase">{t("pathLabel", { count: N })}</p>
                    <h2 className="mt-3 text-2xl leading-tight font-semibold tracking-tight text-balance lg:text-3xl">{t("heading")}</h2>
                    <p className="mt-4 text-sm leading-relaxed text-mute">{t("intro")}</p>
                  </div>
                ))}
            </div>
            {console_}
          </div>

          {/* the whole stack as text, for screen readers */}
          <ol className="sr-only">
            {LAYERS.map((layer, i) => (
              <li key={layer.id}>
                {pad(i)} {layerName(layer.id)} ({statusText(i)}): {layerWhat(layer.id)}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
