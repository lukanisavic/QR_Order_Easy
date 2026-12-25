// F214: server logika za grupu, sliku iz galerije pri kreiranju, prvu grupu i oporavak poslije izgubljenog odgovora.
import { describe, expect, it, vi } from "vitest";
import { createCategory, renameCategory, type CategoryDeps } from "@/lib/menu/categories";
import { uploadCategoryImageDirect, type DirectUploadDeps } from "@/lib/menu/category-image-client";
import { updateVenueSettings } from "@/lib/venue/settings";

const ID = "11111111-1111-4111-8111-111111111111";
const mk = () => ({
  actor: vi.fn(async () => ({ venueId: "v1" })),
  nextPosition: vi.fn(async () => 2),
  insert: vi.fn(async () => ({ error: null })),
  update: vi.fn(async () => ({ data: [{ id: ID }], error: null })),
  remove: vi.fn(async () => ({ data: [{ id: ID }], error: null })),
}) satisfies CategoryDeps;

describe("F214 kategorije", () => {
  it("test_AS_063_AS_198_create_writes_group_and_gallery_path", async () => {
    const d = mk();
    expect(await createCategory(d, { name: "Pizze", menuGroup: "hrana", galleryKey: "pice" })).toEqual({ ok: true });
    expect(d.insert).toHaveBeenCalledWith({ venue_id: "v1", name: "Pizze", position: 2, menu_group: "hrana", image_url: "/galerija/pice.webp" });
  });
  it("test_AS_063_AS_198_unknown_group_or_image_is_refused_without_write", async () => {
    const d = mk();
    expect(await createCategory(d, { name: "A", menuGroup: "ostalo" })).toEqual({ ok: false, error: "invalidInput" });
    expect(await createCategory(d, { name: "A", galleryKey: "https://zlo.example/x.webp" })).toEqual({ ok: false, error: "invalidInput" });
    expect(d.insert).not.toHaveBeenCalled();
  });
  it("test_AS_198_edit_writes_new_group", async () => {
    const d = mk();
    expect(await renameCategory(d, { id: ID, name: "A", menuGroup: "hrana" })).toEqual({ ok: true });
    expect(d.update).toHaveBeenCalledWith("v1", ID, "A", "hrana");
  });
  it("test_AS_200_first_group_is_written_only_for_allowed_values", async () => {
    const update = vi.fn(async () => ({ data: [{ id: "v1" }], error: null }));
    const deps = { actor: async () => ({ venueId: "v1" }), update };
    expect(await updateVenueSettings(deps, { name: "A", brandColor: "", firstMenuGroup: "hrana" })).toEqual({ ok: true });
    expect(update).toHaveBeenCalledWith("v1", { name: "A", brand_color: null, first_menu_group: "hrana" });
    expect((await updateVenueSettings(deps, { name: "A", firstMenuGroup: "x" })).ok).toBe(false);
    expect(update).toHaveBeenCalledTimes(1);
  });
});

describe("F214 AS-067 izgubljen odgovor pri otpremanju slike kategorije", () => {
  const run = async (stored: (path: string) => Promise<string | null>) => {
    let uploaded = "";
    const storageRemove = vi.fn(async () => {});
    const deps: DirectUploadDeps = {
      compress: async () => ({ ok: true, blob: new Blob(["w"], { type: "image/webp" }) }),
      storageUpload: async (path) => {
        uploaded = path;
        return { error: null };
      },
      storageRemove,
      confirm: async () => {
        throw new Error("lost response");
      },
      newId: () => "22222222-2222-4222-8222-222222222222",
      readStoredImage: () => stored(uploaded),
    };
    const fd = new FormData();
    fd.set("categoryId", ID);
    fd.set("file", new Blob(["x"], { type: "image/png" }));
    const result = await uploadCategoryImageDirect(deps, "v1", fd);
    return { result, uploaded, storageRemove };
  };
  it("test_AS_067_lost_response_but_saved_in_database_is_success", async () => {
    const r = await run(async (p) => p);
    expect(r.result).toEqual({ ok: true, url: r.uploaded });
    expect(r.storageRemove).not.toHaveBeenCalled();
  });
  it("test_AS_067_lost_response_and_not_saved_or_unreadable_is_error_without_delete", async () => {
    for (const stored of [async () => null, async () => "v1/categories/staro.webp", async () => Promise.reject(new Error("net"))]) {
      const r = await run(stored);
      expect(r.result).toEqual({ ok: false, error: "generic" });
      expect(r.storageRemove).not.toHaveBeenCalled();
    }
  });
});
