import { describe, expect, it, vi } from "vitest";
import { setProductHidden, updateProductPrice, type ProductPatchDeps } from "@/lib/menu/products";

const ID = "22222222-2222-4222-8222-222222222222";
const mk = (over: Partial<ProductPatchDeps> = {}): ProductPatchDeps & { patch: ReturnType<typeof vi.fn> } => ({
  actor: async () => ({ venueId: "v1" }),
  patch: vi.fn().mockResolvedValue({ data: [{ id: ID }], error: null }),
  ...over,
}) as never;

describe("quick price + hide logic", () => {
  it("test_AS_072_price_change_patches_only_price_for_own_venue", async () => {
    const d = mk();
    expect(await updateProductPrice(d, { id: ID, price: "4,2" })).toEqual({ ok: true });
    expect(d.patch).toHaveBeenCalledWith("v1", ID, { price: 4.2 });
  });
  it("test_AS_072_failure_invalid_prices_rejected_without_write", async () => {
    const d = mk();
    for (const bad of ["0", "-1", "3,456", "abc", ""]) expect(await updateProductPrice(d, { id: ID, price: bad })).toEqual({ ok: false, error: "priceInvalid" });
    expect(await updateProductPrice(d, { id: "x", price: "1" })).toEqual({ ok: false, error: "invalidInput" });
    expect(d.patch).not.toHaveBeenCalled();
  });
  it("test_AS_074_hide_sets_is_hidden_true", async () => {
    const d = mk();
    expect(await setProductHidden(d, { id: ID, hidden: true })).toEqual({ ok: true });
    expect(d.patch).toHaveBeenCalledWith("v1", ID, { is_hidden: true });
  });
  it("test_AS_075_show_sets_is_hidden_false", async () => {
    const d = mk();
    expect(await setProductHidden(d, { id: ID, hidden: false })).toEqual({ ok: true });
    expect(d.patch).toHaveBeenCalledWith("v1", ID, { is_hidden: false });
  });
  it("test_AS_074_failure_forbidden_notfound_generic_invalid", async () => {
    expect(await setProductHidden(mk({ actor: async () => null }), { id: ID, hidden: true })).toEqual({ ok: false, error: "forbidden" });
    expect(await setProductHidden(mk({ patch: vi.fn().mockResolvedValue({ data: [], error: null }) }), { id: ID, hidden: true })).toEqual({ ok: false, error: "notFound" });
    expect(await setProductHidden(mk({ patch: vi.fn().mockResolvedValue({ data: null, error: null }) }), { id: ID, hidden: true })).toEqual({ ok: false, error: "notFound" });
    expect(await setProductHidden(mk({ patch: vi.fn().mockResolvedValue({ data: null, error: new Error("x") }) }), { id: ID, hidden: true })).toEqual({ ok: false, error: "generic" });
    expect(await setProductHidden(mk(), { id: ID, hidden: "yes" })).toEqual({ ok: false, error: "invalidInput" });
  });
});
