import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";

const cookieStore = { get: vi.fn(), set: vi.fn() };
vi.mock("next/headers", () => ({ cookies: async () => cookieStore }));
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("next-intl/server", () => ({
  getRequestConfig: (fn: unknown) => fn,
  getTranslations: async (ns: string) => {
    const msgs = (sr as Record<string, Record<string, string>>)[ns];
    return (k: string) => msgs[k];
  },
}));

import { defaultLocale, isLocale, resolveLocale } from "@/i18n/config";
import requestConfig from "@/i18n/request";
import { setLocale } from "@/i18n/actions";
import { LocaleSwitcher } from "@/components/locale-switcher";
import Home from "@/app/page";

const getConfig = requestConfig as unknown as () => Promise<{ locale: string; messages: typeof sr }>;

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AS-002 landing is Serbian by default", () => {
  it("test_AS_002_no_cookie_resolves_to_serbian_messages", async () => {
    cookieStore.get.mockReturnValue(undefined);
    const cfg = await getConfig();
    expect(cfg.locale).toBe("sr");
    expect(cfg.messages.Landing.title).toBe("QR Order Easy — uskoro");
  });

  it("test_AS_002_landing_page_renders_serbian_text_without_cookie", async () => {
    render(<NextIntlClientProvider locale="sr" messages={sr}>{await Home()}</NextIntlClientProvider>);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("uskoro");
    expect(screen.getByRole("button", { name: "Saznaj više" })).toBeInTheDocument();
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
    expect(cfg.messages.Landing.cta).toBe("Learn more");
    cookieStore.get.mockReturnValue(undefined);
    expect((await getConfig()).locale).toBe("sr");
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
