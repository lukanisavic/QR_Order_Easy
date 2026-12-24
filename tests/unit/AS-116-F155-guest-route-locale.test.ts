// @vitest-environment node
// F155 (AS-116/AS-117): gostov meni je uvijek na srpskom — html lang, 404 i oznaka toast oblasti, i sa engleskim kolačićem.
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../messages/en.json";
import sr from "../../messages/sr.json";

const state = vi.hoisted(() => ({ cookie: undefined as string | undefined, header: null as string | null, seen: null as string | null }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (state.cookie ? { value: state.cookie } : undefined) }),
  headers: async () => ({ get: (k: string) => (k === "x-guest-route" ? state.header : null) }),
}));
vi.mock("@/lib/supabase/session", () => ({
  updateSession: async (req: { headers: Headers }) => {
    state.seen = req.headers.get("x-guest-route");
    return { ok: true };
  },
}));
vi.mock("next-intl/server", () => ({ getRequestConfig: (fn: unknown) => fn }));

import { NextRequest } from "next/server";
import requestConfig from "@/i18n/request";
import { proxy } from "@/proxy";
import { isGuestPath } from "@/i18n/config";

const cfg = requestConfig as unknown as (a: unknown) => Promise<{ locale: string; messages: { NotFound: { title: string } } }>;

beforeEach(() => {
  state.cookie = undefined;
  state.header = null;
  state.seen = null;
});

describe("F155 jezik gostovog menija", () => {
  it("test_AS_116_guest_route_is_serbian_even_with_english_cookie", async () => {
    state.cookie = "en";
    state.header = "1";
    const c = await cfg({});
    expect(c.locale).toBe("sr-Latn"); // html lang
    expect(c.messages.NotFound.title).toBe(sr.NotFound.title); // 404 na srpskom
    expect(c.messages.NotFound.title).not.toBe(en.NotFound.title);
  });

  it("test_AS_116_other_routes_still_follow_the_english_cookie", async () => {
    state.cookie = "en";
    const c = await cfg({});
    expect(c.locale).toBe("en");
    expect(c.messages.NotFound.title).toBe(en.NotFound.title);
  });

  it("test_AS_116_proxy_marks_only_guest_paths_and_ignores_client_supplied_header", async () => {
    await proxy(new NextRequest("http://localhost/m/abcdefghijklmnopqrstuv"));
    expect(state.seen).toBe("1");
    await proxy(new NextRequest("http://localhost/m/nepostojece/stranica"));
    expect(state.seen).toBe("1");
    await proxy(new NextRequest("http://localhost/panel", { headers: { "x-guest-route": "1" } }));
    expect(state.seen).toBeNull();
    await proxy(new NextRequest("http://localhost/", { headers: { "x-guest-route": "1" } }));
    expect(state.seen).toBeNull();
  });

  it("test_AS_116_guest_path_matcher_does_not_match_lookalikes", () => {
    expect(isGuestPath("/m")).toBe(true);
    expect(isGuestPath("/m/x")).toBe(true);
    expect(isGuestPath("/meni")).toBe(false);
    expect(isGuestPath("/osoblje/m/x")).toBe(false);
  });

  it("test_AS_116_toast_region_has_a_serbian_label_and_english_has_its_own", () => {
    expect(sr.Toaster.notifications).toBe("Obavještenja");
    expect(en.Toaster.notifications).toBe("Notifications");
  });

  it("test_AS_116_every_guest_menu_string_that_differs_in_english_is_still_served_in_serbian", () => {
    // Svaki tekst iz en.json GuestMenu koji se razlikuje od srpskog ne smije biti u srpskim porukama gosta.
    const enValues = new Set<string>();
    const srm = sr.GuestMenu as Record<string, string>;
    const enm = en.GuestMenu as Record<string, string>;
    for (const k of Object.keys(enm)) if (enm[k] !== srm[k]) enValues.add(enm[k]);
    expect(enValues.size).toBeGreaterThan(20);
    for (const v of Object.values(srm)) expect(enValues.has(v)).toBe(false);
  });
});
