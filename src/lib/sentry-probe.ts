import { timingSafeEqual } from "node:crypto";

/** Provjera tajnog tokena probe rute. Bez postavljenog SENTRY_PROBE_TOKEN ruta je uvijek isključena. */
export function isProbeAuthorized(provided: string | null | undefined, expected = process.env.SENTRY_PROBE_TOKEN): boolean {
  if (!expected || expected.trim().length < 16 || !provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Oznaka probe: samo slova, brojevi i crtice (ide u Sentry tag; bez ličnih podataka). */
export function sanitizeProbeId(raw: string | null | undefined): string | null {
  const v = (raw ?? "").trim();
  return /^[A-Za-z0-9-]{6,64}$/.test(v) ? v : null;
}
