"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "motion/react";
import type { SceneState } from "@/lib/landing/scene";
import { VenueArt, type BubbleText } from "./venue-art";
import { CONTAINER, H2 } from "./styles";

export const SCENE_SWITCH_MS = 5500;

export type VenueCopy = Record<SceneState, { label: string; title: string; text: string }>;

const STATES: readonly SceneState[] = ["before", "after"];

/**
 * AS-195: scena se sama smjenjuje dok je na ekranu; dugmad biraju stanje i zaustavljaju smjenjivanje.
 * AS-197: uz smanjeno kretanje ništa se ne pokreće, a oba stanja se biraju dugmadima.
 */
export function VenueStage({ copy, bubbles, groupLabel }: { copy: VenueCopy; bubbles: readonly BubbleText[]; groupLabel: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.2 });
  const reduced = useReducedMotion() ?? false;
  const [scene, setScene] = useState<SceneState>("before");
  const [picked, setPicked] = useState(false);
  const running = inView && !reduced;

  useEffect(() => {
    if (!running || picked) return;
    const id = window.setInterval(() => setScene((s) => (s === "before" ? "after" : "before")), SCENE_SWITCH_MS);
    return () => window.clearInterval(id);
  }, [running, picked]);

  return (
    <div
      ref={ref}
      data-testid="venue-stage"
      data-scene={scene}
      data-running={running}
      className={`${CONTAINER} flex flex-wrap items-center gap-[30px] py-[90px] max-sm:px-4 max-sm:py-16`}
    >
      {/* Bez JavaScripta dugmad ne rade, pa se prikazuju oba teksta. */}
      <noscript>
        <style>{"[data-scene-copy]{visibility:visible!important;grid-area:auto!important}[data-scene-buttons]{display:none!important}"}</style>
      </noscript>
      <div className="min-w-0 flex-[1_1_300px] max-sm:px-4">
        <div className="grid">
          {STATES.map((state) => (
            <div key={state} data-scene-copy={state} className={`[grid-area:1/1] ${state === scene ? "" : "invisible"}`}>
              <h2 className={H2}>{copy[state].title}</h2>
              <p className="mt-5 text-[20px] text-brand-navy-muted">{copy[state].text}</p>
            </div>
          ))}
        </div>
        <div data-scene-buttons role="group" aria-label={groupLabel} className="mt-[30px] inline-grid grid-cols-[auto_auto] gap-1 rounded-[14px] border-[1.5px] border-[#4a5870] p-1">
          {STATES.map((state) => (
            <button
              key={state}
              type="button"
              aria-pressed={state === scene}
              onClick={() => {
                setPicked(true);
                setScene(state);
              }}
              className={`min-h-[46px] cursor-pointer rounded-[10px] px-5 text-[16px] font-bold transition-colors ${
                state !== scene ? "text-white hover:bg-white/10" : state === "before" ? "bg-white text-brand-navy" : "bg-brand-orange text-brand-navy"
              }`}
            >
              {copy[state].label}
            </button>
          ))}
        </div>
      </div>
      <div className="min-w-0 flex-[1_1_100%] min-[1100px]:flex-[0_1_720px]">
        <VenueArt texts={bubbles} />
      </div>
    </div>
  );
}
