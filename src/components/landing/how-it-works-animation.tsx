"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { stepDelay } from "@/lib/landing/how-it-works";
import { PhoneFrame } from "./mock/phone-frame";

export type HowItWorksAnimationStep = { key: string; title: string; description: string; screenLabel: string; screen: ReactNode };

export const STEP_SWITCH_MS = 2500;

/**
 * AS-005: koraci se pojave kad sekcija uđe u ekran, a telefon ih redom pokazuje (skeniraj, izaberi, poruči, osoblje).
 * Klik na korak ga bira i zaustavlja smjenjivanje; van ekrana i uz smanjeno kretanje ništa se ne smjenjuje.
 */
export function HowItWorksAnimation({ steps }: { steps: HowItWorksAnimationStep[] }) {
  const ref = useRef<HTMLOListElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.25 });
  const onScreen = useInView(root, { amount: 0.2 });
  const reduced = useReducedMotion() ?? false;
  const state = inView ? "playing" : "idle";
  const [current, setCurrent] = useState(0);
  const [picked, setPicked] = useState(false);
  const running = onScreen && !reduced;

  useEffect(() => {
    if (!running || picked) return;
    const id = window.setInterval(() => setCurrent((c) => (c + 1) % steps.length), STEP_SWITCH_MS);
    return () => window.clearInterval(id);
  }, [running, picked, steps.length]);

  return (
    <div ref={root} data-running={running} className="mt-12 flex flex-wrap items-center justify-center gap-x-[90px] gap-y-12">
      <PhoneFrame label={steps[current].screenLabel}>
        <div className="relative h-full">
          {steps.map((step, i) => (
            <div
              key={step.key}
              data-phone-screen={step.key}
              data-shown={i === current}
              className={`absolute inset-0 transition-[opacity,visibility] duration-200 ${i === current ? "" : "invisible opacity-0"}`}
            >
              {step.screen}
            </div>
          ))}
        </div>
      </PhoneFrame>
      <ol ref={ref} data-testid="how-it-works-steps" data-state={state} className="flex min-w-0 flex-[0_1_560px] flex-col">
        {steps.map((step, i) => (
          <motion.li
            key={step.key}
            data-step={step.key}
            data-active={inView}
            initial={{ opacity: 0, y: 24 }}
            animate={inView || reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
            transition={{ duration: reduced ? 0 : 0.5, delay: stepDelay(i, reduced) }}
            className="relative grid grid-cols-[58px_minmax(0,1fr)] items-start gap-[18px] border-t-[1.5px] border-[#c3cad6] py-5"
          >
            <span
              data-step-number
              className={`flex size-[52px] items-center justify-center rounded-2xl text-[23px] font-bold transition-colors ${i === current ? "bg-brand-orange" : "bg-[#dce1e9]"}`}
            >
              {i + 1}
            </span>
            <div>
              <h3 className="text-[25px] font-bold leading-[1.25]">
                {/* cijeli red je cilj za dodir */}
                <button
                  type="button"
                  aria-pressed={i === current}
                  onClick={() => {
                    setPicked(true);
                    setCurrent(i);
                  }}
                  className="block min-h-11 w-full cursor-pointer text-left after:absolute after:inset-0"
                >
                  {step.title}
                </button>
              </h3>
              <p className="text-[18px] leading-[1.45] text-[#3c475a]">{step.description}</p>
            </div>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}
