import * as Sentry from "@sentry/nextjs";
import { after } from "next/server";
import { reportFailure as capture } from "@/lib/report-failure-client";

type Cause = { status?: unknown };

/** Serverska prijava obrađenog kvara (F206): događaj kao u `report-failure-client`, zatim flush. */
export function reportFailure(message: string, cause?: unknown) {
  if (!capture(message, cause)) return;
  try {
    after(() => Sentry.flush(2000)); // serverless: funkcija ne smije stati prije slanja
  } catch {
    // izvan zahtjeva (testovi, skripte) nema šta da se čeka
  }
}

/** Storage: nepostojeći ili nedostupan fajl je običan odgovor; 5xx i mreža (StorageUnknownError) su kvar. */
export function isStorageOutage(error: unknown): boolean {
  const e = (error ?? {}) as { name?: unknown; status?: unknown };
  return e.name === "StorageUnknownError" || (typeof e.status === "number" && (e.status === 0 || e.status >= 500));
}

/**
 * Da li je greška auth klijenta kvar servisa, a ne običan odgovor (neprijavljen posjetilac, istekla ili
 * opozvana sesija, pogrešna lozinka su 4xx). Bez statusa (mreža, neočekivan odgovor) i 5xx jesu kvar.
 */
export function isAuthOutage(error: unknown): boolean {
  if (!error) return false;
  const status = (error as Cause).status;
  return typeof status !== "number" || status === 0 || status >= 500;
}
