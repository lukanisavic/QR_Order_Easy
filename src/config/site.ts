/** Podaci platforme iz okruženja. Nikad se ne izmišljaju zamjenske vrijednosti: prazno = sakriveno u UI. */
export type SiteConfig = {
  name: string;
  contactEmail: string;
  contactPhone: string;
  instagramUrl: string;
  subscriptionPriceEur: string;
  whatsappUrl: string;
  viberUrl: string;
};

/**
 * Cifre telefona u međunarodnom obliku (bez +, razmaka, crtica). Prihvata samo "+..." ili "00..."; oznaka "(0)" (npr.
 * "+382 (0)67 ...") se uklanja prije uzimanja cifara. Slova, lokalni broj (npr. 061...) i broj sa manje od 8 ili više od 15
 * cifara (poslije pozivnog prefiksa države) => "" (dugme se sakriva, ne izmišlja se).
 */
export function phoneDigits(phone: string): string {
  const t = phone.trim().replace(/\(0\)/g, "");
  if (!t.startsWith("+") && !t.startsWith("00")) return "";
  if (/[A-Za-z]/.test(t)) return "";
  let d = t.replace(/\D/g, "");
  if (!t.startsWith("+")) d = d.slice(2);
  return /^[1-9]\d{7,14}$/.test(d) ? d : "";
}

/** Putanje na instagram.com koje nisu profil (objave, istraživanje, nalozi...); ne smiju proći kao handle. */
const INSTAGRAM_RESERVED = new Set(["p", "reel", "reels", "explore", "accounts", "stories", "tv"]);

/**
 * `@handle`, `handle` ili pun URL (instagram.com/handle) => `https://instagram.com/<handle>`; sve drugo => "".
 * Handle: 1-30 znakova (slova, cifre, tačka, donja crta), bez dvije tačke zaredom, bez tačke na početku ili kraju i bez rezervisanih putanja.
 */
export function normalizeInstagram(raw: string): string {
  const t = raw.trim();
  if (!t) return "";
  let handle = t;
  if (/^(https?:\/\/)?(www\.)?instagram\.com\//i.test(t)) {
    const m = t.replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "").match(/^([^/?#]+)\/?(?:[?#].*)?$/);
    if (!m) return "";
    handle = m[1];
  } else if (t.startsWith("@")) {
    handle = t.slice(1);
  }
  if (INSTAGRAM_RESERVED.has(handle.toLowerCase())) return "";
  return /^(?!.*\.\.)(?!\.)(?!.*\.$)[A-Za-z0-9._]{1,30}$/.test(handle) ? `https://instagram.com/${handle}` : "";
}

export function whatsappLink(phone: string): string {
  const d = phoneDigits(phone);
  return d ? `https://wa.me/${d}` : "";
}

export function viberLink(phone: string): string {
  const d = phoneDigits(phone);
  return d ? `viber://chat?number=%2B${d}` : "";
}

/**
 * Mjesečna cijena u eurima iz okruženja: pozitivan broj sa najviše 2 decimale (zarez ili tačka); sve drugo
 * (prazno, tekst, 0, negativno, "15 eura") => "" i prikazuje se "cijena na upit". Vraća kanonski zapis ("15", "12.5").
 */
export function normalizePriceEur(raw: string): string {
  const t = raw.trim().replace(",", ".");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(t)) return "";
  const n = Number(t);
  return Number.isFinite(n) && n > 0 ? String(n) : "";
}

/** Čita se pri svakom pozivu (NEXT_PUBLIC_* se literalno ugrađuju pri buildu). */
export function getSiteConfig(): SiteConfig {
  const contactEmail = (process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "").trim();
  const contactPhone = (process.env.NEXT_PUBLIC_CONTACT_PHONE ?? "").trim();
  const instagramUrl = normalizeInstagram(process.env.NEXT_PUBLIC_INSTAGRAM_URL ?? "");
  const subscriptionPriceEur = normalizePriceEur(process.env.NEXT_PUBLIC_SUBSCRIPTION_PRICE_EUR ?? "");
  return {
    name: "QR Order Easy",
    contactEmail,
    contactPhone,
    instagramUrl,
    subscriptionPriceEur,
    whatsappUrl: whatsappLink(contactPhone),
    viberUrl: viberLink(contactPhone),
  };
}
