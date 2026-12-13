import { describe, expect, it, vi } from "vitest";
import { IMAGE_MAX_BYTES, sniffImageType, uploadCategoryImage, validateImageMeta, type ImageDeps } from "@/lib/menu/category-image";

const ID = "11111111-1111-4111-8111-111111111111";
const JPG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const WEBP = Uint8Array.from([...Buffer.from("RIFF"), 1, 0, 0, 0, ...Buffer.from("WEBP")]);
const file = (bytes: Uint8Array, type: string, size = bytes.length) => ({ type, size, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer });

function deps(over: Partial<ImageDeps> = {}) {
  const d = {
    actor: vi.fn(async () => ({ venueId: "v1" })),
    categoryExists: vi.fn(async () => true as boolean | null),
    upload: vi.fn(async (p: string) => ({ url: `http://x/storage/v1/object/public/venue-images/${p}`, error: null as unknown })),
    setImageUrl: vi.fn(async () => ({ data: [{ id: ID }] as { id: string }[] | null, error: null as unknown })),
    removeObject: vi.fn(async () => {}),
    pathFromUrl: (u: string) => u.split("/venue-images/")[1] ?? null,
    currentUrl: vi.fn(async () => null as string | null),
    ...over,
  };
  return d as ImageDeps & typeof d;
}

describe("AS-067 upload slike kategorije (logika)", () => {
  it("test_AS_067_accepts_jpg_png_webp_up_to_5mb", async () => {
    for (const [b, t, ext] of [[JPG, "image/jpeg", "jpg"], [PNG, "image/png", "png"], [WEBP, "image/webp", "webp"]] as const) {
      const d = deps();
      const r = await uploadCategoryImage(d, ID, file(b, t), () => "n1");
      expect(r.ok).toBe(true);
      expect(d.upload).toHaveBeenCalledWith(`v1/categories/${ID}-n1.${ext}`, expect.anything(), t);
      expect(d.setImageUrl).toHaveBeenCalledWith("v1", ID, expect.stringContaining(`.${ext}`));
    }
  });
  it("test_AS_067_exactly_5mb_is_allowed", () => {
    expect(validateImageMeta({ type: "image/png", size: IMAGE_MAX_BYTES })).toBeNull();
  });
  it("test_AS_067_replaces_old_image_object", async () => {
    const d = deps({ currentUrl: vi.fn(async () => "http://x/venue-images/v1/categories/old.png") });
    await uploadCategoryImage(d, ID, file(JPG, "image/jpeg"), () => "n");
    expect(d.removeObject).toHaveBeenCalledWith("v1/categories/old.png");
  });
  it("test_AS_067_sniff_types", () => {
    expect(sniffImageType(JPG)).toBe("image/jpeg");
    expect(sniffImageType(PNG)).toBe("image/png");
    expect(sniffImageType(WEBP)).toBe("image/webp");
    expect(sniffImageType(Uint8Array.from([1, 2, 3]))).toBeNull();
  });
});

describe("AS-069 odbijanje velike/nepodržane slike (logika)", () => {
  it("test_AS_069_rejects_over_5mb", async () => {
    const d = deps();
    const r = await uploadCategoryImage(d, ID, file(JPG, "image/jpeg", IMAGE_MAX_BYTES + 1), () => "n");
    expect(r).toEqual({ ok: false, error: "imageTooLarge" });
    expect(d.upload).not.toHaveBeenCalled();
  });
  it("test_AS_069_rejects_oversized_real_bytes_even_if_size_lies", async () => {
    const big = new Uint8Array(IMAGE_MAX_BYTES + 1);
    big.set(JPG);
    const r = await uploadCategoryImage(deps(), ID, file(big, "image/jpeg", 10), () => "n");
    expect(r).toEqual({ ok: false, error: "imageTooLarge" });
  });
  it("test_AS_069_rejects_unsupported_formats", async () => {
    for (const t of ["image/gif", "image/svg+xml", "application/pdf", ""]) {
      const d = deps();
      expect(await uploadCategoryImage(d, ID, file(JPG, t), () => "n")).toEqual({ ok: false, error: "imageBadType" });
      expect(d.upload).not.toHaveBeenCalled();
    }
  });
  it("test_AS_069_rejects_fake_type_not_matching_content", async () => {
    const d = deps();
    expect(await uploadCategoryImage(d, ID, file(Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0, 0]), "image/png"), () => "n")).toEqual({ ok: false, error: "imageBadType" });
    expect(d.upload).not.toHaveBeenCalled();
  });
  it("test_AS_069_failure_branches", async () => {
    expect(await uploadCategoryImage(deps(), "bad", file(JPG, "image/jpeg"), () => "n")).toEqual({ ok: false, error: "invalidInput" });
    expect(await uploadCategoryImage(deps(), ID, null, () => "n")).toEqual({ ok: false, error: "imageRequired" });
    expect(await uploadCategoryImage(deps({ actor: async () => null }), ID, file(JPG, "image/jpeg"), () => "n")).toEqual({ ok: false, error: "forbidden" });
    expect(await uploadCategoryImage(deps({ categoryExists: async () => false }), ID, file(JPG, "image/jpeg"), () => "n")).toEqual({ ok: false, error: "notFound" });
    expect(await uploadCategoryImage(deps({ categoryExists: async () => null }), ID, file(JPG, "image/jpeg"), () => "n")).toEqual({ ok: false, error: "generic" });
    expect(await uploadCategoryImage(deps({ upload: async () => ({ url: null, error: new Error("net") }) }), ID, file(JPG, "image/jpeg"), () => "n")).toEqual({ ok: false, error: "generic" });
    const d = deps({ setImageUrl: async () => ({ data: [], error: null }) });
    expect(await uploadCategoryImage(d, ID, file(JPG, "image/jpeg"), () => "n")).toEqual({ ok: false, error: "notFound" });
    expect(d.removeObject).toHaveBeenCalled();
  });
});
