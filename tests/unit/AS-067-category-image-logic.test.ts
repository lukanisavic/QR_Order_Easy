import { describe, expect, it, vi } from "vitest";
import { IMAGE_MAX_BYTES, categoryImagePathRegex, confirmCategoryImage, sniffImageType, validateImageMeta, type ImageDeps } from "@/lib/menu/category-image";

const ID = "11111111-1111-4111-8111-111111111111";
const V = "22222222-2222-4222-8222-222222222222";
const U = "33333333-3333-4333-8333-333333333333";
const PATH = `${V}/categories/${ID}-${U}.webp`;
const JPG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const WEBP = Uint8Array.from([...Buffer.from("RIFF"), 1, 0, 0, 0, ...Buffer.from("WEBP")]);

function deps(over: Partial<ImageDeps> = {}) {
  const d = {
    actor: vi.fn(async () => ({ venueId: V })),
    categoryExists: vi.fn(async () => true as boolean | null),
    download: vi.fn(async () => WEBP as Uint8Array | null),
    publicUrl: (p: string) => `http://x/storage/v1/object/public/venue-images/${p}`,
    setImageUrl: vi.fn(async () => ({ data: [{ id: ID }] as { id: string }[] | null, error: null as unknown })),
    removeObject: vi.fn(async () => {}),
    pathFromUrl: (u: string) => u.split("/venue-images/")[1] ?? null,
    currentUrl: vi.fn(async () => null as string | null),
    ...over,
  };
  return d as ImageDeps & typeof d;
}

describe("AS-067 potvrda slike kategorije otpremljene direktno u Storage (logika)", () => {
  it("test_AS_067_confirms_webp_in_own_venue_folder_and_stores_public_url", async () => {
    const d = deps();
    const r = await confirmCategoryImage(d, ID, PATH);
    expect(r).toEqual({ ok: true, url: `http://x/storage/v1/object/public/venue-images/${PATH}` });
    expect(d.setImageUrl).toHaveBeenCalledWith(V, ID, expect.stringContaining(PATH));
  });
  it("test_AS_067_accepts_jpg_png_by_matching_extension", async () => {
    for (const [b, ext] of [[JPG, "jpg"], [PNG, "png"]] as const) {
      const d = deps({ download: async () => b });
      expect((await confirmCategoryImage(d, ID, `${V}/categories/${ID}-${U}.${ext}`)).ok).toBe(true);
    }
  });
  it("test_AS_067_exactly_5mb_is_allowed", () => {
    expect(validateImageMeta({ type: "image/png", size: IMAGE_MAX_BYTES })).toBeNull();
  });
  it("test_AS_067_replaces_old_image_object", async () => {
    // prvo čitanje: stara slika; poslije upisa red pokazuje na novu
    const d = deps({ currentUrl: vi.fn(async () => `http://x/venue-images/${PATH}`).mockResolvedValueOnce("http://x/venue-images/v1/categories/old.png") });
    await confirmCategoryImage(d, ID, PATH);
    expect(d.removeObject).toHaveBeenCalledWith("v1/categories/old.png");
  });
  it("test_AS_067_sniff_types", () => {
    expect(sniffImageType(JPG)).toBe("image/jpeg");
    expect(sniffImageType(PNG)).toBe("image/png");
    expect(sniffImageType(WEBP)).toBe("image/webp");
    expect(sniffImageType(Uint8Array.from([1, 2, 3]))).toBeNull();
  });
  it("test_AS_067_path_outside_own_venue_or_other_category_is_forbidden_and_nothing_written", async () => {
    const bad = [
      `${U}/categories/${ID}-${U}.webp`, // tuđi lokal
      `${V}/categories/${U}-${U}.webp`, // druga kategorija
      `${V}/../${V}/categories/${ID}-${U}.webp`,
      `${V}/categories/${ID}-${U}.svg`,
      `${V}/other/${ID}-${U}.webp`,
    ];
    for (const p of bad) {
      const d = deps();
      expect(await confirmCategoryImage(d, ID, p)).toEqual({ ok: false, error: "forbidden" });
      expect(d.setImageUrl).not.toHaveBeenCalled();
    }
    expect(categoryImagePathRegex(V, ID).test(PATH)).toBe(true);
  });
});

describe("AS-069 odbijanje velike/nepodržane slike (logika)", () => {
  it("test_AS_069_rejects_over_5mb_object_and_removes_it", async () => {
    const big = new Uint8Array(IMAGE_MAX_BYTES + 1);
    big.set(WEBP);
    const d = deps({ download: async () => big });
    expect(await confirmCategoryImage(d, ID, PATH)).toEqual({ ok: false, error: "imageTooLarge" });
    expect(d.removeObject).toHaveBeenCalledWith(PATH);
    expect(d.setImageUrl).not.toHaveBeenCalled();
  });
  it("test_AS_069_rejects_non_image_content_and_removes_it", async () => {
    const d = deps({ download: async () => Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0, 0]) });
    expect(await confirmCategoryImage(d, ID, PATH)).toEqual({ ok: false, error: "imageBadType" });
    expect(d.removeObject).toHaveBeenCalledWith(PATH);
  });
  it("test_AS_069_rejects_extension_not_matching_content", async () => {
    const d = deps({ download: async () => PNG });
    expect(await confirmCategoryImage(d, ID, PATH)).toEqual({ ok: false, error: "imageBadType" });
  });
  it("test_AS_069_failure_branches", async () => {
    expect(await confirmCategoryImage(deps(), "bad", PATH)).toEqual({ ok: false, error: "invalidInput" });
    expect(await confirmCategoryImage(deps(), ID, 5)).toEqual({ ok: false, error: "invalidInput" });
    expect(await confirmCategoryImage(deps({ actor: async () => null }), ID, PATH)).toEqual({ ok: false, error: "forbidden" });
    expect(await confirmCategoryImage(deps({ categoryExists: async () => null }), ID, PATH)).toEqual({ ok: false, error: "generic" });
    const gone = deps({ categoryExists: async () => false });
    expect(await confirmCategoryImage(gone, ID, PATH)).toEqual({ ok: false, error: "notFound" });
    expect(gone.removeObject).toHaveBeenCalledWith(PATH);
    expect(await confirmCategoryImage(deps({ download: async () => null }), ID, PATH)).toEqual({ ok: false, error: "imageRequired" });
    const d = deps({ setImageUrl: async () => ({ data: [], error: null }) });
    expect(await confirmCategoryImage(d, ID, PATH)).toEqual({ ok: false, error: "notFound" });
    expect(d.removeObject).toHaveBeenCalled();
    const e = deps({ setImageUrl: async () => ({ data: null, error: new Error("x") }) });
    expect(await confirmCategoryImage(e, ID, PATH)).toEqual({ ok: false, error: "generic" });
  });
});
