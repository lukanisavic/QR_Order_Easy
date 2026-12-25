// F211: AS-191 (boje), AS-193 (ljepljivo zaglavlje i meni), AS-003 (engleski bez zaostalog srpskog).
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { readFileSync } from "node:fs";
import { resolveAsync } from "../helpers/resolve-async";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";

let current: Record<string, unknown> = sr;
const setLocale = vi.hoisted(() => vi.fn(async () => ({ ok: true })));
const refresh = vi.hoisted(() => vi.fn());
vi.mock("@/i18n/actions", () => ({ setLocale }));
vi.mock("@/app/(marketing)/actions", () => ({ submitContactAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => (k: string, v?: Record<string, string | number>) => {
    const s = k.split(".").reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], current[ns]) as string;
    return s.replace(/\{(\w+)(?:, number)?\}/g, (_, n) => String(v?.[n]));
  },
}));

import Home from "@/app/(marketing)/page";

async function renderLanding(locale: "sr" | "en" = "sr") {
  current = locale === "sr" ? sr : en;
  return render(
    <NextIntlClientProvider locale={locale === "sr" ? "sr-Latn" : "en"} messages={current}>
      {await resolveAsync(await Home())}
    </NextIntlClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

const SECTIONS = [
  ["Kako radi", "#how-it-works"],
  ["Šta dobijate", "#features"],
  ["Cijena", "#pricing"],
  ["Pitanja", "#faq"],
  ["Kontakt", "#contact"],
] as const;

describe("AS-193 zaglavlje", () => {
  it("test_AS_193_header_is_sticky_and_links_every_section_login_and_register", async () => {
    const { container } = await renderLanding();
    expect(screen.getByRole("banner").className).toMatch(/\bsticky\b.*\btop-0\b/);
    const nav = screen.getByRole("navigation", { name: "Glavna navigacija" });
    for (const [name, href] of SECTIONS) {
      expect(within(nav).getByRole("link", { name })).toHaveAttribute("href", href);
      expect(container.querySelector(href), href).not.toBeNull(); // sidro stvarno postoji
    }
    expect(within(nav).getByRole("link", { name: "Prijava" })).toHaveAttribute("href", "/prijava");
    expect(within(nav).getByRole("link", { name: "Registracija" })).toHaveAttribute("href", "/registracija");
  });

  it.each([
    ["sr", "EN", "Switch to English", "en"],
    ["en", "SR", "Prebaci na srpski", "sr"],
  ] as const)("test_AS_193_AS_003_single_language_button_on_%s_shows_%s_and_switches", async (locale, text, name, target) => {
    await renderLanding(locale);
    const nav = screen.getByRole("navigation");
    const button = within(nav).getByRole("button", { name });
    expect(button).toHaveTextContent(text);
    expect(within(nav).queryAllByRole("button", { name: /^(English|Srpski)$/ })).toHaveLength(0);
    expect(within(nav).getAllByRole("button")).toHaveLength(2); // jezik i meni
    fireEvent.click(button);
    await waitFor(() => expect(setLocale).toHaveBeenCalledWith(target));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("test_AS_193_phone_menu_button_opens_and_closes_items_by_click_link_and_escape", async () => {
    await renderLanding();
    const button = screen.getByRole("button", { name: "Otvori meni" });
    const list = document.getElementById("landing-menu")!;
    const auth = document.getElementById("landing-menu-auth")!;
    const hidden = () => [list, auth].map((e) => e.classList.contains("hidden"));
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button.className).toContain("min-[960px]:hidden");
    expect(hidden()).toEqual([true, true]);
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(hidden()).toEqual([false, false]);
    fireEvent.click(button);
    expect(hidden()).toEqual([true, true]);
    fireEvent.click(button);
    fireEvent.click(within(list).getByRole("link", { name: "Cijena" }));
    expect(button).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(button);
    fireEvent.keyDown(list, { key: "Escape" });
    expect(hidden()).toEqual([true, true]);
    expect(document.activeElement).toBe(button);
  });
});

describe("AS-191 boje", () => {
  const css = readFileSync("src/app/globals.css", "utf8");

  it("test_AS_191_light_page_navy_story_and_pricing_orange_primary", async () => {
    const { container } = await renderLanding();
    expect(container.querySelector(".landing")!.className).toContain("theme-brand");
    const theme = /\n\.theme-brand \{([^}]*)\}/.exec(css)![1];
    expect(theme).toMatch(/--background:\s*#eff1f5/);
    expect(theme).toMatch(/--primary:\s*#f2a01e/);
    expect(css).toMatch(/--color-brand-navy:\s*#0e1726/);
    expect(css).toMatch(/--color-brand-orange:\s*#f2a01e/);
    const hero = screen.getByRole("region", { name: "Skeniraj. Izaberi. Poruči." });
    expect(hero.className).not.toMatch(/\bbg-/); // svijetla pozadina stranice
    for (const s of [screen.getByTestId("venue-story"), screen.getByRole("region", { name: "Cijena" })]) {
      expect(s.className).toContain("bg-brand-navy");
    }
    expect(within(hero).getByRole("link", { name: "Registruj svoj lokal" }).className).toContain("bg-brand-orange");
  });
});

describe("AS-003 engleski", () => {
  it("test_AS_003_english_page_has_no_leftover_serbian_text", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTION_PRICE_EUR", "20");
    const { container } = await renderLanding("en");
    expect(container.textContent).not.toMatch(/[čćšžđ]|Sto \d|Meni|Korpa|Prijava/i);
  });
});
