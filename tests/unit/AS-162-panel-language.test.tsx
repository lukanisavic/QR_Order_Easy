// AS-162 / AS-163: panel language default (sr) and switch (en) persisted via cookie.
import { LOCALE_COOKIE_MAX_AGE } from "@/i18n/config";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";

const cookieStore = { get: vi.fn(), set: vi.fn() };
vi.mock("next/headers", () => ({ cookies: async () => cookieStore, headers: async () => ({ get: () => null }) }));
const refresh = vi.fn();
const { toastErr } = vi.hoisted(() => ({ toastErr: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: toastErr } }));
const { sentryCapture } = vi.hoisted(() => ({ sentryCapture: vi.fn() }));
vi.mock("@sentry/nextjs", () => ({ captureException: sentryCapture }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }), usePathname: () => "/panel" }));
vi.mock("next-intl/server", () => ({ getRequestConfig: (fn: unknown) => fn, getTranslations: async () => (k: string) => (sr.Areas as Record<string, string>)[k] }));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("@/lib/auth/venue-access.server", () => ({ requireRole: vi.fn(async () => ({ kind: "anonymous" })) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/components/panel/trial-banner", () => ({ TrialBanner: () => null }));

import requestConfig from "@/i18n/request";
import { setLocale } from "@/i18n/actions";
import { PanelLanguageSwitch } from "@/components/panel/language-switch";
import { AdminLayoutContent as AdminLayout } from "@/app/admin/layout-content";
import { PanelLayoutContent as PanelLayout } from "@/app/panel/layout-content";
import { OsobljeLayoutContent as OsobljeLayout } from "@/app/osoblje/layout-content";

const getConfig = requestConfig as unknown as () => Promise<{ locale: string; messages: typeof sr }>;
const wrap = (ui: React.ReactNode, l: "sr" | "en" = "sr") => (
  <NextIntlClientProvider locale={l === "sr" ? "sr-Latn" : "en"} messages={l === "sr" ? sr : en}>{ui}</NextIntlClientProvider>
);

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AS-162 paneli su podrazumijevano na srpskom", () => {
  it("test_AS_162_no_cookie_gives_serbian_for_panels", async () => {
    cookieStore.get.mockReturnValue(undefined);
    const cfg = await getConfig();
    expect(cfg.locale).toBe("sr-Latn");
    expect(cfg.messages.Areas.logout).toBe("Odjavi se");
  });
  it.each([
    ["admin", AdminLayout],
    ["panel", PanelLayout],
    ["osoblje", OsobljeLayout],
  ] as const)("test_AS_162_%s_header_has_switch_with_serbian_selected", async (_n, L) => {
    render(wrap(await L({ children: <p>sadrzaj</p> })));
    expect(screen.getByTestId("panel-header")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Srpski" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "English" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("sadrzaj")).toBeInTheDocument();
  });
});

describe("AS-163 prebacivanje na engleski i pamćenje", () => {
  it("test_AS_163_clicking_english_stores_cookie_and_refreshes", async () => {
    render(wrap(<PanelLanguageSwitch />));
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(cookieStore.set).toHaveBeenCalledWith("NEXT_LOCALE", "en", expect.objectContaining({ path: "/", maxAge: 31536000, sameSite: "lax" }));
    expect(LOCALE_COOKIE_MAX_AGE).toBeGreaterThanOrEqual(31536000);
  });
  it("test_AS_163_en_cookie_gives_english_on_next_request_and_panel_shows_english", async () => {
    cookieStore.get.mockReturnValue({ value: "en" });
    const cfg = await getConfig();
    expect(cfg.locale).toBe("en");
    expect(cfg.messages.Areas.logout).toBe(en.Areas.logout);
    render(wrap(<PanelLanguageSwitch />, "en"));
    expect(screen.getByRole("button", { name: "English" })).toHaveAttribute("aria-pressed", "true");
  });
  it("test_AS_163_invalid_locale_rejected_and_no_cookie_written", async () => {
    expect((await setLocale("de")).ok).toBe(false);
    expect(cookieStore.set).not.toHaveBeenCalled();
  });
  it("test_AS_163_network_failure_keeps_current_language_without_refresh", async () => {
    cookieStore.set.mockImplementationOnce(() => {
      throw new Error("net");
    });
    render(wrap(<PanelLanguageSwitch />));
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    await waitFor(() => expect(cookieStore.set).toHaveBeenCalled());
    expect(refresh).not.toHaveBeenCalled();
    await waitFor(() => expect(toastErr).toHaveBeenCalledWith(sr.LocaleSwitcher.error));
    expect(screen.getByRole("button", { name: "Srpski" })).toHaveAttribute("aria-pressed", "true");
  });
  it("test_AS_163_set_locale_failure_is_reported_to_sentry_with_error_only_and_user_sees_toast", async () => {
    sentryCapture.mockClear();
    toastErr.mockClear();
    const boom = new Error("net");
    cookieStore.set.mockImplementationOnce(() => {
      throw boom;
    });
    render(wrap(<PanelLanguageSwitch />));
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    await waitFor(() => expect(sentryCapture).toHaveBeenCalledTimes(1));
    expect(sentryCapture.mock.calls[0]).toEqual([boom]); // samo greška: bez korisničkih podataka ili dodatnog konteksta
    expect(toastErr).toHaveBeenCalledWith(sr.LocaleSwitcher.error);
  });
  it("test_AS_163_root_layout_mounts_toaster_once", async () => {
    const src = (await import("node:fs")).readFileSync("src/app/layout.tsx", "utf8");
    expect(src.match(/<Toaster\b/g)?.length).toBe(1); // F155: sa srpskom/engleskom oznakom oblasti (containerAriaLabel)
  });
  it("test_AS_163_cookie_is_per_browser_not_global_side_effect", async () => {
    cookieStore.get.mockReturnValue(undefined);
    expect((await getConfig()).locale).toBe("sr-Latn");
  });
});
