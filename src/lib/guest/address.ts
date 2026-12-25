/**
 * F215 (AS-205): adresa gostovog menija /<naziv-lokala>/<kod-stola>.
 * Lokal i sto određuje SAMO kod; naziv je ukras (računa se iz imena lokala, nema kolone u bazi), pa stari ili pogrešan
 * naziv i dalje otvara pravi meni. Proxy takvu adresu interno prepisuje na /m/<kod> (štampani kodovi), bez preusmjerenja.
 * Čiste funkcije: koriste ih proxy, i18n i panel.
 */
import { TABLE_TOKEN_RE } from "@/lib/qr/token-format";

/** Duži naziv bi QR kod učinio gušćim na štampanoj kartici. */
export const SLUG_MAX = 40;
export const FALLBACK_SLUG = "lokal";

/**
 * Prvi segmenti koji pripadaju aplikaciji (src/app i public), nikad lokalu.
 * Test tests/unit/AS-205-F215-address.test.ts čita src/app i public i pada kad nova ruta nije na spisku.
 */
export const RESERVED_SEGMENTS: ReadonlySet<string> = new Set([
  "admin", "api", "dev", "iskljucen", "m", "na-cekanju", "nalog", "odbijen", "osoblje", "panel", "prijava", "registracija",
  "fonts", "galerija", "zvuk",
]);

/** Ime lokala u dio adrese: č,ć→c, š→s, ž→z, đ→dj, ostalo crtica. */
export function venueSlug(name: string): string {
  const slug = name
    .replace(/[Đđ]/g, "dj") // nema dekompoziciju
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/, "");
  if (!slug) return FALLBACK_SLUG;
  return RESERVED_SEGMENTS.has(slug) ? `${slug}-${FALLBACK_SLUG}` : slug;
}

/** Za /<naziv>/<kod> vraća unutrašnju putanju /m/<kod>; za sve ostalo null. */
export function guestRewritePath(pathname: string): string | null {
  const [root, segment, token, ...rest] = pathname.split("/");
  if (root !== "" || rest.length > 0 || !segment || !TABLE_TOKEN_RE.test(token ?? "")) return null;
  let name = segment;
  try {
    name = decodeURIComponent(segment);
  } catch {
    // neispravno kodiranje: koristi sirovu vrijednost
  }
  // tačka/donja crta na početku: interne i .well-known putanje
  if (/^[._]|[\\/]/.test(name) || RESERVED_SEGMENTS.has(name.toLowerCase())) return null;
  return `/m/${token}`;
}
