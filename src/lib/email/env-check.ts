import * as Sentry from "@sentry/nextjs";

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
