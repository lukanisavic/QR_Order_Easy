import { describe, expect, it, vi } from "vitest";
import { createCategory, deleteCategory, renameCategory, type CategoryDeps } from "@/lib/menu/categories";

const ID = "11111111-1111-4111-8111-111111111111";
const mk = (actor: { venueId: string } | null = { venueId: "v1" }) => {
  const d = {
    actor: vi.fn(async () => actor),
    nextPosition: vi.fn(async () => 3),
    insert: vi.fn(async () => ({ error: null as unknown })),
    update: vi.fn(async () => ({ data: [{ id: ID }] as { id: string }[] | null, error: null as unknown })),
    remove: vi.fn(async () => ({ data: [{ id: ID }] as { id: string }[] | null, error: null as unknown })),
  };
  return d satisfies CategoryDeps;
};

describe("categories logic", () => {
  it("test_AS_063_owner_creates_category_with_trimmed_name_in_own_venue", async () => {
    const d = mk();
    expect(await createCategory(d, { name: "  Pića " })).toEqual({ ok: true });
    expect(d.insert).toHaveBeenCalledWith({ venue_id: "v1", name: "Pića", position: 3 });
  });
  it("test_AS_063_failure_empty_and_too_long_names_rejected", async () => {
    const d = mk();
    expect(await createCategory(d, { name: "   " })).toEqual({ ok: false, error: "nameRequired" });
    expect(await createCategory(d, { name: "x".repeat(61) })).toEqual({ ok: false, error: "nameTooLong" });
    expect(await createCategory(d, {})).toEqual({ ok: false, error: "invalidInput" });
    expect(d.insert).not.toHaveBeenCalled();
  });
  it("test_AS_063_failure_non_owner_forbidden_and_db_error_generic", async () => {
    const d = mk(null);
    expect(await createCategory(d, { name: "A" })).toEqual({ ok: false, error: "forbidden" });
    expect(d.insert).not.toHaveBeenCalled();
    const e = mk();
    e.insert.mockResolvedValueOnce({ error: new Error("x") });
    expect(await createCategory(e, { name: "A" })).toEqual({ ok: false, error: "generic" });
  });
  it("test_AS_064_owner_renames_scoped_to_own_venue", async () => {
    const d = mk();
    expect(await renameCategory(d, { id: ID, name: " Hrana " })).toEqual({ ok: true });
    expect(d.update).toHaveBeenCalledWith("v1", ID, "Hrana");
  });
  it("test_AS_064_failure_invalid_id_forbidden_notfound_generic", async () => {
    expect(await renameCategory(mk(), { id: "nope", name: "A" })).toEqual({ ok: false, error: "invalidInput" });
    const f = mk(null);
    expect(await renameCategory(f, { id: ID, name: "A" })).toEqual({ ok: false, error: "forbidden" });
    expect(f.update).not.toHaveBeenCalled();
    const n = mk();
    n.update.mockResolvedValueOnce({ data: [], error: null });
    expect(await renameCategory(n, { id: ID, name: "A" })).toEqual({ ok: false, error: "notFound" });
    const g = mk();
    g.update.mockResolvedValueOnce({ data: null, error: new Error("x") });
    expect(await renameCategory(g, { id: ID, name: "A" })).toEqual({ ok: false, error: "generic" });
  });
  it("test_AS_065_owner_deletes_scoped_to_own_venue", async () => {
    const d = mk();
    expect(await deleteCategory(d, { id: ID })).toEqual({ ok: true });
    expect(d.remove).toHaveBeenCalledWith("v1", ID);
  });
  it("test_AS_065_failure_branches", async () => {
    expect(await deleteCategory(mk(), { id: "x" })).toEqual({ ok: false, error: "invalidInput" });
    expect(await deleteCategory(mk(null), { id: ID })).toEqual({ ok: false, error: "forbidden" });
    const n = mk();
    n.remove.mockResolvedValueOnce({ data: [], error: null });
    expect(await deleteCategory(n, { id: ID })).toEqual({ ok: false, error: "notFound" });
    const g = mk();
    g.remove.mockResolvedValueOnce({ data: null, error: new Error("x") });
    expect(await deleteCategory(g, { id: ID })).toEqual({ ok: false, error: "generic" });
  });
});

describe("category delete orphan image (AS-065)", () => {
  const withImg = (url: string | null) => {
    const d = mk();
    return Object.assign(d, {
      currentImageUrl: vi.fn(async () => url),
      pathFromUrl: (u: string) => (u.includes("/venue-images/") ? u.split("/venue-images/")[1] : null),
      removeObject: vi.fn(async () => {}),
    });
  };
  it("test_AS_065_image_cleanup_delete_removes_own_bucket_image_file", async () => {
    const d = withImg("http://x/storage/v1/object/public/venue-images/v1/categories/a.png");
    expect(await deleteCategory(d, { id: ID })).toEqual({ ok: true });
    expect(d.removeObject).toHaveBeenCalledWith("v1/categories/a.png");
  });
  it("test_AS_065_image_cleanup_delete_keeps_builtin_gallery_image", async () => {
    const d = withImg("/gallery/pizza.jpg");
    expect(await deleteCategory(d, { id: ID })).toEqual({ ok: true });
    expect(d.removeObject).not.toHaveBeenCalled();
  });
  it("test_AS_065_image_cleanup_failure_foreign_venue_path_not_removed", async () => {
    const d = withImg("http://x/venue-images/v2/categories/a.png");
    expect(await deleteCategory(d, { id: ID })).toEqual({ ok: true });
    expect(d.removeObject).not.toHaveBeenCalled();
  });
  it("test_AS_065_image_cleanup_storage_remove_error_is_reported_not_swallowed", async () => {
    const d = withImg("http://x/venue-images/v1/categories/a.png");
    const boom = new Error("storage");
    d.removeObject.mockRejectedValueOnce(boom);
    const reportError = vi.fn();
    expect(await deleteCategory({ ...d, reportError }, { id: ID })).toEqual({ ok: true });
    expect(reportError).toHaveBeenCalledWith(boom);
  });
  it("test_AS_065_image_cleanup_read_error_is_reported_and_delete_still_succeeds", async () => {
    const d = withImg(null);
    const boom = new Error("read");
    d.currentImageUrl.mockRejectedValueOnce(boom);
    const reportError = vi.fn();
    expect(await deleteCategory({ ...d, reportError }, { id: ID })).toEqual({ ok: true });
    expect(reportError).toHaveBeenCalledWith(boom);
  });
  it("test_AS_065_image_cleanup_failure_db_error_does_not_remove_file", async () => {
    const d = withImg("http://x/venue-images/v1/categories/a.png");
    d.remove.mockResolvedValueOnce({ data: null, error: new Error("x") });
    expect(await deleteCategory(d, { id: ID })).toEqual({ ok: false, error: "generic" });
    expect(d.removeObject).not.toHaveBeenCalled();
  });
  it("test_AS_065_image_cleanup_storage_error_does_not_fail_delete", async () => {
    const d = withImg("http://x/venue-images/v1/categories/a.png");
    d.removeObject.mockRejectedValueOnce(new Error("s"));
    expect(await deleteCategory(d, { id: ID })).toEqual({ ok: true });
  });
});
