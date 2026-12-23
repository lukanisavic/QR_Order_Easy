import type { SiteConfig } from "@/config/site";
import { TRIAL_DAYS } from "@/lib/admin/venue-decision";

export type PricingContact = { key: "phone" | "email" | "instagram"; label: string; href: string };

export type PricingData = {
  /** Mjesečna cijena u eurima (samo broj kako je u okruženju) ili null ako nije podešena. */
  priceEur: string | null;
  trialDays: number;
  contacts: PricingContact[];
};

/** Čista funkcija: cijena i kontakti iz konfiguracije, dužina probe iz iste konstante koju koristi aplikacija. */
export function buildPricing(cfg: Pick<SiteConfig, "subscriptionPriceEur" | "contactEmail" | "contactPhone" | "instagramUrl">): PricingData {
  const contacts: PricingContact[] = [];
  if (cfg.contactPhone) contacts.push({ key: "phone", label: cfg.contactPhone, href: `tel:${cfg.contactPhone.replace(/[^\d+]/g, "")}` });
  if (cfg.contactEmail) contacts.push({ key: "email", label: cfg.contactEmail, href: `mailto:${cfg.contactEmail}` });
  if (cfg.instagramUrl) contacts.push({ key: "instagram", label: "Instagram", href: cfg.instagramUrl });
  return { priceEur: cfg.subscriptionPriceEur || null, trialDays: TRIAL_DAYS, contacts };
}
