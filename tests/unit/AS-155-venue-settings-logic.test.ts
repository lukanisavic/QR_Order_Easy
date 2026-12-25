// F065: logika podešavanja lokala — naziv (AS-155), logo (AS-156), boja i čitljiv tekst (AS-157).
import { describe, expect, it, vi } from "vitest";
import { buildBrandStyle } from "@/lib/guest/branding";
import { confirmVenueLogo, logoPathRegex, readableTextColor, removeVenueLogo, updateVenueSettings, venueSettingsSchema, type LogoDeps, type VenueSettingsDeps } from "@/lib/venue/settings";

const V = "11111111-1111-4111-8111-111111111111";
const UUID = "22222222-2222-4222-8222-222222222222";
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);

function settingsDeps(over: Partial<VenueSettingsDeps> = {}): VenueSettingsDeps & { update: ReturnType<typeof vi.fn> } {
  return { actor: async () => ({ venueId: V }), update: vi.fn(async () => ({ data: [{ id: V }], error: null })), ...over } as never;
}

describe("AS-155 naziv lokala", () => {
  it("test_AS_155_owner_changes_name_trimmed_for_own_venue_only", async () => {
    const d = settingsDeps();
    expect(await updateVenueSettings(d, { name: "  Novi naziv  ", brandColor: "" })).toEqual({ ok: true });
    expect(d.update).toHaveBeenCalledWith(V, { name: "Novi naziv", brand_color: null });
  });
  it("test_AS_155_empty_or_too_long_name_rejected_without_write", async () => {
    const d = settingsDeps();
    expect(await updateVenueSettings(d, { name: "   ", brandColor: "" })).toEqual({ ok: false, error: "nameRequired", field: "name" });
    expect(await updateVenueSettings(d, { name: "x".repeat(121), brandColor: "" })).toEqual({ ok: false, error: "nameTooLong", field: "name" });
    expect(d.update).not.toHaveBeenCalled();
  });
  it("test_AS_155_non_owner_forbidden_and_garbage_input_invalid", async () => {
    const d = settingsDeps({ actor: async () => null });
    expect(await updateVenueSettings(d, { name: "A", brandColor: "" })).toEqual({ ok: false, error: "forbidden" });
    expect(await updateVenueSettings(settingsDeps(), 42)).toEqual({ ok: false, error: "invalidInput" });
    expect(d.update).not.toHaveBeenCalled();
  });
  it("test_AS_155_db_error_and_missing_row_map_to_generic_and_notFound", async () => {
    expect(await updateVenueSettings(settingsDeps({ update: async () => ({ data: null, error: new Error("x") }) }), { name: "A" })).toEqual({ ok: false, error: "generic" });
    expect(await updateVenueSettings(settingsDeps({ update: async () => ({ data: [], error: null }) }), { name: "A" })).toEqual({ ok: false, error: "notFound" });
  });
});

describe("AS-157 boja", () => {
  it("test_AS_157_valid_hex_saved_lowercase_invalid_rejected", async () => {
    const d = settingsDeps();
    expect(await updateVenueSettings(d, { name: "A", brandColor: "#FF6600" })).toEqual({ ok: true });
    expect(d.update).toHaveBeenCalledWith(V, { name: "A", brand_color: "#ff6600" });
    for (const bad of ["red", "#fff", "#gggggg", "ff6600", "#ff66001"]) {
      expect(await updateVenueSettings(d, { name: "A", brandColor: bad })).toEqual({ ok: false, error: "colorInvalid", field: "brandColor" });
    }
    expect(d.update).toHaveBeenCalledTimes(1);
  });
  it("test_AS_157_schema_empty_or_missing_colour_means_default_null", () => {
    expect(venueSettingsSchema.parse({ name: "A" }).brandColor).toBeNull();
    expect(venueSettingsSchema.parse({ name: "A", brandColor: null }).brandColor).toBeNull();
    expect(venueSettingsSchema.parse({ name: "A", brandColor: " " }).brandColor).toBeNull();
  });
  it("test_AS_157_text_colour_is_readable_on_light_and_dark_backgrounds", () => {
    expect(readableTextColor("#ffffff")).toBe("#111111");
    expect(readableTextColor("#facc15")).toBe("#111111");
    expect(readableTextColor("#000000")).toBe("#ffffff");
    expect(readableTextColor("#1e3a8a")).toBe("#ffffff");
    expect(readableTextColor(null)).toBeNull();
    expect(readableTextColor("nije-boja")).toBeNull();
  });
  it("test_AS_157_guest_style_carries_brand_and_contrast_or_nothing", () => {
    expect(buildBrandStyle("#000000")).toEqual({ "--brand-color": "#000000", "--brand-contrast": "#ffffff" });
    expect(buildBrandStyle("#ffffff")).toEqual({ "--brand-color": "#ffffff", "--brand-contrast": "#111111" });
    expect(buildBrandStyle(null)).toBeUndefined();
    expect(buildBrandStyle("pokvareno")).toEqual({ "--brand-color": "pokvareno" });
  });
});

function logoDeps(over: Partial<LogoDeps> = {}, initialLogo: string | null = null) {
  const removed: string[] = [];
  let stored = initialLogo;
  const d = {
    actor: async () => ({ venueId: V }),
    download: async () => PNG,
    publicUrl: (p: string) => `http://x/venue-images/${p}`,
    currentUrl: async () => stored,
    setLogoUrl: vi.fn(async (_v: string, url: string | null) => {
      stored = url;
      return { data: [{ id: V }], error: null as unknown };
    }),
    removeObject: async (p: string) => void removed.push(p),
    pathFromUrl: (u: string) => u.split("/venue-images/")[1] ?? null,
    ...over,
  } as LogoDeps & { setLogoUrl: ReturnType<typeof vi.fn> };
  return { d, removed };
}
const PATH = `${V}/logo/${UUID}.png`;

describe("AS-156 logo", () => {
  it("test_AS_156_confirm_sweeps_old_unreferenced_logo_objects_but_not_fresh_or_foreign_ones", async () => {
    const now = Date.parse("2026-12-24T12:00:00Z");
    const stray = `${V}/logo/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png`;
    const fresh = `${V}/logo/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.png`;
    const { d, removed } = logoDeps({
      now: () => now,
      listLogoObjects: async () => [
        { path: PATH, createdAt: "2026-12-24T00:00:00Z" }, // upravo potvrđeni: ostaje
        { path: stray, createdAt: "2026-12-24T11:00:00Z" }, // star sat: briše se
        { path: fresh, createdAt: "2026-12-24T11:55:00Z" }, // 5 min: moguća otprema u drugoj kartici
        { path: `${V}/logo/nema-datuma.png`, createdAt: null },
        { path: "tudje/logo/x.png", createdAt: "2020-01-01T00:00:00Z" },
      ],
    });
    expect(await confirmVenueLogo(d, PATH)).toEqual({ ok: true, url: `http://x/venue-images/${PATH}` });
    expect(removed).toEqual([stray]);
  });
  it("test_AS_156_sweep_failure_never_turns_a_saved_logo_into_an_error", async () => {
    const { d } = logoDeps({ listLogoObjects: async () => { throw new Error("list"); } });
    expect(await confirmVenueLogo(d, PATH)).toEqual({ ok: true, url: `http://x/venue-images/${PATH}` });
    const g = logoDeps({ listLogoObjects: async () => [{ path: `${V}/logo/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png`, createdAt: "2020-01-01T00:00:00Z" }], removeObject: async () => { throw new Error("rm"); } });
    expect(await confirmVenueLogo(g.d, PATH)).toMatchObject({ ok: true });
  });
  it("test_AS_156_confirm_sets_url_and_deletes_previous_logo", async () => {
    const { d, removed } = logoDeps({}, `http://x/venue-images/${V}/logo/old.png`);
    expect(await confirmVenueLogo(d, PATH)).toEqual({ ok: true, url: `http://x/venue-images/${PATH}` });
    expect(d.setLogoUrl).toHaveBeenCalledWith(V, PATH);
    expect(removed).toEqual([`${V}/logo/old.png`]);
  });
  it("test_AS_156_path_outside_own_logo_folder_forbidden", async () => {
    const { d } = logoDeps();
    const other = "33333333-3333-4333-8333-333333333333";
    for (const p of [`${other}/logo/${UUID}.png`, `${V}/categories/${UUID}.png`, `${V}/logo/../x.png`, `${V}/logo/${UUID}.gif`]) {
      expect(await confirmVenueLogo(d, p)).toEqual({ ok: false, error: "forbidden" });
    }
    expect(d.setLogoUrl).not.toHaveBeenCalled();
    expect(logoPathRegex(V).test(PATH)).toBe(true);
  });
  it("test_AS_156_non_owner_and_missing_path_rejected", async () => {
    expect(await confirmVenueLogo(logoDeps({ actor: async () => null }).d, PATH)).toEqual({ ok: false, error: "forbidden" });
    expect(await confirmVenueLogo(logoDeps().d, undefined)).toEqual({ ok: false, error: "imageRequired" });
    expect(await confirmVenueLogo(logoDeps({ download: async () => null }).d, PATH)).toEqual({ ok: false, error: "imageRequired" });
  });
  it("test_AS_156_wrong_content_or_too_big_is_removed_from_storage", async () => {
    const fake = logoDeps({ download: async () => new TextEncoder().encode("<svg onload=alert(1)>") });
    expect(await confirmVenueLogo(fake.d, PATH)).toEqual({ ok: false, error: "imageBadType" });
    expect(fake.removed).toEqual([PATH]);
    const jpgNamedPng = logoDeps({ download: async () => Uint8Array.from([0xff, 0xd8, 0xff, 0]) });
    expect(await confirmVenueLogo(jpgNamedPng.d, PATH)).toEqual({ ok: false, error: "imageBadType" });
    const big = logoDeps({ download: async () => { const b = new Uint8Array(5 * 1024 * 1024 + 1); b.set(PNG); return b; } });
    expect(await confirmVenueLogo(big.d, PATH)).toEqual({ ok: false, error: "imageTooLarge" });
    expect(big.removed).toEqual([PATH]);
    expect(fake.d.setLogoUrl).not.toHaveBeenCalled();
  });
  it("test_AS_156_db_error_keeps_uploaded_object_and_zero_rows_removes_it", async () => {
    const e = logoDeps({ setLogoUrl: vi.fn(async () => ({ data: null, error: new Error("x") })) as never });
    expect(await confirmVenueLogo(e.d, PATH)).toEqual({ ok: false, error: "generic" });
    expect(e.removed).toEqual([]);
    const n = logoDeps({ setLogoUrl: vi.fn(async () => ({ data: [], error: null })) as never });
    expect(await confirmVenueLogo(n.d, PATH)).toEqual({ ok: false, error: "notFound" });
    expect(n.removed).toEqual([PATH]);
  });
  it("test_AS_156_post_save_cleanup_failure_keeps_db_url_and_new_file_and_reports_ok", async () => {
    const { d, removed } = logoDeps({ removeObject: async () => { throw new Error("storage down"); } }, `http://x/venue-images/${V}/logo/old.png`);
    expect(await confirmVenueLogo(d, PATH)).toEqual({ ok: true, url: `http://x/venue-images/${PATH}` });
    expect(d.setLogoUrl).toHaveBeenCalledWith(V, PATH);
    expect(removed).not.toContain(PATH);
    const r = logoDeps({ removeObject: async () => { throw new Error("x"); } }, `http://x/venue-images/${PATH}`);
    expect(await removeVenueLogo(r.d)).toEqual({ ok: true, url: null });
  });
  it("test_AS_156_remove_clears_url_and_object_only_for_owner", async () => {
    const { d, removed } = logoDeps({}, `http://x/venue-images/${PATH}`);
    expect(await removeVenueLogo(d)).toEqual({ ok: true, url: null });
    expect(d.setLogoUrl).toHaveBeenCalledWith(V, null);
    expect(removed).toEqual([PATH]);
    expect(await removeVenueLogo(logoDeps({ actor: async () => null }).d)).toEqual({ ok: false, error: "forbidden" });
    expect(await removeVenueLogo(logoDeps({ setLogoUrl: vi.fn(async () => ({ data: null, error: new Error("x") })) as never }).d)).toEqual({ ok: false, error: "generic" });
    expect(await removeVenueLogo(logoDeps({ setLogoUrl: vi.fn(async () => ({ data: [], error: null })) as never }).d)).toEqual({ ok: false, error: "notFound" });
  });
});
