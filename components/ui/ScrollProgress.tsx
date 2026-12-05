"use client";

import { useEffect, useRef } from "react";
import { useSceneStore } from "@/lib/store";

/**
 * Hairline at the top edge showing how far down the page the visitor is.
 * Driven straight from the store's scroll metrics, never through React state.
 */
export default function ScrollProgress() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const apply = (progress: number) => {
      if (bar.current) bar.current.style.transform = `scaleX(${progress})`;
    };
    apply(useSceneStore.getState().scroll.progress);
    return useSceneStore.subscribe((s) => apply(s.scroll.progress));
  }, []);
  return <div ref={bar} aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 origin-left scale-x-0 bg-neon/80" />;
}
