import { describe, expect, it, vi } from "vitest";
import { uploadCategoryImageDirect, type DirectUploadDeps } from "@/lib/menu/category-image-client";
import { compressImage, scaledSize } from "@/lib/menu/image-compress";

const V = "22222222-2222-4222-8222-222222222222";
const fd = (file: Blob | null = new File(["x"], "a.png", { type: "image/png" })) => {
  const f = new FormData();
  f.set("categoryId", "c1");
  if (file) f.set("file", file);
  return f;
};
const mk = (over: Partial<DirectUploadDeps> = {}) => {
  const d = {
    compress: vi.fn(async () => ({ ok: true as const, blob: new Blob(["w"], { type: "image/webp" }) })),
    storageUpload: vi.fn(async () => ({ error: null })),
    confirm: vi.fn(async () => ({ ok: true as const, url: "u" })),
    newId: () => "uuid",
    ...over,
  };
  return d as DirectUploadDeps & typeof d;
};

describe("AS-067 direktan upload iz browsera u Storage", () => {
  it("test_AS_067_uploads_compressed_blob_to_venue_folder_and_sends_server_only_the_path", async () => {
    const d = mk();
    const r = await uploadCategoryImageDirect(d, V, fd());
    expect(r).toEqual({ ok: true, url: "u" });
    expect(d.storageUpload).toHaveBeenCalledWith(`${V}/categories/c1-uuid.webp`, expect.any(Blob));
    expect(d.confirm).toHaveBeenCalledWith({ categoryId: "c1", path: `${V}/categories/c1-uuid.webp` });
  });
  it("test_AS_069_missing_file_and_unreadable_image_are_rejected_without_upload", async () => {
    const d = mk();
    expect(await uploadCategoryImageDirect(d, V, fd(null))).toEqual({ ok: false, error: "imageRequired" });
    const bad = mk({ compress: async () => ({ ok: false, error: "imageBadType" }) });
    expect(await uploadCategoryImageDirect(bad, V, fd())).toEqual({ ok: false, error: "imageBadType" });
    expect(bad.storageUpload).not.toHaveBeenCalled();
    expect(d.storageUpload).not.toHaveBeenCalled();
  });
  it("test_AS_067_disabled_venue_owner_gets_forbidden_from_storage_policy", async () => {
    for (const error of [{ message: "new row violates row-level security policy", statusCode: "403" }, { statusCode: 403 }]) {
      const d = mk({ storageUpload: async () => ({ error }) });
      expect(await uploadCategoryImageDirect(d, V, fd())).toEqual({ ok: false, error: "forbidden" });
      expect(d.confirm).not.toHaveBeenCalled();
    }
    const other = mk({ storageUpload: async () => ({ error: { message: "boom", statusCode: "500" } }) });
    expect(await uploadCategoryImageDirect(other, V, fd())).toEqual({ ok: false, error: "generic" });
    const noMsg = mk({ storageUpload: async () => ({ error: {} }) });
    expect(await uploadCategoryImageDirect(noMsg, V, fd())).toEqual({ ok: false, error: "generic" });
  });
});

describe("AS-067 smanjivanje slike u browseru", () => {
  it("test_AS_067_scaled_size_caps_longest_side_at_1600_and_never_upscales", () => {
    expect(scaledSize(4000, 2000)).toEqual({ width: 1600, height: 800 });
    expect(scaledSize(1000, 3200)).toEqual({ width: 500, height: 1600 });
    expect(scaledSize(800, 600)).toEqual({ width: 800, height: 600 });
    expect(scaledSize(1, 5000)).toEqual({ width: 1, height: 1600 });
  });

  const stub = (opts: { decode?: boolean; ctx?: boolean; sizes?: number[]; type?: string }) => {
    const sizes = [...(opts.sizes ?? [100])];
    const close = vi.fn();
    vi.stubGlobal("createImageBitmap", opts.decode === false ? vi.fn().mockRejectedValue(new Error("x")) : vi.fn().mockResolvedValue({ width: 4000, height: 2000, close }));
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => (opts.ctx === false ? null : { drawImage: vi.fn() }),
      toBlob: (cb: (b: Blob | null) => void) => {
        const n = sizes.shift();
        cb(n === undefined ? null : ({ size: n, type: opts.type ?? "image/webp" } as Blob));
      },
    };
    vi.spyOn(document, "createElement").mockReturnValue(canvas as unknown as HTMLElement);
    return { canvas, close };
  };

  it("test_AS_067_compress_encodes_webp_at_scaled_size", async () => {
    const { canvas, close } = stub({});
    const r = await compressImage(new File(["x"], "a.png"));
    expect(r.ok).toBe(true);
    expect([canvas.width, canvas.height]).toEqual([1600, 800]);
    expect(close).toHaveBeenCalled();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  it("test_AS_069_compress_rejects_undecodable_file_as_bad_type", async () => {
    stub({ decode: false });
    expect(await compressImage(new File(["x"], "a.png"))).toEqual({ ok: false, error: "imageBadType" });
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  it("test_AS_069_compress_lowers_quality_then_gives_up_when_still_over_5mb", async () => {
    const big = 6 * 1024 * 1024;
    stub({ sizes: [big, 100] });
    expect((await compressImage(new File(["x"], "a.png"))).ok).toBe(true);
    stub({ sizes: [big, big, big] });
    expect(await compressImage(new File(["x"], "a.png"))).toEqual({ ok: false, error: "imageTooLarge" });
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  it("test_AS_067_compress_generic_error_without_canvas_or_webp_support", async () => {
    stub({ ctx: false });
    expect(await compressImage(new File(["x"], "a.png"))).toEqual({ ok: false, error: "generic" });
    stub({ type: "application/octet-stream" });
    expect(await compressImage(new File(["x"], "a.png"))).toEqual({ ok: false, error: "generic" });
    stub({ sizes: [] });
    expect(await compressImage(new File(["x"], "a.png"))).toEqual({ ok: false, error: "generic" });
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  it("test_AS_067_safari_png_from_webp_request_falls_back_to_jpeg", async () => {
    const calls: string[] = [];
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 100, height: 100, close: vi.fn() }));
    const canvas = {
      getContext: () => ({ drawImage: vi.fn() }),
      toBlob: (cb: (b: Blob | null) => void, type: string) => {
        calls.push(type);
        cb({ size: 100, type: type === "image/webp" ? "image/png" : type } as Blob);
      },
    };
    vi.spyOn(document, "createElement").mockReturnValue(canvas as unknown as HTMLElement);
    const r = await compressImage(new File(["x"], "a.png"));
    expect(calls).toEqual(["image/webp", "image/jpeg"]);
    expect(r.ok && r.blob.type).toBe("image/jpeg");
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  it("test_AS_067_sends_original_when_compression_fails_and_original_is_allowed_and_small", async () => {
    stub({ ctx: false });
    const orig = new File(["x"], "a.png", { type: "image/png" });
    const r = await compressImage(orig);
    expect(r).toEqual({ ok: true, blob: orig });
    const huge = new File(["x"], "b.png", { type: "image/png" });
    Object.defineProperty(huge, "size", { value: 6 * 1024 * 1024 });
    stub({ sizes: [6 * 1024 * 1024, 6 * 1024 * 1024, 6 * 1024 * 1024] });
    expect(await compressImage(huge)).toEqual({ ok: false, error: "imageTooLarge" });
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  it("test_AS_067_path_extension_follows_actual_blob_type_and_failed_confirm_removes_object", async () => {
    const jpeg = mk({ compress: async () => ({ ok: true, blob: new Blob(["j"], { type: "image/jpeg" }) }), storageRemove: vi.fn(async () => {}), confirm: vi.fn(async () => ({ ok: false as const, error: "imageBadType" as const })) });
    expect(await uploadCategoryImageDirect(jpeg, V, fd())).toEqual({ ok: false, error: "imageBadType" });
    expect(jpeg.storageUpload).toHaveBeenCalledWith(`${V}/categories/c1-uuid.jpg`, expect.any(Blob));
    expect(jpeg.storageRemove).toHaveBeenCalledWith(`${V}/categories/c1-uuid.jpg`);
    const thrown = mk({ storageRemove: vi.fn(async () => { throw new Error("x"); }), confirm: vi.fn(async () => { throw new Error("net"); }) });
    expect(await uploadCategoryImageDirect(thrown, V, fd())).toEqual({ ok: false, error: "generic" });
    expect(thrown.storageRemove).not.toHaveBeenCalled();
    // najbolji pokušaj: pad brisanja ne mijenja razlog odbijanja
    const failing = mk({ storageRemove: vi.fn(async () => { throw new Error("x"); }), confirm: vi.fn(async () => ({ ok: false as const, error: "imageTooLarge" as const })) });
    expect(await uploadCategoryImageDirect(failing, V, fd())).toEqual({ ok: false, error: "imageTooLarge" });
    expect(failing.storageRemove).toHaveBeenCalled();
    const odd = mk({ compress: async () => ({ ok: true, blob: new Blob(["j"], { type: "image/gif" }) }) });
    expect(await uploadCategoryImageDirect(odd, V, fd())).toEqual({ ok: false, error: "imageBadType" });
    expect(odd.storageUpload).not.toHaveBeenCalled();
  });
});
