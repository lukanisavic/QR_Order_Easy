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

/** Samo cifre telefona (bez +, razmaka, crtica). */
export function phoneDigits(phone: string): string {
  return phone.replace(/\D/g, "");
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
  const instagramUrl = (process.env.NEXT_PUBLIC_INSTAGRAM_URL ?? "").trim();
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
