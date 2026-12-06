"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { detectQualityTier, prefersReducedMotion } from "@/lib/device";
import { scrollBus } from "@/lib/scroll";
import { useSceneStore } from "@/lib/store";

gsap.registerPlugin(ScrollTrigger);

/* A heading's clip: closed just below its own baseline, open with room for ascenders, descenders and the shear. */
const MASK_CLOSED = "inset(-20% -4% 100% -4%)";
const MASK_OPEN = "inset(-20% -4% -20% -4%)";

/**
 * Client root of the site, mounted once in the locale layout and kept across
 * page changes:
 *  - decides the GPU quality tier (again whenever "Reduced motion" is toggled)
 *  - restores the sound preference
 *  - drives Lenis from GSAP's ticker so ScrollTrigger and Lenis share one clock
 *  - publishes scroll metrics + pointer to the Zustand store for the WebGL scenes
 * and, for every page as it arrives:
 *  - starts it at the top (a back/forward navigation keeps the browser's position)
 *  - wires its [data-reveal] scroll animations ([data-reveal="mask"] wipes up out of a mask,
 *    [data-reveal="flip"] stands up from lying tipped back)
 *  - shears its [data-velocity] elements with scroll speed and drifts its [data-parallax] ones
 *  - tilts its [data-tilt3d] panels with the scroll: tipped back as they come up the screen, flat
 *    through the middle of their pass (so they read and work normally), tipped forward as they leave
 */
export default function SmoothScroll({ children }: { children: ReactNode }) {
  const reducedPref = useSceneStore((s) => s.reducedMotion);
  const pathname = usePathname();
  const shearAll = useRef<((skew: number) => void) | null>(null);
  const firstPage = useRef(true);
  const popped = useRef(false);

  // one-time wiring: preferences, pointer, re-measuring on resize
  useEffect(() => {
    const store = useSceneStore.getState();
    store.setReducedMotion(document.documentElement.hasAttribute("data-reduce-motion"));
    try {
      if (localStorage.getItem("aa:sound") === "1") useSceneStore.setState({ soundEnabled: true });
    } catch {
      /* storage blocked */
    }
    if (!document.documentElement.hasAttribute("data-intro")) store.setIntroDone();

    const onPointer = (e: PointerEvent) => {
      useSceneStore.getState().setPointer((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    };
    const onPop = () => {
      popped.current = true;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("popstate", onPop);

    // ScrollTriggers re-measure whenever the document height changes, debounced to one refresh per burst
    let refreshTimer = 0;
    const refresh = () => {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 150);
    };
    const ro = new ResizeObserver(refresh);
    ro.observe(document.body);
    void document.fonts?.ready.then(refresh);
    window.addEventListener("load", refresh);

    return () => {
      ro.disconnect();
      window.clearTimeout(refreshTimer);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("load", refresh);
    };
  }, []);

  // quality tier + smooth scrolling, rebuilt when the reduced-motion preference changes
  useEffect(() => {
    const reduced = prefersReducedMotion();
    useSceneStore.getState().setQuality(detectQualityTier());

    const publish = (velocity: number) => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const y = window.scrollY;
      const heroH = document.getElementById("hero")?.offsetHeight ?? window.innerHeight;
      useSceneStore.getState().setScroll({
        progress: Math.min(1, y / max),
        velocity,
        hero: Math.min(1, Math.max(0, y / heroH)),
      });
    };

    let settle = 0;
    const shear = (velocity: number) => {
      const apply = shearAll.current;
      if (!apply) return;
      apply(gsap.utils.clamp(-2.5, 2.5, velocity * -0.1));
      // Lenis never reports a native scroll end: settle on the first quiet moment
      window.clearTimeout(settle);
      settle = window.setTimeout(() => shearAll.current?.(0), 120);
    };

    let lenis: Lenis | null = null;
    let tick: ((time: number) => void) | null = null;
    const onNativeScroll = () => {
      publish(0);
      ScrollTrigger.update();
    };

    if (!reduced) {
      lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1, touchMultiplier: 1.4, anchors: { offset: -24 } });
      lenis.on("scroll", (l: Lenis) => {
        publish(l.velocity);
        shear(l.velocity);
        ScrollTrigger.update();
      });
      tick = (time: number) => lenis?.raf(time * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      // the greeting overlay holds the page still until it hands over
      if (document.documentElement.hasAttribute("data-intro")) lenis.stop();
    } else {
      window.addEventListener("scroll", onNativeScroll, { passive: true });
    }
    scrollBus.attach(lenis);
    publish(0);

    return () => {
      window.clearTimeout(settle);
      window.removeEventListener("scroll", onNativeScroll);
      if (tick) gsap.ticker.remove(tick);
      lenis?.destroy();
      scrollBus.attach(null);
    };
  }, [reducedPref]);

  // per page: start position, reveals, shear and parallax for whatever this page contains
  useEffect(() => {
    const reduced = prefersReducedMotion();

    // a new page starts at the top; back/forward keeps the position the browser restored
    if (!firstPage.current && !popped.current) scrollBus.jump(0);
    firstPage.current = false;
    popped.current = false;

    /*
     * Reveal-on-scroll with a live, frame-throttled position check — not
     * ScrollTrigger (lazily loaded sections grow the page after mount and leave
     * pre-measured trigger positions stale) and not IntersectionObserver (it
     * only reports state *changes*, so an element a fast scroll jumps clean
     * over, below-the-fold → above-the-fold in one frame, is never reported).
     * Anything whose top has crossed 92% of the viewport is revealed, which
     * includes everything already scrolled past.
     */
    const waiting = new Set<Element>();
    let ticking = false;
    const stopWatching = () => {
      window.removeEventListener("scroll", onScrollReveal);
      window.removeEventListener("resize", onScrollReveal);
    };
    const check = () => {
      ticking = false;
      const limit = window.innerHeight * 0.92;
      const batch: Element[] = [];
      for (const el of waiting) {
        const r = el.getBoundingClientRect();
        // a flipped panel lies tipped back on its bottom edge, so its projected top is far below its real one: measure up from the bottom
        const top = el instanceof HTMLElement && el.dataset.reveal === "flip" ? r.bottom - el.offsetHeight : r.top;
        if (top < limit) {
          batch.push(el);
          waiting.delete(el);
        }
      }
      // cap the batch's total stagger so a fast scroll never leaves a long hidden tail
      if (batch.length) {
        const stagger = { amount: Math.min(0.5, batch.length * 0.08) };
        const kind = (el: Element) => (el as HTMLElement).dataset.reveal;
        const masked = batch.filter((el) => kind(el) === "mask");
        const flipped = batch.filter((el) => kind(el) === "flip");
        const plain = batch.filter((el) => kind(el) !== "mask" && kind(el) !== "flip");
        if (plain.length) gsap.to(plain, { autoAlpha: 1, y: 0, duration: 1.1, ease: "expo.out", stagger, overwrite: "auto" });
        if (masked.length) gsap.to(masked, { y: 0, clipPath: MASK_OPEN, duration: 1.2, ease: "expo.out", stagger, overwrite: "auto" });
        if (flipped.length) gsap.to(flipped, { autoAlpha: 1, y: 0, rotationX: 0, duration: 1.4, ease: "expo.out", stagger, overwrite: "auto" });
      }
      if (!waiting.size) stopWatching();
    };
    function onScrollReveal() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(check);
    }

    // gsap warns about an empty target list, and not every page has every kind of reveal
    const setAll = (selector: string, vars: gsap.TweenVars) => {
      const els = document.querySelectorAll(selector);
      if (els.length) gsap.set(els, vars);
    };

    const ctx = gsap.context(() => {
      const targets = document.querySelectorAll("[data-reveal]");
      if (reduced) {
        setAll("[data-reveal]", { autoAlpha: 1, y: 0, clipPath: "none" });
        shearAll.current = null;
        return;
      }
      setAll("[data-reveal]", { autoAlpha: 0, y: 36 });
      // headings stay visible but clipped below their baseline, then wipe up as they arrive
      setAll('[data-reveal="mask"]', { autoAlpha: 1, y: 28, clipPath: MASK_CLOSED });
      // panels lie tipped back on their bottom edge and stand up as they arrive
      setAll('[data-reveal="flip"]', { y: 70, rotationX: 52, transformPerspective: 1100, transformOrigin: "50% 100%" });
      targets.forEach((el) => waiting.add(el));

      // data-velocity="0.5" halves the lean (large cards), empty means full strength (headings)
      const shears = gsap.utils.toArray<HTMLElement>("[data-velocity]").map((el) => ({ to: gsap.quickTo(el, "skewY", { duration: 0.5, ease: "power3.out" }), k: Number(el.dataset.velocity) || 1 }));
      shearAll.current = (skew) => shears.forEach(({ to, k }) => to(skew * k));
      gsap.utils.toArray<HTMLElement>("[data-parallax]").forEach((el) => {
        const amount = Number(el.dataset.parallax) || 8;
        gsap.fromTo(el, { yPercent: -amount }, { yPercent: amount, ease: "none", scrollTrigger: { trigger: el.parentElement ?? el, start: "top bottom", end: "bottom top", scrub: true } });
      });
      // data-tilt3d="16": how far (degrees) the panel is tipped back on the way in
      gsap.utils.toArray<HTMLElement>("[data-tilt3d]").forEach((el) => {
        const amount = Number(el.dataset.tilt3d) || 14;
        gsap
          .timeline({ scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: 0.5 } })
          .fromTo(el, { rotationX: amount, y: 48, transformPerspective: 1600, transformOrigin: "50% 100%" }, { rotationX: 0, y: 0, duration: 0.3, ease: "none" })
          .to(el, { rotationX: 0, duration: 0.42 })
          .to(el, { rotationX: -amount * 0.45, transformOrigin: "50% 0%", duration: 0.28, ease: "none" });
      });
    });
    if (!reduced) {
      window.addEventListener("scroll", onScrollReveal, { passive: true });
      window.addEventListener("resize", onScrollReveal, { passive: true });
      onScrollReveal();
    }
    // the new page's triggers measure against its own layout
    const settle = window.setTimeout(() => ScrollTrigger.refresh(), 60);

    return () => {
      window.clearTimeout(settle);
      stopWatching();
      shearAll.current = null;
      ctx.revert();
    };
  }, [pathname, reducedPref]);

  return <>{children}</>;
}
