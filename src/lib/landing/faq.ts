export type FaqItem = { key: "what" | "guestApp" | "receipt" | "trial" | "price" | "priceOnRequest" | "start"; values?: Record<string, string | number> };

/** Čista funkcija: redoslijed pitanja; cijena i dužina probe dolaze iz iste konfiguracije kao sekcija cijene. */
export function buildFaqItems(priceEur: number | null, trialDays: number): FaqItem[] {
  return [
    { key: "what" },
    { key: "guestApp" },
    { key: "receipt" },
    { key: "trial", values: { days: trialDays } },
    priceEur ? { key: "price", values: { price: priceEur } } : { key: "priceOnRequest" },
    { key: "start" },
  ];
}
