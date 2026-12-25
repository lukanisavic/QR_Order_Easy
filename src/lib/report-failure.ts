import * as Sentry from "@sentry/nextjs";
import { after } from "next/server";

type Cause = { name?: unknown; code?: unknown; status?: unknown };

/** Samo kratke oznake (npr. PGRST301, 57014, AuthRetryableFetchError); slobodan tekst može nositi lične podatke. */
const LABEL = /^[A-Za-z0-9_]{1,60}$/;

/**
 * F206 (AS-167): prijavljuje obrađen infrastrukturni kvar (baza, auth, mreža) koji korisnik vidi samo kao opštu poruku.
 * Šalje se fiksan naslov i naziv/kod/status greške, nikad njena poruka ni detalji (mogu sadržati email ili unos).
 */
export function reportFailure(message: string, cause?: unknown) {
  const c = (cause ?? {}) as Cause;
  const tags: Record<string, string> = { area: "infrastructure" };
  for (const [tag, value] of [["error_name", c.name], ["error_code", c.code], ["http_status", c.status]] as const) {
    const text = typeof value === "number" ? String(value) : value;
    if (typeof text === "string" && LABEL.test(text)) tags[tag] = text;
  }
  Sentry.captureException(new Error(message), { tags, fingerprint: [message] });
  try {
    after(() => Sentry.flush(2000)); // serverless: funkcija ne smije stati prije slanja
  } catch {
    // izvan zahtjeva (testovi, skripte) nema šta da se čeka
  }
}

/**
 * Da li je greška auth klijenta kvar servisa, a ne običan odgovor (neprijavljen posjetilac, istekla ili opozvana
 * sesija, pogrešna lozinka su 4xx). Bez statusa (mreža, neočekivan odgovor) i 5xx jesu kvar.
 */
export function isAuthOutage(error: unknown): boolean {
  if (!error) return false;
  const status = (error as Cause).status;
  return typeof status !== "number" || status === 0 || status >= 500;
}
