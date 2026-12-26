import { describe, expect, it, vi } from "vitest";
import { resolveAsync } from "../helpers/resolve-async";
import { render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import sr from "../../messages/sr.json";

vi.mock("@/components/landing/contact-form", () => ({ ContactForm: () => <div data-testid="contact-stub" /> })); // F081: forma je klijentska; pokrivena u AS-013 testovima
vi.mock("next/font/google", () => ({
  Geist_Mono: () => ({ variable: "mono-var" }),
}));
vi.mock("next/font/local", () => ({ default: () => ({ variable: "outfit-var" }) }));
vi.mock("@/app/globals.css", () => ({}));
// Jezik se izvodi iz (simuliranog) kolačića kroz pravu logiku iz @/i18n/config, a ne fiksnim stringom
const cookieJar = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("next-intl/server", async () => {
  const { resolveLocale, toIntlLocale } = await import("@/i18n/config");
  return {
  getLocale: async () => toIntlLocale(resolveLocale(cookieJar.value)),
  getTranslations: async () => (key: string) =>
    key.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], sr.Landing) as string,
  };
});
vi.mock("next-intl", () => ({
  NextIntlClientProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/landing/language-toggle", () => ({ LanguageToggle: () => <div data-testid="sw" /> }));

import Home from "@/app/(marketing)/page";
import RootLayout, { generateMetadata } from "@/app/layout";

describe("AS-165 app shell is covered by tests", () => {
  it("test_AS_165_home_page_renders_heading_and_register_link", async () => {
    render(await resolveAsync(await Home()));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Skeniraj. Izaberi. Poruči.");
    expect(within(screen.getByRole("banner")).getByRole("img", { name: "QR Order Easy" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Registruj svoj lokal" })[0]).toHaveAttribute("href", "/registracija");
  });

  it("test_AS_165_layout_sets_serbian_latin_lang_light_theme_and_children", async () => {
    const html = renderToStaticMarkup(
      await RootLayout({
        children: <p>dijete</p>,
      }),
    );
    expect(html).toContain('lang="sr-Latn"');
    expect(html).toContain("theme-brand");
    expect(html).not.toContain("theme-dark");
    expect(html).toContain("outfit-var");
    expect(html).toContain("<p>dijete</p>");
    const metadata = await generateMetadata();
    expect(metadata.title).toBe("QR Order Easy");
    expect(metadata.description).toBe(sr.Landing.subtitle); // preveden opis, ne samo naziv
  });

  it("test_AS_165_layout_lang_follows_locale_cookie_en_and_falls_back_to_serbian_latin", async () => {
    cookieJar.value = "en";
    expect(renderToStaticMarkup(await RootLayout({ children: <p>x</p> }))).toContain('lang="en"');
    cookieJar.value = "xx";
    expect(renderToStaticMarkup(await RootLayout({ children: <p>x</p> }))).toContain('lang="sr-Latn"');
    cookieJar.value = undefined;
  });
});
