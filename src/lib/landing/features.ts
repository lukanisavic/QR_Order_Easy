import type { LandingIconName } from "@/components/landing/icons";

/** Funkcije sekcije „Šta dobijate“ (redoslijed prikaza). */
export const LANDING_FEATURES = [
  { key: "menu", icon: "menu" },
  { key: "qr", icon: "qr" },
  { key: "orders", icon: "bell" },
  { key: "stats", icon: "chart" },
  { key: "staff", icon: "staff" },
] as const satisfies ReadonlyArray<{ key: string; icon: LandingIconName }>;

export type LandingFeatureKey = (typeof LANDING_FEATURES)[number]["key"];
