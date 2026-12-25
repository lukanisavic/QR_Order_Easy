import { venueSlug } from "@/lib/guest/address";
import { TABLE_TOKEN_LENGTH, TABLE_TOKEN_RE } from "./token-format";

export { TABLE_TOKEN_LENGTH, TABLE_TOKEN_RE };

const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

/** Nasumičan token stola: 22 znaka base62 iz crypto.getRandomValues (bez modulo pristrasnosti). */
export function generateTableToken(random: (a: Uint8Array) => Uint8Array = (a) => crypto.getRandomValues(a)): string {
  let out = "";
  while (out.length < TABLE_TOKEN_LENGTH) {
    const bytes = random(new Uint8Array(32));
    for (const b of bytes) {
      if (b < 248 && out.length < TABLE_TOKEN_LENGTH) out += ALPHABET[b % 62];
    }
  }
  return out;
}

/**
 * Stara adresa /m/<token> (kodovi štampani prije F215) zavisi samo od sajta i tokena i radi zauvijek.
 * Bez adrese sajta baca grešku (nema relativnih adresa u QR-u).
 */
export function tableUrl(token: string, site: string | undefined = process.env.NEXT_PUBLIC_SITE_URL, production: boolean = process.env.NODE_ENV === "production"): string {
  const base = (site ?? "").trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[^/]+/i.test(base)) throw new Error("NEXT_PUBLIC_SITE_URL mora biti apsolutna adresa (http/https)");
  // U produkcijskom build-u adresa u štampanom QR kodu mora biti https (osim lokalnog hosta za probu).
  if (production && !/^https:\/\//i.test(base) && !/^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(base)) {
    throw new Error("NEXT_PUBLIC_SITE_URL mora biti https u produkciji");
  }
  return `${base}/m/${token}`;
}

/**
 * F215 (AS-205): adresa za novi QR, PNG i PDF: /<naziv-lokala>/<kod>. Kod drugog oblika (stari 64-hex) proxy ne bi
 * prepoznao, pa za njega ostaje /m/<token>.
 */
export function menuUrl(token: string, venueName: string, site?: string, production?: boolean): string {
  const legacy = tableUrl(token, site, production);
  if (!TABLE_TOKEN_RE.test(token)) return legacy;
  return `${legacy.slice(0, -`/m/${token}`.length)}/${venueSlug(venueName)}/${token}`;
}
