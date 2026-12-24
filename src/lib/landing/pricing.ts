import type { SiteConfig } from "@/config/site";
import { TRIAL_DAYS } from "@/lib/admin/venue-decision";

export type PricingContact = { key: "phone" | "email" | "instagram"; label: string; href: string };

export type PricingData = {
  /** Mjesečna cijena u eurima kao broj (formatira se po jeziku u poruci) ili null ako nije podešena ili je neispravna. */
  priceEur: number | null;
  trialDays: number;
  contacts: PricingContact[];
};

/** Čista funkcija: cijena i kontakti iz konfiguracije, dužina probe iz iste konstante koju koristi aplikacija. */
export function buildPricing(cfg: Pick<SiteConfig, "subscriptionPriceEur" | "contactEmail" | "contactPhone" | "instagramUrl">): PricingData {
  const contacts: PricingContact[] = [];
  if (cfg.contactPhone) contacts.push({ key: "phone", label: cfg.contactPhone, href: `tel:${cfg.contactPhone.replace(/[^\d+]/g, "")}` });
  if (cfg.contactEmail) contacts.push({ key: "email", label: cfg.contactEmail, href: `mailto:${cfg.contactEmail}` });
  if (cfg.instagramUrl) contacts.push({ key: "instagram", label: "Instagram", href: cfg.instagramUrl });
  return { priceEur: cfg.subscriptionPriceEur && Number(cfg.subscriptionPriceEur) > 0 ? Number(cfg.subscriptionPriceEur) : null, trialDays: TRIAL_DAYS, contacts };
}
