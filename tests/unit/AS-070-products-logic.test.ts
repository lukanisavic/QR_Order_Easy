import { describe, expect, it, vi } from "vitest";
import { createProduct, deleteProduct, fieldErrors, updateProduct, type ProductDeps } from "@/lib/menu/products";

const CAT = "11111111-1111-4111-8111-111111111111";
const ID = "22222222-2222-4222-8222-222222222222";
const deps = (over: Partial<ProductDeps> = {}): ProductDeps => ({
  actor: async () => ({ venueId: "v1" }),
  categoryExists: vi.fn(async () => true),
  nextPosition: vi.fn(async () => 3),
  insert: vi.fn(async () => ({ error: null })),
  update: vi.fn(async () => ({ data: [{ id: ID }], error: null })),
  remove: vi.fn(async () => ({ data: [{ id: ID }], error: null })),
  ...over,
});

describe("createProduct", () => {
  it("test_AS_070_creates_with_name_optional_description_price_category_in_own_venue", async () => {
    const d = deps();
    expect(await createProduct(d, { name: " Espreso ", description: "", price: "1,80", categoryId: CAT })).toEqual({ ok: true });
    expect(d.insert).toHaveBeenCalledWith({ venue_id: "v1", category_id: CAT, name: "Espreso", description: null, price: 1.8, position: 3 });
    const d2 = deps();
    await createProduct(d2, { name: "Pivo", description: "Točeno 0,5l", price: 2.5, categoryId: CAT });
    expect(d2.insert).toHaveBeenCalledWith(expect.objectContaining({ description: "Točeno 0,5l", price: 2.5 }));
  });
  it("test_AS_071_failure_invalid_price_is_rejected_and_nothing_written", async () => {
    for (const price of ["0", "-3", "3,999", "abc", "", undefined]) {
      const d = deps();
      expect(await createProduct(d, { name: "X", price, categoryId: CAT })).toEqual({ ok: false, error: "priceInvalid" });
      expect(d.insert).not.toHaveBeenCalled();
    }
  });
  it("test_AS_070_failure_name_description_category_validation", async () => {
    const base = { name: "A", description: "", price: "1", categoryId: CAT };
    expect(await createProduct(deps(), { ...base, name: "  " })).toEqual({ ok: false, error: "nameRequired" });
    expect(await createProduct(deps(), { ...base, name: "a".repeat(121) })).toEqual({ ok: false, error: "nameTooLong" });
    expect(await createProduct(deps(), { ...base, description: "a".repeat(1001) })).toEqual({ ok: false, error: "descriptionTooLong" });
    expect(await createProduct(deps(), { ...base, categoryId: "" })).toEqual({ ok: false, error: "categoryRequired" });
    expect(await createProduct(deps(), { ...base, categoryId: "nije-uuid" })).toEqual({ ok: false, error: "invalidInput" });
  });
  it("test_AS_070_failure_forbidden_foreign_category_and_db_error", async () => {
    const f = deps({ actor: async () => null });
    expect(await createProduct(f, { name: "A", price: "1", categoryId: CAT })).toEqual({ ok: false, error: "forbidden" });
    expect(f.insert).not.toHaveBeenCalled();
    const c = deps({ categoryExists: async () => false });
    expect(await createProduct(c, { name: "A", price: "1", categoryId: CAT })).toEqual({ ok: false, error: "notFound" });
    expect(c.insert).not.toHaveBeenCalled();
    expect(await createProduct(deps({ insert: async () => ({ error: new Error("x") }) }), { name: "A", price: "1", categoryId: CAT })).toEqual({ ok: false, error: "generic" });
  });
});

describe("updateProduct", () => {
  it("test_AS_070_updates_scoped_to_own_venue_and_rejects_bad_price", async () => {
    const d = deps();
    expect(await updateProduct(d, { id: ID, name: "N", description: "d", price: "4,2", categoryId: CAT })).toEqual({ ok: true });
    expect(d.update).toHaveBeenCalledWith("v1", ID, { category_id: CAT, name: "N", description: "d", price: 4.2 });
    expect(await updateProduct(deps(), { id: ID, name: "N", price: "1,234", categoryId: CAT })).toEqual({ ok: false, error: "priceInvalid" });
    expect(await updateProduct(deps({ update: async () => ({ data: [], error: null }) }), { id: ID, name: "N", price: "1", categoryId: CAT })).toEqual({ ok: false, error: "notFound" });
  });
});

describe("deleteProduct", () => {
  it("test_AS_073_deletes_by_id_in_own_venue", async () => {
    const d = deps();
    expect(await deleteProduct(d, { id: ID })).toEqual({ ok: true });
    expect(d.remove).toHaveBeenCalledWith("v1", ID);
  });
  it("test_AS_073_failure_forbidden_invalid_notfound_generic", async () => {
    const f = deps({ actor: async () => null });
    expect(await deleteProduct(f, { id: ID })).toEqual({ ok: false, error: "forbidden" });
    expect(f.remove).not.toHaveBeenCalled();
    expect(await deleteProduct(deps(), { id: "x" })).toEqual({ ok: false, error: "invalidInput" });
    expect(await deleteProduct(deps({ remove: async () => ({ data: [], error: null }) }), { id: ID })).toEqual({ ok: false, error: "notFound" });
    expect(await deleteProduct(deps({ remove: async () => ({ data: null, error: new Error("x") }) }), { id: ID })).toEqual({ ok: false, error: "generic" });
  });
});

describe("fieldErrors", () => {
  it("test_AS_071_maps_each_invalid_field", () => {
    expect(fieldErrors({ name: "", description: "", price: "0", categoryId: "" })).toEqual({ name: "nameRequired", price: "priceInvalid", categoryId: "categoryRequired" });
    expect(fieldErrors({ name: "A", description: "", price: "1", categoryId: CAT })).toEqual({});
  });
});
