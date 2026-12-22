import type { LandingIconName } from "@/components/landing/icons";

/** Koraci sekcije „Kako funkcioniše“: skeniraj QR → izaberi → poruči → osoblje dobija porudžbinu. */
export const HOW_IT_WORKS_STEPS = [
  { key: "scan", icon: "qr" },
  { key: "choose", icon: "menu" },
  { key: "order", icon: "cart" },
  { key: "receive", icon: "bell" },
] as const satisfies ReadonlyArray<{ key: string; icon: LandingIconName }>;

export type HowItWorksStepKey = (typeof HOW_IT_WORKS_STEPS)[number]["key"];

export const STEP_DELAY_S = 0.7;

/** Kašnjenje početka animacije koraka (sekunde); reduced motion = bez kašnjenja. */
export function stepDelay(index: number, reduced: boolean): number {
  return reduced ? 0 : index * STEP_DELAY_S;
}
