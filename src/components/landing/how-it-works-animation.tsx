"use client";

import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { stepDelay } from "@/lib/landing/how-it-works";

export type HowItWorksAnimationStep = { key: string; title: string; description: string };

/** Pokreće se jednom kad sekcija uđe u ekran; poštuje prefers-reduced-motion. */
export function HowItWorksAnimation({ steps }: { steps: HowItWorksAnimationStep[] }) {
  const ref = useRef<HTMLOListElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.25 });
  const reduced = useReducedMotion() ?? false;
  const state = inView ? "playing" : "idle";

  return (
    <ol ref={ref} data-testid="how-it-works-steps" data-state={state} className="flex min-w-0 flex-[0_1_560px] flex-col">
      {steps.map((step, i) => (
        <motion.li
          key={step.key}
          data-step={step.key}
          data-active={inView}
          initial={{ opacity: 0, y: 24 }}
          animate={inView || reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
          transition={{ duration: reduced ? 0 : 0.5, delay: stepDelay(i, reduced) }}
          className="grid grid-cols-[58px_minmax(0,1fr)] items-start gap-[18px] border-t-[1.5px] border-[#c3cad6] py-5"
        >
          {/* Telefon pored pokazuje prvi korak, pa je on istaknut. */}
          <motion.span
            data-step-number
            className={`flex size-[52px] items-center justify-center rounded-2xl text-[23px] font-bold ${i === 0 ? "bg-brand-orange" : "bg-[#dce1e9]"}`}
            animate={inView && !reduced ? { scale: [1, 1.15, 1] } : undefined}
            transition={{ duration: 0.6, delay: stepDelay(i, reduced) + 0.4 }}
          >
            {i + 1}
          </motion.span>
          <div>
            <h3 className="text-[25px] font-bold leading-[1.25]">{step.title}</h3>
            <p className="mt-[5px] text-[18px] leading-[1.45] text-[#3c475a]">{step.description}</p>
          </div>
        </motion.li>
      ))}
    </ol>
  );
}
