import { phoneDigits, type SiteConfig } from "@/config/site";

export type SocialLink = { key: "email" | "phone" | "instagram" | "whatsapp"; href: string };

/** Čista funkcija: samo podešeni kanali, redom mejl, poziv, Instagram, WhatsApp (AS-194). Prazno = nema ikonice. */
export function buildSocialLinks(cfg: Pick<SiteConfig, "contactEmail" | "contactPhone" | "instagramUrl" | "whatsappUrl">): SocialLink[] {
  const out: SocialLink[] = [];
  if (cfg.contactEmail) out.push({ key: "email", href: `mailto:${cfg.contactEmail}` });
  if (cfg.contactPhone) {
    const digits = phoneDigits(cfg.contactPhone);
    out.push({ key: "phone", href: `tel:${digits ? `+${digits}` : cfg.contactPhone.replace(/[^\d+]/g, "")}` });
  }
  if (cfg.instagramUrl) out.push({ key: "instagram", href: cfg.instagramUrl });
  if (cfg.whatsappUrl) out.push({ key: "whatsapp", href: cfg.whatsappUrl });
  return out;
}
