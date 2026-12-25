import type { SiteConfig } from "@/config/site";
import { TRIAL_DAYS } from "@/lib/admin/venue-decision";

export type PricingData = {
  /** Mjesečna cijena u eurima kao broj (formatira se po jeziku u poruci) ili null ako nije podešena ili je neispravna. */
  priceEur: number | null;
  trialDays: number;
};

/** Čista funkcija: cijena iz konfiguracije, dužina probe iz iste konstante koju koristi aplikacija. */
export function buildPricing(cfg: Pick<SiteConfig, "subscriptionPriceEur">): PricingData {
  return { priceEur: cfg.subscriptionPriceEur && Number(cfg.subscriptionPriceEur) > 0 ? Number(cfg.subscriptionPriceEur) : null, trialDays: TRIAL_DAYS };
}
