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
 * Cifre telefona u međunarodnom obliku (bez +, razmaka, crtica). Prihvata samo "+..." ili "00...";
 * lokalni broj (npr. 061...) ili preveliko/premalo cifara => "" (dugme se sakriva, ne izmišlja se).
 */
export function phoneDigits(phone: string): string {
  const t = phone.trim();
  if (!t.startsWith("+") && !t.startsWith("00")) return "";
  let d = t.replace(/\D/g, "");
  if (!t.startsWith("+")) d = d.slice(2);
  return /^[1-9]\d{0,14}$/.test(d) ? d : "";
}

/** `@handle`, `handle` ili pun URL (instagram.com/handle) => `https://instagram.com/<handle>`; sve drugo => "". */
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
  return /^(?!.*\.\.)[A-Za-z0-9._]{1,30}$/.test(handle) ? `https://instagram.com/${handle}` : "";
}

export function whatsappLink(phone: string): string {
  const d = phoneDigits(phone);
  return d ? `https://wa.me/${d}` : "";
}

export function viberLink(phone: string): string {
  const d = phoneDigits(phone);
  return d ? `viber://chat?number=%2B${d}` : "";
}

/** Čita se pri svakom pozivu (NEXT_PUBLIC_* se literalno ugrađuju pri buildu). */
export function getSiteConfig(): SiteConfig {
  const contactEmail = (process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "").trim();
  const contactPhone = (process.env.NEXT_PUBLIC_CONTACT_PHONE ?? "").trim();
  const instagramUrl = normalizeInstagram(process.env.NEXT_PUBLIC_INSTAGRAM_URL ?? "");
  const subscriptionPriceEur = (process.env.NEXT_PUBLIC_SUBSCRIPTION_PRICE_EUR ?? "").trim();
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
