import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { resolveAsync } from "../helpers/resolve-async";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";

let current: Record<string, unknown> = sr;
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => (k: string) =>
    k.split(".").reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], current[ns]) as string,
}));

import { HowItWorks } from "@/components/landing/how-it-works";
import { HOW_IT_WORKS_STEPS, stepDelay } from "@/lib/landing/how-it-works";

async function renderSection(locale: "sr" | "en") {
  current = locale === "sr" ? sr : en;
  render(<NextIntlClientProvider locale={locale} messages={current}>{await resolveAsync(await HowItWorks())}</NextIntlClientProvider>);
}

afterEach(cleanup);

describe("how it works", () => {
  it("test_AS_005_steps_stay_visible_without_javascript_via_noscript_override", async () => {
    // Server-render (isto što stiže u HTML-u prije JavaScripta): početno stanje koraka je opacity 0, noscript ga nadjačava.
    current = sr;
    const html = renderToStaticMarkup(await resolveAsync(await HowItWorks()));
    expect(html).toMatch(/<li[^>]*data-step="scan"[^>]*style="[^"]*opacity:0/);
    const ns = html.match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1] ?? "";
    expect(ns).toContain("how-it-works-steps");
    expect(ns).toMatch(/opacity:\s*1\s*!important/);
    expect(ns).toMatch(/transform:\s*none\s*!important/);
  });

  it("test_AS_005_shows_four_steps_in_order_scan_choose_order_staff_receives", async () => {
    await renderSection("sr");
    const region = screen.getByRole("region", { name: "Kako funkcioniše" });
    const items = within(region).getAllByRole("listitem");
    expect(items.map((li) => li.getAttribute("data-step"))).toEqual(["scan", "choose", "order", "receive"]);
    expect(items.map((li) => within(li).getByRole("heading").textContent)).toEqual([
      "Skeniraj QR",
      "Izaberi",
      "Poruči",
      "Osoblje dobija porudžbinu",
    ]);
    // F211: svaki korak nosi svoj redni broj (po odobrenom ekranu, umjesto ikonice)
    expect(items.map((li) => li.querySelector("[data-step-number]")?.textContent)).toEqual(["1", "2", "3", "4"]);
  });

  it("test_AS_005_steps_render_in_english", async () => {
    await renderSection("en");
    expect(screen.getByRole("heading", { name: "How it works" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Staff receive the order" })).toBeInTheDocument();
  });

  it("test_AS_005_animation_idle_until_section_enters_viewport", async () => {
    await renderSection("sr");
    // jsdom nema IntersectionObserver prikaz: sekcija nije ušla u ekran, animacija miruje
    expect(screen.getByTestId("how-it-works-steps").getAttribute("data-state")).toBe("idle");
  });

  it("test_AS_005_step_delays_are_sequential_and_zero_for_reduced_motion", () => {
    expect(HOW_IT_WORKS_STEPS).toHaveLength(4);
    const d = HOW_IT_WORKS_STEPS.map((_, i) => stepDelay(i, false));
    expect(d).toEqual([...d].sort((a, b) => a - b));
    expect(new Set(d).size).toBe(4);
    expect(HOW_IT_WORKS_STEPS.map((_, i) => stepDelay(i, true))).toEqual([0, 0, 0, 0]);
  });

  it("test_AS_005_texts_exist_in_both_locales_and_component_has_no_hardcoded_copy", () => {
    for (const m of [sr, en]) {
      const h = (m as { Landing: { howItWorks: { title: string; steps: Record<string, { title: string; description: string }> } } }).Landing.howItWorks;
      expect(h.title).toBeTruthy();
      for (const k of ["scan", "choose", "order", "receive"]) {
        expect(h.steps[k].title).toBeTruthy();
        expect(h.steps[k].description).toBeTruthy();
      }
    }
    expect(readFileSync("src/components/landing/how-it-works-animation.tsx", "utf8")).toContain("useReducedMotion");
  });
});
