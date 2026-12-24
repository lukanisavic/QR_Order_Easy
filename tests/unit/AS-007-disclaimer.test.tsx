import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolveAsync } from "../helpers/resolve-async";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";

let current: Record<string, unknown> = sr;
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => (k: string) =>
    k.split(".").reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], current[ns]) as string,
}));

import { Disclaimer } from "@/components/landing/disclaimer";

async function renderSection(locale: "sr" | "en") {
  current = locale === "sr" ? sr : en;
  render(await resolveAsync(await Disclaimer()));
}

afterEach(cleanup);

describe("disclaimer", () => {
  it("test_AS_007_sr_says_no_receipts_no_cash_register_only_speeds_ordering", async () => {
    await renderSection("sr");
    const region = screen.getByRole("region", { name: "Ne zamjenjuje kasu" });
    expect(region.textContent).toMatch(/ne izdaje račune/);
    expect(region.textContent).toMatch(/ne zamjenjuje kasu/);
    expect(region.textContent).toMatch(/ubrzava naručivanje/);
  });

  it("test_AS_007_en_says_no_receipts_no_cash_register_only_speeds_ordering", async () => {
    await renderSection("en");
    const region = screen.getByRole("region", { name: "Does not replace your cash register" });
    expect(region.textContent).toMatch(/does not issue receipts/);
    expect(region.textContent).toMatch(/does not replace your cash register/);
    expect(region.textContent).toMatch(/speeds up ordering/);
  });

  it("test_AS_007_texts_in_both_locales_and_no_hardcoded_copy", () => {
    for (const m of [sr, en]) {
      const d = (m as { Landing: { disclaimer: { title: string; text: string } } }).Landing.disclaimer;
      expect(d.title).toBeTruthy();
      expect(d.text.length).toBeGreaterThan(20);
    }
    expect(readFileSync("src/components/landing/disclaimer.tsx", "utf8")).not.toMatch(/račune|receipts/);
  });
});
