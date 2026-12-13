const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
export const TABLE_TOKEN_LENGTH = 22;
export const TABLE_TOKEN_RE = /^[0-9A-Za-z]{22}$/;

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

/** Adresa u QR kodu zavisi samo od sajta i tokena (nikad od naziva, cijena ili menija). */
export function tableUrl(token: string, site: string | undefined = process.env.NEXT_PUBLIC_SITE_URL): string {
  return `${(site ?? "").replace(/\/+$/, "")}/m/${token}`;
}
