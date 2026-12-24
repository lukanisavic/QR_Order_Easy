import * as Sentry from "@sentry/nextjs";
import { normalizeInstagram, whatsappLink } from "@/config/site";

const REQUIRED = ["CONTACT_TO_EMAIL", "CONTACT_FROM_EMAIL", "RESEND_API_KEY"] as const;

/** Imena nedostajućih env varijabli za kontakt email (samo imena, nikad vrijednosti). */
export function missingContactEnv(env: Record<string, string | undefined> = process.env): string[] {
  return REQUIRED.filter((k) => !env[k]);
}

/** Pri startu servera u produkciji upozori ako kontakt email nije podešen. */
export function warnIfContactEmailMisconfigured(env: Record<string, string | undefined> = process.env): string[] {
  const missing = missingContactEnv(env);
  if (missing.length > 0 && env.NODE_ENV === "production") {
    console.warn(`[contact-email] nedostaje u produkciji: ${missing.join(", ")}`);
    Sentry.captureMessage("contact email env missing in production", { level: "warning", tags: { area: "contact_email", missing: missing.join(",") } });
  }
  return missing;
}

/**
 * Imena javnih env varijabli za dugmad društvenih mreža čija NORMALIZOVANA vrijednost je prazna (samo imena):
 * nepostavljena i postavljena-ali-neispravna vrijednost (npr. lokalni telefon, "instagram.com/p") se isto računaju kao nedostajuće.
 */
export function missingSocialEnv(env: Record<string, string | undefined> = process.env): string[] {
  const missing: string[] = [];
  if (!normalizeInstagram(env.NEXT_PUBLIC_INSTAGRAM_URL ?? "")) missing.push("NEXT_PUBLIC_INSTAGRAM_URL");
  if (!whatsappLink(env.NEXT_PUBLIC_CONTACT_PHONE ?? "")) missing.push("NEXT_PUBLIC_CONTACT_PHONE");
  return missing;
}

/** Pri startu u produkciji upozori da dugmad Instagram/WhatsApp/Viber neće biti prikazana. */
export function warnIfSocialMisconfigured(env: Record<string, string | undefined> = process.env): string[] {
  const missing = missingSocialEnv(env);
  if (missing.length > 0 && env.NODE_ENV === "production") {
    console.warn(`[social-links] nedostaje u produkciji: ${missing.join(", ")}`);
    Sentry.captureMessage("social links env missing in production", { level: "warning", tags: { area: "social_links", missing: missing.join(",") } });
  }
  return missing;
}
