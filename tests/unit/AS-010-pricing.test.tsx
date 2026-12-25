import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolveAsync } from "../helpers/resolve-async";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";
import { TRIAL_DAYS } from "@/lib/admin/venue-decision";
import { createTranslator } from "next-intl";
import { getSiteConfig, normalizePriceEur } from "@/config/site";
import { buildSocialLinks } from "@/lib/landing/social";
import { buildPricing } from "@/lib/landing/pricing";

let current: Record<string, unknown> = sr;
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => (k: string, v?: Record<string, string | number>) => {
    const s = k.split(".").reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], current[ns]) as string;
    return s.replace(/\{(\w+)(?:, number)?\}/g, (_, n) => String(v?.[n]));
  },
}));

import { Pricing } from "@/components/landing/pricing";

async function renderSection(locale: "sr" | "en") {
  current = locale === "sr" ? sr : en;
  render(await resolveAsync(await Pricing()));
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTION_PRICE_EUR", "15");
  vi.stubEnv("NEXT_PUBLIC_CONTACT_EMAIL", "info@example.com");
  vi.stubEnv("NEXT_PUBLIC_CONTACT_PHONE", "+387 61 123 456");
  vi.stubEnv("NEXT_PUBLIC_INSTAGRAM_URL", "https://instagram.com/qrordereasy");
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("pricing", () => {
  it("test_AS_010_shows_single_plan_with_monthly_price_in_euros_sr", async () => {
    await renderSection("sr");
    expect(screen.getByTestId("pricing-price").textContent).toBe("15 € mjesečno");
    expect(screen.getByTestId("pricing-price").textContent).toContain("€");
    expect(screen.getAllByTestId("pricing-price")).toHaveLength(1);
  });

  it("test_AS_010_shows_price_in_euros_en", async () => {
    await renderSection("en");
    expect(screen.getByTestId("pricing-price").textContent).toBe("€15 per month");
  });

  it("test_AS_010_price_follows_config_and_missing_price_is_not_invented", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTION_PRICE_EUR", "20");
    await renderSection("sr");
    expect(screen.getByTestId("pricing-price").textContent).toBe("20 € mjesečno");
    cleanup();
    vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTION_PRICE_EUR", "");
    await renderSection("sr");
    expect(screen.getByTestId("pricing-price").textContent).toBe("Cijena na upit");
    expect(screen.getByTestId("pricing-price").textContent).not.toMatch(/\d/);
  });

  it("test_AS_010_invalid_price_env_falls_back_to_price_on_request_and_accepts_comma_decimals", async () => {
    for (const bad of ["abc", "0", "-5", "15 eura", "1e3", "12.345", "NaN", "Infinity", "1,2,3", "0.00"]) {
      expect(normalizePriceEur(bad), bad).toBe("");
      vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTION_PRICE_EUR", bad);
      cleanup();
      await renderSection("sr");
      expect(screen.getByTestId("pricing-price").textContent, bad).toBe("Cijena na upit");
    }
    expect(normalizePriceEur(" 12,5 ")).toBe("12.5");
    expect(normalizePriceEur("15")).toBe("15");
    expect(normalizePriceEur("9.90")).toBe("9.9");
    expect(buildPricing({ subscriptionPriceEur: "12.5" }).priceEur).toBe(12.5);
  });

  it("test_AS_010_price_is_formatted_per_language_with_euro_sign", () => {
    // Prava poruka (ne lažni prevod): sr decimalni zarez, en tačka; znak € uvijek prisutan
    const tsr = createTranslator({ locale: "sr", messages: sr, namespace: "Landing" });
    const ten = createTranslator({ locale: "en", messages: en, namespace: "Landing" });
    const full = (t: typeof tsr) => `${t("pricing.amount", { price: 12.5 })} ${t("pricing.period")}`;
    expect(full(tsr)).toBe("12,5 € mjesečno");
    expect(full(ten as unknown as typeof tsr)).toBe("€12.5 per month");
    expect(tsr("faq.items.price.a", { price: 15 })).toContain("15 € mjesečno");
  });

  it("test_AS_011_states_30_days_free_trial_from_app_constant", async () => {
    expect(TRIAL_DAYS).toBe(30);
    await renderSection("sr");
    expect(screen.getByTestId("pricing-trial").textContent).toBe("Prvih 30 dana besplatno"); // F211: tekst sa odobrenog ekrana
    cleanup();
    await renderSection("en");
    expect(screen.getByTestId("pricing-trial").textContent).toBe("First 30 days free");
  });

  it("test_AS_012_says_not_paid_in_app_but_arranged_via_phone_email_instagram", async () => {
    await renderSection("sr");
    const t = screen.getByTestId("pricing-payment").textContent!;
    expect(t).toMatch(/ne plaća u aplikaciji/);
    expect(t).toMatch(/telefon/);
    expect(t).toMatch(/mejl/);
    expect(t).toMatch(/Instagram/);
    // F211 (AS-194): kanali za dogovor su ikonice u sekciji Kontakt, ne ispisan tekst u cijeni
    expect(buildSocialLinks(getSiteConfig()).map((l) => l.href)).toEqual(expect.arrayContaining(["tel:+38761123456", "mailto:info@example.com", "https://instagram.com/qrordereasy"]));
    expect(screen.queryByRole("link", { name: /Telefon|E-pošta/ })).toBeNull();
  });

  it("test_AS_012_en_text_and_no_invented_contact_when_unconfigured", async () => {
    await renderSection("en");
    expect(screen.getByTestId("pricing-payment").textContent).toMatch(/not paid in the app/);
    cleanup();
    vi.stubEnv("NEXT_PUBLIC_CONTACT_EMAIL", "");
    vi.stubEnv("NEXT_PUBLIC_CONTACT_PHONE", "");
    vi.stubEnv("NEXT_PUBLIC_INSTAGRAM_URL", "");
    await renderSection("en");
    // jedini link u sekciji je registracija; nema izmišljenih kontakata
    expect(screen.getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(["/registracija"]);
    expect(buildSocialLinks(getSiteConfig())).toEqual([]);
    expect(buildPricing({ subscriptionPriceEur: "" })).toEqual({ priceEur: null, trialDays: 30 });
  });

  it("test_AS_010_texts_in_both_locales_and_no_hardcoded_copy", () => {
    for (const m of [sr, en]) {
      const p = (m as { Landing: { pricing: Record<string, unknown> } }).Landing.pricing;
      expect(p.title && p.heading && p.amount && p.period && p.trial && p.payment).toBeTruthy();
    }
    expect(readFileSync("src/components/landing/pricing.tsx", "utf8")).not.toMatch(/mjesečno|besplatn|Instagram"|\b15\b|\b30\b/);
  });
});
