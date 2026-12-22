import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolveAsync } from "../helpers/resolve-async";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";

let current: Record<string, unknown> = sr;
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => (k: string) =>
    k.split(".").reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], current[ns]) as string,
}));

import { Features } from "@/components/landing/features";

async function renderSection(locale: "sr" | "en") {
  current = locale === "sr" ? sr : en;
  render(await resolveAsync(await Features()));
}

afterEach(cleanup);

describe("features", () => {
  it("test_AS_006_lists_menu_qr_per_table_live_orders_stats_and_staff_accounts", async () => {
    await renderSection("sr");
    const region = screen.getByRole("region", { name: "Šta dobijate" });
    const items = within(region).getAllByRole("listitem");
    expect(items.map((li) => within(li).getByRole("heading").textContent)).toEqual([
      "Digitalni meni",
      "QR kodovi po stolu",
      "Porudžbine uživo",
      "Statistika",
      "Nalozi za zaposlene",
    ]);
    for (const li of items) {
      expect(li.querySelector("svg[data-landing-icon]")).not.toBeNull();
      expect(li.querySelector("p")?.textContent?.length).toBeGreaterThan(10);
    }
  });

  it("test_AS_006_renders_in_english", async () => {
    await renderSection("en");
    expect(screen.getByRole("heading", { name: "What you get" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
    expect(screen.getByRole("heading", { name: "Live orders" })).toBeInTheDocument();
  });

  it("test_AS_006_all_texts_exist_in_both_locales_and_no_hardcoded_copy", () => {
    for (const m of [sr, en]) {
      const f = (m as { Landing: { features: { title: string; items: Record<string, { title: string; description: string }> } } }).Landing.features;
      expect(f.title).toBeTruthy();
      for (const k of ["menu", "qr", "orders", "stats", "staff"]) {
        expect(f.items[k].title).toBeTruthy();
        expect(f.items[k].description).toBeTruthy();
      }
    }
    expect(readFileSync("src/components/landing/features.tsx", "utf8")).not.toMatch(/Digitalni|Statistika/);
  });
});
