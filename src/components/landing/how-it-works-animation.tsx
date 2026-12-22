"use client";

import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { stepDelay } from "@/lib/landing/how-it-works";
import { LANDING_ICONS, type LandingIconName } from "./icons";

export type HowItWorksAnimationStep = { key: string; icon: LandingIconName; title: string; description: string };

/** Pokreće se jednom kad sekcija uđe u ekran; poštuje prefers-reduced-motion. */
export function HowItWorksAnimation({ steps }: { steps: HowItWorksAnimationStep[] }) {
  const ref = useRef<HTMLOListElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.25 });
  const reduced = useReducedMotion() ?? false;
  const state = inView ? "playing" : "idle";

  return (
    <ol
      ref={ref}
      data-testid="how-it-works-steps"
      data-state={state}
      className="grid w-full max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {steps.map((step, i) => {
        const Icon = LANDING_ICONS[step.icon];
        return (
          <motion.li
            key={step.key}
            data-step={step.key}
            data-active={inView}
            initial={{ opacity: 0, y: 24 }}
            animate={inView || reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
            transition={{ duration: reduced ? 0 : 0.5, delay: stepDelay(i, reduced) }}
            className="relative flex flex-col items-center gap-3 rounded-xl border bg-card p-5 text-center"
          >
            <span className="absolute left-3 top-3 text-sm font-semibold text-muted-foreground">{i + 1}</span>
            <motion.span
              className="text-primary"
              animate={inView && !reduced ? { scale: [1, 1.2, 1] } : undefined}
              transition={{ duration: 0.6, delay: stepDelay(i, reduced) + 0.4 }}
            >
              <Icon className="size-10" />
            </motion.span>
            <h3 className="text-base font-semibold">{step.title}</h3>
            <p className="text-sm text-muted-foreground">{step.description}</p>
            {i < steps.length - 1 ? (
              <span aria-hidden="true" className="absolute -right-3 top-1/2 hidden -translate-y-1/2 text-muted-foreground lg:block">
                →
              </span>
            ) : null}
          </motion.li>
        );
      })}
    </ol>
  );
}
