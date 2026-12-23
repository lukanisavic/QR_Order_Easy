import type { SiteConfig } from "@/config/site";

export type SocialLink = { key: "instagram" | "whatsapp" | "viber"; href: string };

/** Čista funkcija: samo podešeni kanali, redom Instagram, WhatsApp, Viber. Prazno = nema dugmeta. */
export function buildSocialLinks(cfg: Pick<SiteConfig, "instagramUrl" | "whatsappUrl" | "viberUrl">): SocialLink[] {
  const out: SocialLink[] = [];
  if (cfg.instagramUrl) out.push({ key: "instagram", href: cfg.instagramUrl });
  if (cfg.whatsappUrl) out.push({ key: "whatsapp", href: cfg.whatsappUrl });
  if (cfg.viberUrl) out.push({ key: "viber", href: cfg.viberUrl });
  return out;
}
