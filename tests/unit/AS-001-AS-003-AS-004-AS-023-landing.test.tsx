import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { resolveAsync } from "../helpers/resolve-async";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";

let current: Record<string, unknown> = sr;
vi.mock("@/app/(marketing)/actions", () => ({ submitContactAction: vi.fn() })); // F081: kontakt forma uvozi server akciju
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => (k: string) =>
    k.split(".").reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], current[ns]) as string,
}));

import Home from "@/app/(marketing)/page";
import { LANDING_NAV, LANDING_ROUTES } from "@/lib/landing/nav";

async function renderLanding(locale: "sr" | "en") {
  current = locale === "sr" ? sr : en;
  render(
    <NextIntlClientProvider locale={locale} messages={current}>
      {await resolveAsync(await Home())}
    </NextIntlClientProvider>,
  );
}

afterEach(cleanup);

describe("landing shell", () => {
  it("test_AS_001_first_screen_shows_product_name_and_register_button", async () => {
    await renderLanding("sr");
    // F211 (odobren ekran): naziv je logo u zaglavlju, naslov prvog ekrana je „Skeniraj. Izaberi. Poruči.“
    expect(within(screen.getByRole("banner")).getByRole("img", { name: "QR Order Easy" })).toBeInTheDocument();
    const hero = screen.getByRole("region", { name: "Skeniraj. Izaberi. Poruči." });
    expect(within(hero).getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(within(hero).getByRole("link", { name: "Registruj svoj lokal" })).toHaveAttribute("href", "/registracija");
  });

  it("test_AS_023_navigation_has_prijava_and_registracija_links", async () => {
    await renderLanding("sr");
    const nav = screen.getByRole("navigation");
    expect(within(nav).getByRole("link", { name: "Prijava" })).toHaveAttribute("href", "/prijava");
    expect(within(nav).getByRole("link", { name: "Registracija" })).toHaveAttribute("href", "/registracija");
    expect(LANDING_NAV.map((n) => n.href)).toEqual([LANDING_ROUTES.login, LANDING_ROUTES.register]);
  });

  it("test_AS_003_english_locale_renders_all_landing_text_in_english", async () => {
    await renderLanding("en");
    const nav = screen.getByRole("navigation");
    expect(within(nav).getByRole("link", { name: "Log in" })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Register" })).toBeInTheDocument();
    const registerLinks = screen.getAllByRole("link", { name: "Register your venue" }); // prvi ekran i cijena
    expect(registerLinks).toHaveLength(2);
    expect(screen.getByText(en.Landing.subtitle)).toBeInTheDocument();
    expect(screen.queryByText("Prijava")).toBeNull();
    expect(screen.queryByText(sr.Landing.subtitle)).toBeNull();
  });

  it("test_AS_003_every_landing_key_differs_between_languages_except_brand", () => {
    const flat = (o: Record<string, unknown>, p = ""): [string, string][] =>
      Object.entries(o).flatMap(([k, v]) =>
        typeof v === "object" && v ? flat(v as Record<string, unknown>, `${p}${k}.`) : [[`${p}${k}`, String(v)] as [string, string]],
      );
    const a = new Map(flat(sr.Landing)), b = new Map(flat(en.Landing));
    expect([...a.keys()]).toEqual([...b.keys()]);
    for (const [k, v] of a) if (!["brand", "title"].includes(k)) expect(b.get(k), k).not.toBe(v);
  });

  it("test_AS_004_language_choice_is_stored_in_year_long_cookie", async () => {
    const { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE } = await import("@/i18n/config");
    expect(LOCALE_COOKIE).toBe("NEXT_LOCALE");
    expect(LOCALE_COOKIE_MAX_AGE).toBeGreaterThanOrEqual(60 * 60 * 24 * 365);
  });
});
