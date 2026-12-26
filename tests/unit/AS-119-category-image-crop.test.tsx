/**
 * F201 (AS-119): slika kategorije se pri otpremanju isiječe na najuži prikazani odnos, da LCP slika na sporoj vezi ima
 * manje bajtova, a da se nigdje ne izgubi ništa što se vidi. Vrijeme (LCP < 3 s) mjeri tests/perf.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CATEGORY_IMAGE_MIN_ASPECT } from "@/lib/menu/category-image";
import { uploadCategoryImageDirect } from "@/lib/menu/category-image-client";
import { compressImage, croppedHeight, scaledSize } from "@/lib/menu/image-compress";
import { uploadLogoDirect } from "@/lib/venue/logo-client";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Lažni preglednik: pamti dimenzije platna i pravougaonik u koji je slika nacrtana. */
function browser(width: number, height: number, ctx = true) {
  const drawImage = vi.fn();
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width, height, close: vi.fn() }));
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => (ctx ? { drawImage } : null),
    toBlob: (cb: (b: Blob) => void, type: string) => cb(new Blob(["w"], { type })),
  };
  vi.spyOn(document, "createElement").mockReturnValue(canvas as unknown as HTMLElement);
  return { canvas, drawImage };
}

const png = () => new File(["x"], "a.png", { type: "image/png" });

/** Upload kroz stvarni klijentski tok i stvarnu kompresiju; vraća šta je nacrtano na platno. */
async function uploadCategory(width: number, height: number) {
  const b = browser(width, height);
  const fd = new FormData();
  fd.set("categoryId", "c1");
  fd.set("file", png());
  const storageUpload = vi.fn(async () => ({ error: null }));
  const r = await uploadCategoryImageDirect({ compress: compressImage, storageUpload, confirm: async () => ({ ok: true, url: "u" }), newId: () => "id" }, "v", fd);
  expect(r.ok).toBe(true);
  expect(storageUpload).toHaveBeenCalledTimes(1);
  const [, x, y, w, h] = b.drawImage.mock.calls[0] as [unknown, number, number, number, number];
  return { canvas: [b.canvas.width, b.canvas.height], draw: { x, y, w, h } };
}

/** Dio originala (u dijelovima 0..1) koji se vidi u okviru s object-cover (centar). */
function visible(imageAspect: number, boxAspect: number) {
  return imageAspect > boxAspect ? { w: boxAspect / imageAspect, h: 1 } : { w: 1, h: imageAspect / boxAspect };
}

describe("AS-119 isijecanje slike kategorije pri otpremanju", () => {
  it("test_AS_119_portrait_category_upload_is_cropped_in_the_centre_without_resampling_the_kept_part", async () => {
    const r = await uploadCategory(3000, 4000);
    expect(r.canvas).toEqual([1200, 1200]);
    // ista rezolucija kao bez isijecanja (1200x1600), po 200 px skinuto odozgo i odozdo
    expect(r.draw).toEqual({ x: 0, y: -200, w: 1200, h: 1600 });
  });

  it("test_AS_119_landscape_square_and_panorama_category_images_are_not_cropped", async () => {
    for (const [w, h, out] of [[4000, 3000, [1600, 1200]], [900, 900, [900, 900]], [3200, 800, [1600, 400]]] as const) {
      const r = await uploadCategory(w, h);
      expect(r.canvas).toEqual(out);
      expect(r.draw).toEqual({ x: 0, y: 0, w: out[0], h: out[1] });
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
  });

  it("test_AS_119_crop_removes_nothing_that_any_category_image_display_shows", () => {
    const read = (p: string) => readFileSync(path.resolve(import.meta.dirname, "../../src", p), "utf8");
    // jedini prikazi otpremljene slike: kvadratna sličica (vlasnik i superadmin) i kartica gosta visine 144 px
    expect(read("components/panel/categories-manager.tsx")).toContain('className="size-12 shrink-0 rounded-full object-cover"');
    expect(read("components/guest/category-card-image.tsx")).toContain('className="size-full rounded-full object-cover"');
    // širine kartice: ekran 280..1920 px, px-4, max-w-2xl, od 640 px dvije kolone s razmakom 16 px
    const card = (vw: number) => (vw >= 640 ? (Math.min(vw, 672) - 32 - 16) / 2 : vw - 32) - 2;
    const boxes = [1, ...Array.from({ length: 1641 }, (_, i) => card(280 + i) / 144)];
    for (const [w, h] of [[1067, 1600], [1080, 2400], [1200, 1600], [1600, 1067], [1000, 1000]]) {
      const size = scaledSize(w, h);
      const stored = size.width / croppedHeight(size.width, size.height, CATEGORY_IMAGE_MIN_ASPECT);
      const original = w / h;
      for (const box of boxes) {
        const before = visible(original, box);
        const after = visible(stored, box);
        // dio originala = zadržani dio (isijecanje) x vidljivi dio prikaza
        const kept = { w: Math.min(1, stored / original), h: Math.min(1, original / stored) };
        expect(kept.w * after.w).toBeCloseTo(before.w, 2);
        expect(kept.h * after.h).toBeCloseTo(before.h, 2);
      }
    }
  });

  it("test_AS_119_logo_upload_is_not_cropped", async () => {
    const b = browser(1000, 3000);
    const r = await uploadLogoDirect({ compress: compressImage, storageUpload: async () => ({ error: null }), confirm: async () => ({ ok: true, url: null }), newId: () => "id" }, "v", png());
    expect(r.ok).toBe(true);
    expect([b.canvas.width, b.canvas.height]).toEqual([533, 1600]);
  });

  it("test_AS_119_failure_portrait_without_canvas_still_uploads_the_allowed_original", async () => {
    browser(1000, 3000, false);
    const file = png();
    expect(await compressImage(file, { minAspect: CATEGORY_IMAGE_MIN_ASPECT })).toEqual({ ok: true, blob: file });
  });
});
