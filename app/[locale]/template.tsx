"use client";

import gsap from "gsap";
import { useEffect, useRef, type ReactNode } from "react";
import { prefersReducedMotion } from "@/lib/device";

/** The first page of a visit already has its own entrance (the hero, the greeting). */
let firstRender = true;

/*
 * Page transition. A template (unlike the layout) mounts afresh on every
 * navigation, so each new page rises out of a slight tilt into place. The
 * transform is cleared the moment it ends: a transformed ancestor would
 * otherwise become the containing block for the page's sticky scroll scenes.
 */
export default function Template({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const skip = firstRender;
    firstRender = false;
    if (!el || skip || prefersReducedMotion()) return;
    const tween = gsap.fromTo(
      el,
      { autoAlpha: 0, y: 40, rotationX: 5, transformPerspective: 1400, transformOrigin: "50% 0%" },
      { autoAlpha: 1, y: 0, rotationX: 0, duration: 0.85, ease: "expo.out", clearProps: "transform,opacity,visibility" },
    );
    return () => {
      tween.kill();
      gsap.set(el, { clearProps: "transform,opacity,visibility" });
    };
  }, []);

  return <div ref={ref}>{children}</div>;
}
