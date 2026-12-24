/** IPv6 se grupiše po /64 (jedan korisnik/mreža ima cijeli /64); IPv4-mapirane adrese postaju IPv4. */
export function normalizeIp(raw: string): string {
  const ip = raw.trim().replace(/^\[|\]$/g, "").split("%")[0].toLowerCase();
  if (!ip.includes(":")) return ip;
  const mapped = /^(?:0{0,4}:){2,5}(?:ffff:)?(\d{1,3}(?:\.\d{1,3}){3})$/.exec(ip);
  if (mapped) return mapped[1];
  let head = ip;
  let tail = "";
  const dbl = ip.indexOf("::");
  if (dbl >= 0) {
    head = ip.slice(0, dbl);
    tail = ip.slice(dbl + 2);
  }
  const h = head ? head.split(":") : [];
  const t = tail ? tail.split(":") : [];
  const groups = dbl >= 0 ? [...h, ...Array<string>(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t] : h;
  if (groups.length !== 8 || !groups.every((g) => /^[0-9a-f]{1,4}$/.test(g))) return ip;
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

/**
 * IP klijenta iz zaglavlja proxy-ja. Prednost ima x-vercel-forwarded-for (postavlja ga Vercel, klijent ga ne može
 * zadati); zatim x-real-ip; tek na kraju prvi unos x-forwarded-for. Nepoznat -> "unknown".
 */
export function clientIp(h: { get(name: string): string | null }): string {
  const vercel = h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const real = h.get("x-real-ip")?.trim();
  const first = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = vercel || first || real || "unknown";
  return normalizeIp(ip).slice(0, 64);
}
