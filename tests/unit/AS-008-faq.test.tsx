import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { resolveAsync } from "../helpers/resolve-async";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";
import { TRIAL_DAYS } from "@/lib/admin/venue-decision";
import { buildFaqItems } from "@/lib/landing/faq";

let current: Record<string, unknown> = sr;
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => (k: string, v?: Record<string, string | number>) => {
    const s = k.split(".").reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], current[ns]) as string;
    return s.replace(/\{(\w+)(?:, number)?\}/g, (_, n) => String(v?.[n]));
  },
}));

import { Faq } from "@/components/landing/faq";

async function renderSection(locale: "sr" | "en") {
  current = locale === "sr" ? sr : en;
  render(await resolveAsync(await Faq()));
}

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTION_PRICE_EUR", "15"));
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("faq", () => {
  it("test_AS_008_has_receipt_and_register_question_saying_venue_still_issues_receipt_sr", async () => {
    await renderSection("sr");
    const item = screen.getByTestId("faq-item-receipt");
    expect(item.textContent).toMatch(/račun/i);
    expect(item.textContent).toMatch(/kas/i);
    expect(item.textContent).toContain("i dalje izdaje račun kao i do sada");
  });

  it("test_AS_008_receipt_answer_in_english", async () => {
    await renderSection("en");
    expect(screen.getByTestId("faq-item-receipt").textContent).toContain("keeps issuing receipts exactly as before");
  });

  it("test_AS_009_question_is_closed_by_default_opens_on_click_and_closes_on_second_click", async () => {
    await renderSection("sr");
    const item = screen.getByTestId("faq-item-receipt") as HTMLDetailsElement;
    const summary = item.querySelector("summary")!;
    expect(item.open).toBe(false);
    fireEvent.click(summary);
    expect(item.open).toBe(true);
    fireEvent.click(summary);
    expect(item.open).toBe(false);
  });

  it("test_AS_009_opening_one_question_does_not_open_others", async () => {
    await renderSection("sr");
    fireEvent.click(screen.getByTestId("faq-item-what").querySelector("summary")!);
    expect((screen.getByTestId("faq-item-receipt") as HTMLDetailsElement).open).toBe(false);
  });

  it("test_AS_008_numbers_match_app_config", async () => {
    expect(TRIAL_DAYS).toBe(30);
    await renderSection("sr");
    expect(screen.getByTestId("faq-item-trial").textContent).toContain(`${TRIAL_DAYS} dana`);
    expect(screen.getByTestId("faq-item-price").textContent).toContain("15 € mjesečno");
  });

  it("test_AS_008_missing_price_does_not_invent_number", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTION_PRICE_EUR", "");
    await renderSection("sr");
    expect(screen.queryByTestId("faq-item-price")).toBeNull();
    expect(screen.getByTestId("faq-item-priceOnRequest").textContent).not.toMatch(/\d/);
  });

  it("test_AS_008_buildFaqItems_order_and_values", () => {
    expect(buildFaqItems(15, 30).map((i) => i.key)).toEqual(["what", "guestApp", "receipt", "trial", "price", "start"]);
    expect(buildFaqItems(null, 30)[4].key).toBe("priceOnRequest");
  });
});
