/** Formatira cijenu u eurima kao „3,50 €“ (zarez, dvije decimale). */
export function formatPrice(value: number | string): string {
  const n = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(n)) return "";
  const cents = Math.round(n * 100);
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}${whole},${String(abs % 100).padStart(2, "0")} €`;
}

export const PRICE_MAX = 99999.99;

/** Čita unos cijene („3,5“, „3.50“); vraća broj ili null ako nije pozitivan broj sa najviše 2 decimale. */
export function parsePriceInput(raw: unknown): number | null {
  let s: string;
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) return null;
    s = String(raw);
  } else if (typeof raw === "string") {
    s = raw.trim();
  } else return null;
  if (!/^\d{1,5}([.,]\d{1,2})?$/.test(s)) return null;
  const n = Number(s.replace(",", "."));
  return n > 0 && n <= PRICE_MAX ? n : null;
}
