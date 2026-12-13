import { describe, expect, it, vi } from "vitest";
import { selectGalleryImage, type GalleryDeps } from "@/lib/menu/category-gallery";

const CAT = "11111111-1111-4111-8111-111111111111";
const mk = (o: Partial<GalleryDeps> = {}): GalleryDeps => ({
  actor: vi.fn().mockResolvedValue({ venueId: "v1" }),
  categoryExists: vi.fn().mockResolvedValue(true),
  setImageUrl: vi.fn().mockResolvedValue({ data: [{ id: CAT }], error: null }),
  removeObject: vi.fn().mockResolvedValue(undefined),
  pathFromUrl: (u) => (u.includes("/venue-images/") ? u.split("/venue-images/")[1] : null),
  currentUrl: vi.fn().mockResolvedValue(null),
  ...o,
});

describe("selectGalleryImage", () => {
  it("test_AS_068_owner_picks_gallery_image_and_category_gets_its_relative_path", async () => {
    const d = mk();
    const r = await selectGalleryImage(d, CAT, "kafa");
    expect(r).toEqual({ ok: true, url: "/galerija/kafa.webp" });
    expect(d.setImageUrl).toHaveBeenCalledWith("v1", CAT, "/galerija/kafa.webp");
  });

  it("test_AS_068_replacing_an_uploaded_image_removes_the_old_object_but_not_a_gallery_path", async () => {
    const d = mk({ currentUrl: vi.fn().mockResolvedValue("https://x.supabase.co/storage/v1/object/public/venue-images/v1/categories/a.png") });
    await selectGalleryImage(d, CAT, "pivo");
    expect(d.removeObject).toHaveBeenCalledWith("v1/categories/a.png");
    const d2 = mk({ currentUrl: vi.fn().mockResolvedValue("/galerija/kafa.webp") });
    await selectGalleryImage(d2, CAT, "pivo");
    expect(d2.removeObject).not.toHaveBeenCalled();
  });

  it.each([["unknown key", "nema-me"], ["arbitrary url", "https://evil.example/x.webp"], ["path traversal", "../kafa"], ["empty", ""], ["number", 5], ["null", null]])(
    "test_AS_068_rejects_%s_without_touching_the_database",
    async (_n, key) => {
      const d = mk();
      expect(await selectGalleryImage(d, CAT, key)).toEqual({ ok: false, error: "invalidInput" });
      expect(d.setImageUrl).not.toHaveBeenCalled();
    },
  );

  it("test_AS_068_rejects_bad_category_id", async () => {
    const d = mk();
    expect(await selectGalleryImage(d, "nije-uuid", "kafa")).toEqual({ ok: false, error: "invalidInput" });
    expect(d.actor).not.toHaveBeenCalled();
  });

  it("test_AS_068_non_owner_is_forbidden", async () => {
    const d = mk({ actor: vi.fn().mockResolvedValue(null) });
    expect(await selectGalleryImage(d, CAT, "kafa")).toEqual({ ok: false, error: "forbidden" });
    expect(d.setImageUrl).not.toHaveBeenCalled();
  });

  it("test_AS_068_category_of_other_venue_or_missing_is_notFound", async () => {
    const d = mk({ categoryExists: vi.fn().mockResolvedValue(false) });
    expect(await selectGalleryImage(d, CAT, "kafa")).toEqual({ ok: false, error: "notFound" });
    expect(d.setImageUrl).not.toHaveBeenCalled();
    const d2 = mk({ setImageUrl: vi.fn().mockResolvedValue({ data: [], error: null }) });
    expect(await selectGalleryImage(d2, CAT, "kafa")).toEqual({ ok: false, error: "notFound" });
  });

  it("test_AS_068_database_errors_map_to_generic_and_keep_old_image", async () => {
    const d = mk({ categoryExists: vi.fn().mockResolvedValue(null) });
    expect(await selectGalleryImage(d, CAT, "kafa")).toEqual({ ok: false, error: "generic" });
    const d2 = mk({
      currentUrl: vi.fn().mockResolvedValue("https://x/venue-images/v1/categories/a.png"),
      setImageUrl: vi.fn().mockResolvedValue({ data: null, error: new Error("boom") }),
    });
    expect(await selectGalleryImage(d2, CAT, "kafa")).toEqual({ ok: false, error: "generic" });
    expect(d2.removeObject).not.toHaveBeenCalled();
  });
});
