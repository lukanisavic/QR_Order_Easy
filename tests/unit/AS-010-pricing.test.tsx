import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolveAsync } from "../helpers/resolve-async";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";
import { TRIAL_DAYS } from "@/lib/admin/venue-decision";
import { buildPricing } from "@/lib/landing/pricing";

let current: Record<string, unknown> = sr;
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => (k: string, v?: Record<string, string | number>) => {
    const s = k.split(".").reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], current[ns]) as string;
    return s.replace(/\{(\w+)\}/g, (_, n) => String(v?.[n]));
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

  it("test_AS_011_states_30_days_free_trial_from_app_constant", async () => {
    expect(TRIAL_DAYS).toBe(30);
    await renderSection("sr");
    expect(screen.getByTestId("pricing-trial").textContent).toBe("30 dana besplatne probe");
    cleanup();
    await renderSection("en");
    expect(screen.getByTestId("pricing-trial").textContent).toBe("30 days free trial");
  });

  it("test_AS_012_says_not_paid_in_app_but_arranged_via_phone_email_instagram", async () => {
    await renderSection("sr");
    const t = screen.getByTestId("pricing-payment").textContent!;
    expect(t).toMatch(/ne plaća u aplikaciji/);
    expect(t).toMatch(/telefon/);
    expect(t).toMatch(/email/);
    expect(t).toMatch(/Instagram/);
    expect(screen.getByRole("link", { name: /Telefon/ }).getAttribute("href")).toBe("tel:+38761123456");
    expect(screen.getByRole("link", { name: /E-pošta/ }).getAttribute("href")).toBe("mailto:info@example.com");
    expect(screen.getByRole("link", { name: /Instagram/ }).getAttribute("href")).toBe("https://instagram.com/qrordereasy");
  });

  it("test_AS_012_en_text_and_no_contact_links_when_unconfigured", async () => {
    await renderSection("en");
    expect(screen.getByTestId("pricing-payment").textContent).toMatch(/not paid in the app/);
    cleanup();
    vi.stubEnv("NEXT_PUBLIC_CONTACT_EMAIL", "");
    vi.stubEnv("NEXT_PUBLIC_CONTACT_PHONE", "");
    vi.stubEnv("NEXT_PUBLIC_INSTAGRAM_URL", "");
    await renderSection("en");
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(buildPricing({ subscriptionPriceEur: "", contactEmail: "", contactPhone: "", instagramUrl: "" })).toEqual({
      priceEur: null,
      trialDays: 30,
      contacts: [],
    });
  });

  it("test_AS_010_texts_in_both_locales_and_no_hardcoded_copy", () => {
    for (const m of [sr, en]) {
      const p = (m as { Landing: { pricing: Record<string, unknown> } }).Landing.pricing;
      expect(p.title && p.price && p.trial && p.payment).toBeTruthy();
    }
    expect(readFileSync("src/components/landing/pricing.tsx", "utf8")).not.toMatch(/mjesečno|besplatn|Instagram"|\b15\b|\b30\b/);
  });
});
