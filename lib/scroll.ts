"use client";

import type Lenis from "lenis";

/**
 * Module-level handle to the single Lenis instance so any component can
 * scroll, pause or resume without prop-drilling. Falls back to native
 * scrolling when Lenis is disabled (reduced motion).
 */
let lenis: Lenis | null = null;

export const scrollBus = {
  attach(instance: Lenis | null) {
    lenis = instance;
  },
  to(target: string | HTMLElement | number, offset = -24) {
    if (lenis) {
      lenis.scrollTo(target, { offset, duration: 1.4 });
      return;
    }
    const el = typeof target === "string" ? document.querySelector(target) : typeof target === "number" ? null : target;
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    else if (typeof target === "number") window.scrollTo({ top: target, behavior: "smooth" });
  },
  /** Instant jump, no easing: used when a new page arrives. */
  jump(top: number) {
    if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
    else window.scrollTo({ top, behavior: "instant" });
  },
  /** Instant relative scroll (dragging a scene that is driven by the scroll position). */
  by(delta: number) {
    if (lenis) lenis.scrollTo(lenis.scroll + delta, { immediate: true, force: true });
    else window.scrollBy({ top: delta, behavior: "instant" });
  },
  /**
   * Scroll to `top` at a constant speed over `seconds`: a scrubbed timeline
   * then plays like a film. Returns false without smooth scrolling.
   */
  play(top: number, seconds: number, onDone?: () => void) {
    if (!lenis) return false;
    lenis.scrollTo(top, { duration: seconds, easing: (t: number) => t, force: true, onComplete: () => onDone?.() });
    return true;
  },
  /** Stop a programmatic scroll where it is. */
  halt() {
    if (lenis) lenis.scrollTo(lenis.scroll, { immediate: true, force: true });
  },
  stop() {
    lenis?.stop();
  },
  start() {
    lenis?.start();
  },
};
