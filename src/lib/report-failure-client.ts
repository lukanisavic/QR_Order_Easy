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

/**
 * F229 (AS-167): prijava za učitavanje koje se ponavlja samo od sebe. Jedan promašaj je prolazan; prijavljuje se drugi
 * zaredom, jednom po prekidu (kao broj aktivnih porudžbina, F226). Kada korisnik sam zatraži učitavanje (`asked`),
 * prijavljuje se već prvi promašaj. Uspjeh (`record()` bez uzroka) zatvara prekid; promašaji bez mreže se ne broje.
 */
export function createOutageReporter(message: string): { record: (cause?: unknown, asked?: boolean) => void } {
  let failures = 0;
  let reported = false;
  return {
    record(cause, asked = false) {
      if (cause === undefined) {
        failures = 0;
        reported = false;
        return;
      }
      if (navigator.onLine === false) return;
      failures += 1;
      if (reported || (failures < 2 && !asked)) return;
      reported = reportFailure(message, cause);
    },
  };
}
