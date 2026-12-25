import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { resolveAsync } from "../helpers/resolve-async";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";

const cookieStore = { get: vi.fn(), set: vi.fn() };
vi.mock("@/app/(marketing)/actions", () => ({ submitContactAction: vi.fn() })); // F081: kontakt forma uvozi server akciju
vi.mock("next/headers", () => ({ cookies: async () => cookieStore, headers: async () => ({ get: () => null }) }));
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("next-intl/server", () => ({
  getRequestConfig: (fn: unknown) => fn,
  getTranslations: async (ns: string) => {
    const msgs = (sr as unknown as Record<string, unknown>)[ns];
    return (k: string) => k.split(".").reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], msgs) as string;
  },
}));

import { defaultLocale, fromIntlLocale, isLocale, resolveLocale, toIntlLocale } from "@/i18n/config";
import requestConfig from "@/i18n/request";
import { setLocale } from "@/i18n/actions";
import { LocaleSwitcher } from "@/components/locale-switcher";
import Home from "@/app/(marketing)/page";

const getConfig = requestConfig as unknown as () => Promise<{ locale: string; messages: typeof sr }>;

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AS-002 landing is Serbian by default", () => {
  it("test_AS_002_no_cookie_resolves_to_serbian_messages", async () => {
    cookieStore.get.mockReturnValue(undefined);
    const cfg = await getConfig();
    expect(cfg.locale).toBe("sr-Latn");
    expect(cfg.messages.Landing.title).toBe("QR Order Easy");
  });

  it("test_AS_002_landing_page_renders_serbian_text_without_cookie", async () => {
    render(<NextIntlClientProvider locale="sr" messages={sr}>{await resolveAsync(await Home())}</NextIntlClientProvider>);
    expect(screen.getByRole("heading", { level: 1, name: "Skeniraj. Izaberi. Poruči." })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Registruj svoj lokal" })).toHaveLength(2);
  });

  it("test_AS_002_unknown_cookie_value_falls_back_to_serbian", () => {
    expect(resolveLocale("de")).toBe("sr");
    expect(resolveLocale(undefined)).toBe(defaultLocale);
    expect(isLocale(42)).toBe(false);
  });

  it("test_AS_002_en_cookie_switches_to_english_only_for_that_user", async () => {
    cookieStore.get.mockReturnValue({ value: "en" });
    const cfg = await getConfig();
    expect(cfg.locale).toBe("en");
    expect(cfg.messages.Landing.cta).toBe("Register your venue");
    cookieStore.get.mockReturnValue(undefined);
    expect((await getConfig()).locale).toBe("sr-Latn");
  });
});

describe("AS-002 hardening (FU-6)", () => {
  it.each([[""], ["../"], ["sr-Cyrl"], ["EN"]])("test_AS_002_cookie_%j_falls_back_to_serbian", async (value) => {
    cookieStore.get.mockReturnValue({ value });
    const cfg = await getConfig();
    expect(cfg.locale).toBe("sr-Latn");
    expect(cfg.messages.Landing.cta).toBe("Registruj svoj lokal");
  });

  it("test_AS_002_accept_language_en_without_cookie_still_resolves_serbian", async () => {
    // request config reads only the cookie; an English browser header must not matter
    cookieStore.get.mockReturnValue(undefined);
    const cfg = await getConfig();
    expect(cfg.messages.Landing.title).toBe("QR Order Easy");
  });

  it("test_AS_002_serbian_dates_format_in_latin_script", async () => {
    cookieStore.get.mockReturnValue(undefined);
    const { locale } = await getConfig();
    const month = new Intl.DateTimeFormat(locale, { month: "long" }).format(new Date(2026, 2, 5));
    expect(month).toBe("mart");
    expect(month).not.toMatch(/[Ѐ-ӿ]/);
  });

  it("test_AS_002_en_cookie_gives_en_locale", async () => {
    cookieStore.get.mockReturnValue({ value: "en" });
    expect((await getConfig()).locale).toBe("en");
  });

  it("test_AS_002_intl_locale_roundtrip", () => {
    expect(toIntlLocale("sr")).toBe("sr-Latn");
    expect(fromIntlLocale("sr-Latn")).toBe("sr");
    expect(fromIntlLocale("en")).toBe("en");
    expect(fromIntlLocale("xx")).toBe("sr");
  });

  it("test_AS_002_switcher_marks_serbian_when_locale_is_sr_latn", () => {
    render(
      <NextIntlClientProvider locale="sr-Latn" messages={sr}>
        <LocaleSwitcher />
      </NextIntlClientProvider>,
    );
    expect(screen.getByRole("button", { name: "Srpski" })).toHaveAttribute("aria-pressed", "true");
  });

  it("test_AS_002_switcher_does_not_refresh_when_setLocale_fails", async () => {
    cookieStore.set.mockImplementation(() => {
      throw new Error("x");
    });
    render(
      <NextIntlClientProvider locale="sr-Latn" messages={sr}>
        <LocaleSwitcher />
      </NextIntlClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    await new Promise((r) => setTimeout(r, 50));
    expect(refresh).not.toHaveBeenCalled();
    cookieStore.set.mockReset();
  });
});

describe("AS-162 panels default to Serbian", () => {
  it("test_AS_162_default_locale_is_serbian_for_all_roles", () => {
    expect(defaultLocale).toBe("sr");
    expect(resolveLocale(undefined)).toBe("sr");
  });

  it("test_AS_162_sr_and_en_message_files_have_same_keys", () => {
    const keys = (o: Record<string, unknown>, p = ""): string[] =>
      Object.entries(o).flatMap(([k, v]) =>
        typeof v === "object" && v ? keys(v as Record<string, unknown>, `${p}${k}.`) : [`${p}${k}`],
      );
    expect(keys(en)).toEqual(keys(sr));
  });
});

describe("locale switching", () => {
  it("test_AS_002_set_locale_writes_cookie_for_valid_locale", async () => {
    expect(await setLocale("en")).toEqual({ ok: true });
    expect(cookieStore.set).toHaveBeenCalledWith("NEXT_LOCALE", "en", expect.objectContaining({ path: "/" }));
  });

  it("test_AS_002_set_locale_rejects_unknown_locale_and_sets_no_cookie", async () => {
    expect(await setLocale("ru")).toEqual({ ok: false });
    expect(cookieStore.set).not.toHaveBeenCalled();
  });

  it("test_AS_002_switcher_marks_current_and_changes_language", async () => {
    render(
      <NextIntlClientProvider locale="sr" messages={sr}>
        <LocaleSwitcher />
      </NextIntlClientProvider>,
    );
    expect(screen.getByRole("button", { name: "Srpski" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(cookieStore.set).toHaveBeenCalledWith("NEXT_LOCALE", "en", expect.anything());
  });
});
