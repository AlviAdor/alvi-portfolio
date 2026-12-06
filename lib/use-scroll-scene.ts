"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useCallback, useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "./device";
import { scrollBus } from "./scroll";
import { useSceneStore } from "./store";

gsap.registerPlugin(ScrollTrigger);

/**
 * The machinery behind the site's 3D scroll scenes. A tall `track` holds a
 * sticky stage; while the track scrolls past, its progress (0..1) is written
 * to the `scene` element as the CSS variable `--p`, and the scene's 3D
 * transforms are computed from it in CSS. Nothing goes through React state
 * per frame; `onProgress` is for the rare discrete change (which item is in
 * front).
 *
 * With reduced motion (the OS setting or the site's own toggle), or while
 * `media` (a media query, e.g. a minimum width) doesn't match, no trigger is
 * made and `still` stays true: the scene renders its flat layout instead.
 * `still` is also what the server renders.
 */
export function useScrollScene<Scene extends HTMLElement = HTMLDivElement>(onProgress?: (progress: number) => void, media?: string) {
  const track = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene>(null);
  const trigger = useRef<ScrollTrigger | null>(null);
  const callback = useRef(onProgress);
  callback.current = onProgress;
  const reducedPref = useSceneStore((s) => s.reducedMotion);
  const [still, setStill] = useState(true);

  useEffect(() => {
    const mq = media ? window.matchMedia(media) : null;
    const update = () => setStill(prefersReducedMotion() || (mq !== null && !mq.matches));
    update();
    mq?.addEventListener("change", update);
    return () => mq?.removeEventListener("change", update);
  }, [reducedPref, media]);

  // the trigger is made once the moving layout (and the track's height) is on the page
  useEffect(() => {
    const el = scene.current;
    const trackEl = track.current;
    if (still || !el || !trackEl) return;
    const st = ScrollTrigger.create({
      trigger: trackEl,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => {
        el.style.setProperty("--p", self.progress.toFixed(4));
        callback.current?.(self.progress);
      },
      onRefresh: (self) => {
        el.style.setProperty("--p", self.progress.toFixed(4));
        callback.current?.(self.progress);
      },
    });
    trigger.current = st;
    ScrollTrigger.refresh();
    return () => {
      st.kill();
      trigger.current = null;
      el.style.removeProperty("--p");
    };
  }, [still]);

  /** Scroll the page so the scene sits at `progress` (smoothly). */
  const jumpTo = useCallback((progress: number) => {
    const st = trigger.current;
    if (st) scrollBus.to(st.start + Math.max(0, Math.min(1, progress)) * (st.end - st.start), 0);
  }, []);

  /** Move the scene by a progress delta at once (dragging). */
  const nudge = useCallback((delta: number) => {
    const st = trigger.current;
    if (st) scrollBus.by(delta * (st.end - st.start));
  }, []);

  /** Current progress, read from the trigger (0 when still). */
  const progress = useCallback(() => trigger.current?.progress ?? 0, []);

  return { track, scene, still, jumpTo, nudge, progress };
}
