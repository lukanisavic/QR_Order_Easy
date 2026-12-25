// F215 (AS-205): adresa /<naziv-lokala>/<kod-stola>; lokal i sto određuje samo kod, /m/<kod> radi zauvijek.
import { existsSync, readdirSync } from "node:fs";
import { NextRequest } from "next/server";
import { getRewrittenUrl, unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GUEST_ROUTE_HEADER, isGuestPath } from "@/i18n/config";
import { guestRewritePath, RESERVED_SEGMENTS, SLUG_MAX, venueSlug } from "@/lib/guest/address";
import { generateTableToken, menuUrl } from "@/lib/qr/token";
import { config, proxy } from "@/proxy";

const claims = vi.fn();
vi.mock("@supabase/ssr", () => ({ createServerClient: () => ({ auth: { getClaims: claims, getUser: vi.fn() } }) }));

const CODE = "AbC123xyz987QwErTy4567";
const SITE = "https://qr.example.rs";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  claims.mockResolvedValue({ data: null, error: null });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

const run = (path: string, headers: Record<string, string> = {}) => proxy(new NextRequest(`http://localhost:3000${path}`, { headers }));
const rewritten = (res: Response) => {
  const url = getRewrittenUrl(res as never);
  return url === null ? null : new URL(url).pathname;
};
const guestHeader = (res: Response) => res.headers.get(`x-middleware-request-${GUEST_ROUTE_HEADER}`);

/** Svi mogući prvi segmenti adrese koje aplikacija već koristi (grupe ruta u zagradama ne ulaze u adresu). */
function appSegments(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith("_") && !e.name.startsWith("["))
    .flatMap((e) => (e.name.startsWith("(") ? appSegments(`${dir}/${e.name}`) : [e.name]));
}

describe("AS-205 naziv lokala u adresi", () => {
  it.each([
    ["Caffe Bar Demo", "caffe-bar-demo"],
    ["Ćevabdžinica Đurđevak — Šank & Žar!", "cevabdzinica-djurdjevak-sank-zar"],
    ["  ČĆŠŽĐ čćšžđ  ", "ccszdj-ccszdj"],
    ["Café Niš 24/7", "cafe-nis-24-7"],
  ])("test_AS_205_slug_of_%s", (name, slug) => expect(venueSlug(name)).toBe(slug));

  it("test_AS_205_empty_after_cleaning_gets_a_fallback_and_long_names_are_capped", () => {
    for (const name of ["", "   ", "!!!", "Кафана", "☕"]) expect(venueSlug(name), name).toBe("lokal");
    const long = venueSlug("Restoran i kafić kod starog mosta na obali rijeke ".repeat(3));
    expect(long.length).toBeLessThanOrEqual(SLUG_MAX);
    expect(long).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("test_AS_205_every_app_route_and_public_folder_is_reserved", () => {
    const segments = [...appSegments("src/app"), ...appSegments("public")];
    expect(segments).toEqual(expect.arrayContaining(["admin", "panel", "osoblje", "prijava", "m", "api", "dev", "fonts"]));
    expect(existsSync("src/app/(auth)/prijava")).toBe(true);
    for (const s of segments) {
      expect(RESERVED_SEGMENTS.has(s), `ruta "${s}" mora biti u RESERVED_SEGMENTS`).toBe(true);
      expect(venueSlug(s), s).not.toBe(s);
      expect(guestRewritePath(`/${venueSlug(s)}/${CODE}`), s).toBe(`/m/${CODE}`);
      expect(guestRewritePath(`/${s}/${CODE}`), s).toBeNull();
    }
  });

  it("test_AS_205_only_the_code_decides_old_wrong_or_diacritic_names_open_the_same_table", () => {
    for (const name of ["caffe-bar-demo", "staro-ime", "Ćaffe%20Bar", "%C4%8Caffe", "x", "Caffe.Bar", "%E0%A4%A"]) {
      expect(guestRewritePath(`/${name}/${CODE}`), name).toBe(`/m/${CODE}`);
    }
  });

  it("test_AS_205_only_the_exact_code_format_is_recognised", () => {
    for (const path of [
      `/${CODE}`, `/a/b/${CODE}`, `/a/${CODE}/orders`, `/a/${CODE.slice(1)}`, `/a/${CODE}x`, `/a/${CODE.slice(1)}-`,
      "/nepostojeca/stranica", `/.well-known/${CODE}`, `/_next/${CODE}`, `//${CODE}`, `/%61dmin/${CODE}`, `/Panel/${CODE}`, `/a%2Fb/${CODE}`,
    ]) {
      expect(guestRewritePath(path), path).toBeNull();
    }
    for (let i = 0; i < 200; i++) expect(guestRewritePath(`/lokal/${generateTableToken()}`)).not.toBeNull();
  });

  it("test_AS_205_new_qr_address_carries_name_and_code_and_old_formats_keep_m", () => {
    expect(menuUrl(CODE, "Kafić Šank", `${SITE}/`, true)).toBe(`${SITE}/kafic-sank/${CODE}`);
    expect(menuUrl(CODE, "Panel", SITE, true)).toBe(`${SITE}/panel-lokal/${CODE}`);
    const hex = "a".repeat(64); // stari kodovi (F136) nisu formata koji proxy prepoznaje
    expect(menuUrl(hex, "Kafić", SITE, true)).toBe(`${SITE}/m/${hex}`);
    expect(() => menuUrl(CODE, "Kafić", "", true)).toThrow(/NEXT_PUBLIC_SITE_URL/);
    expect(() => menuUrl(CODE, "Kafić", "http://qr.example.rs", true)).toThrow(/https/);
  });

  it("test_AS_086_renaming_the_venue_changes_only_the_name_part_and_the_old_address_still_opens_the_table", () => {
    const before = new URL(menuUrl(CODE, "Stari naziv", SITE, true)).pathname;
    const after = new URL(menuUrl(CODE, "Novi naziv", SITE, true)).pathname;
    expect(before).not.toBe(after);
    expect(guestRewritePath(before)).toBe(`/m/${CODE}`);
    expect(guestRewritePath(after)).toBe(`/m/${CODE}`);
  });
});

describe("AS-205 proxy: nova adresa je isti meni, /m/ ostaje", () => {
  it("test_AS_087_venue_address_is_served_by_the_table_menu_in_serbian", async () => {
    const res = await run(`/kafic-sank/${CODE}?x=1`, { cookie: "NEXT_LOCALE=en" });
    expect(res.status).toBe(200);
    expect(rewritten(res)).toBe(`/m/${CODE}`);
    expect(new URL(getRewrittenUrl(res as never)!).search).toBe("?x=1");
    expect(guestHeader(res)).toBe("1");
    expect(res.headers.get("location")).toBeNull();
    expect(unstable_doesMiddlewareMatch({ config, url: `/kafic-sank/${CODE}` })).toBe(true);
    expect(isGuestPath(`/kafic-sank/${CODE}`)).toBe(true);
  });

  it("test_AS_087_printed_m_address_is_neither_redirected_nor_rewritten", async () => {
    const res = await run(`/m/${CODE}`);
    expect(rewritten(res)).toBeNull();
    expect(res.headers.get("location")).toBeNull();
    expect(guestHeader(res)).toBe("1");
  });

  it("test_AS_094_other_paths_are_not_swallowed_and_client_guest_header_is_ignored", async () => {
    for (const path of ["/nepostojeca/stranica", "/neki-lokal/prekratko", "/prijava", `/dev/${CODE}`, `/api/${CODE}`]) {
      const res = await run(path, { [GUEST_ROUTE_HEADER]: "1" });
      expect(rewritten(res), path).toBeNull();
      expect(guestHeader(res), path).toBeNull();
      expect(isGuestPath(path), path).toBe(false);
    }
  });

  it("test_AS_205_protected_areas_stay_protected_for_code_shaped_addresses", async () => {
    for (const area of ["admin", "panel", "osoblje", "nalog", "%70anel"]) {
      const res = await run(`/${area}/${CODE}`);
      expect(res.status, area).toBe(307);
      expect(res.headers.get("location"), area).toContain("/prijava");
      expect(rewritten(res), area).toBeNull();
    }
  });
});
