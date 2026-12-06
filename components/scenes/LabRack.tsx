"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { playCue } from "@/lib/audio";
import { prefersReducedMotion } from "@/lib/device";
import { useSceneStore } from "@/lib/store";

gsap.registerPlugin(ScrollTrigger);

export interface RackUnit<Id extends string> {
  id: Id;
  icon: ReactNode;
  label: string;
}

/*
 * Labs: the labs as units in an equipment rack beside the console they run
 * in. When the section comes into view the rack swings round to face the
 * console, the units slide out to flush and their LEDs come on one by one,
 * and the console tilts up from the desk; after that the rack keeps a slight
 * tilt that follows the scroll and the cursor. Picking a lab pulls its unit
 * out of the rack and slides its panel into the console like a drawer.
 *
 * The rack is the tab list: arrow keys, Home and End move along it. Reduced
 * motion (and the server) get the same rack and console, already in place.
 */
export default function LabRack<Id extends string>({
  units,
  active,
  onSelect,
  label,
  children,
}: {
  units: RackUnit<Id>[];
  active: Id;
  onSelect: (id: Id) => void;
  label: string;
  children: ReactNode;
}) {
  const scene = useRef<HTMLDivElement>(null);
  const rack = useRef<HTMLDivElement>(null);
  const reducedPref = useSceneStore((s) => s.reducedMotion);
  const [still, setStill] = useState(true);
  useEffect(() => setStill(prefersReducedMotion()), [reducedPref]);

  // the entrance plays once the scene is in view; the tilt follows the scroll after that
  useEffect(() => {
    const el = scene.current;
    if (still || !el) return;
    const boot = { e: 0 };
    const write = () => el.style.setProperty("--e", boot.e.toFixed(4));
    write();
    const tween = gsap.to(boot, { e: 1, duration: 1.7, ease: "power3.out", paused: true, onUpdate: write });
    const enter = ScrollTrigger.create({ trigger: el, start: "top 88%", end: "max", onEnter: () => tween.play() });
    const tilt = ScrollTrigger.create({
      trigger: el,
      start: "top bottom",
      end: "bottom top",
      onUpdate: (self) => el.style.setProperty("--s", self.progress.toFixed(4)),
      onRefresh: (self) => el.style.setProperty("--s", self.progress.toFixed(4)),
    });
    // already scrolled past the start (a deep link, a reload further down)
    if (enter.progress > 0) tween.play();
    return () => {
      enter.kill();
      tilt.kill();
      tween.kill();
      el.style.removeProperty("--e");
      el.style.removeProperty("--s");
    };
  }, [still]);

  // the rack leans towards the cursor
  useEffect(() => {
    const el = rack.current;
    if (still || !el) return;
    const lean = { x: 0, y: 0 };
    const write = () => {
      el.style.setProperty("--lx", `${lean.x.toFixed(2)}deg`);
      el.style.setProperty("--ly", `${lean.y.toFixed(2)}deg`);
    };
    const toX = gsap.quickTo(lean, "x", { duration: 0.9, ease: "power3.out", onUpdate: write });
    const toY = gsap.quickTo(lean, "y", { duration: 0.9, ease: "power3.out", onUpdate: write });
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      toX(((e.clientX - r.left) / r.width - 0.5) * 12);
      toY(-((e.clientY - r.top) / r.height - 0.5) * 8);
    };
    const leave = () => {
      toX(0);
      toY(0);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      gsap.killTweensOf(lean);
      el.style.removeProperty("--lx");
      el.style.removeProperty("--ly");
    };
  }, [still]);

  const select = (id: Id) => {
    if (id !== active) playCue("click");
    onSelect(id);
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const n = units.length;
    const i = units.findIndex((u) => u.id === active);
    const next =
      e.key === "ArrowDown" || e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowUp" || e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    const unit = units[next];
    if (!unit) return;
    e.preventDefault();
    playCue("key");
    onSelect(unit.id);
    document.getElementById(`labtab-${unit.id}`)?.focus();
  };

  return (
    <div ref={scene} data-still={still} className="lab-scene grid gap-8 lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:gap-12">
      <div ref={rack} className="lab-rack lg:sticky lg:top-28 lg:self-start">
        <div role="tablist" aria-label={label} onKeyDown={onKey} className="lab-rack-body">
          {units.map((unit, i) => (
            <button
              key={unit.id}
              type="button"
              role="tab"
              id={`labtab-${unit.id}`}
              aria-selected={unit.id === active}
              aria-controls={`labpanel-${unit.id}`}
              tabIndex={unit.id === active ? 0 : -1}
              onClick={() => select(unit.id)}
              onMouseEnter={() => playCue("hover")}
              className="lab-unit"
              style={{ "--i": i } as CSSProperties}
            >
              <span aria-hidden className="lab-led" />
              <span aria-hidden className="lab-unit-no">
                U{String(i + 1).padStart(2, "0")}
              </span>
              <span aria-hidden className="lab-unit-icon">
                {unit.icon}
              </span>
              <span className="lab-unit-label">{unit.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="lab-console glass-strong noise overflow-hidden">
        {/* a new key per lab, so each one slides in */}
        <div key={active} id={`labpanel-${active}`} role="tabpanel" aria-labelledby={`labtab-${active}`} className="lab-drawer p-6 sm:p-9">
          {children}
        </div>
      </div>
    </div>
  );
}
