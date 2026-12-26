import * as Sentry from "@sentry/nextjs";

type Cause = { name?: unknown; code?: unknown; status?: unknown };

/** Samo kratke oznake (npr. PGRST301, 57014, AuthRetryableFetchError); slobodan tekst može nositi lične podatke. */
const LABEL = /^[A-Za-z0-9_]{1,60}$/;

/**
 * F206/F226 (AS-167): prijavljuje obrađen infrastrukturni kvar koji korisnik vidi samo kao opštu poruku.
 * Šalje se fiksan naslov i naziv/kod/status greške, nikad njena poruka ni detalji (mogu sadržati email ili unos).
 * Koristi ga browser; na serveru koristiti `@/lib/report-failure` (isto, plus flush).
 * Uređaj bez mreže nije kvar servisa: tada se ne prijavljuje ništa.
 */
export function reportFailure(message: string, cause?: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return false;
  const c = (cause ?? {}) as Cause;
  const tags: Record<string, string> = { area: "infrastructure" };
  for (const [tag, value] of [["error_name", c.name], ["error_code", c.code], ["http_status", c.status]] as const) {
    const text = typeof value === "number" ? String(value) : value;
    if (typeof text === "string" && LABEL.test(text)) tags[tag] = text;
  }
  Sentry.captureException(new Error(message), { tags, fingerprint: [message] });
  return true;
}
