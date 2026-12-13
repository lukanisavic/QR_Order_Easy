/** IP klijenta iz zaglavlja proxy-ja (Vercel postavlja x-forwarded-for / x-real-ip). Nepoznat -> "unknown". */
export function clientIp(h: { get(name: string): string | null }): string {
  const first = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = first || h.get("x-real-ip")?.trim() || "unknown";
  return ip.slice(0, 64);
}
