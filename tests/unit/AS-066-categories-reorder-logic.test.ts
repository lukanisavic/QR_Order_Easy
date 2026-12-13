import { describe, expect, it, vi } from "vitest";
import { moveId, reorderCategories, type ReorderDeps } from "@/lib/menu/categories";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const C = "33333333-3333-4333-8333-333333333333";

describe("moveId", () => {
  it("test_AS_066_move_down_and_up_swap_neighbours", () => {
    expect(moveId([A, B, C], A, "down")).toEqual([B, A, C]);
    expect(moveId([A, B, C], C, "up")).toEqual([A, C, B]);
  });
  it("test_AS_066_failure_out_of_bounds_or_unknown_is_noop", () => {
    const l = [A, B, C];
    expect(moveId(l, A, "up")).toBe(l);
    expect(moveId(l, C, "down")).toBe(l);
    expect(moveId(l, "x", "up")).toBe(l);
  });
});

const mk = (over: Partial<ReorderDeps> = {}): ReorderDeps => ({
  actor: async () => ({ venueId: "v1" }),
  listIds: async () => [A, B, C],
  setPosition: vi.fn(async () => ({ error: null })),
  ...over,
});

describe("reorderCategories", () => {
  it("test_AS_066_persists_positions_1_based_in_given_order_for_own_venue", async () => {
    const d = mk();
    expect(await reorderCategories(d, { ids: [C, A, B] })).toEqual({ ok: true });
    expect(d.setPosition).toHaveBeenNthCalledWith(1, "v1", C, 1);
    expect(d.setPosition).toHaveBeenNthCalledWith(2, "v1", A, 2);
    expect(d.setPosition).toHaveBeenNthCalledWith(3, "v1", B, 3);
  });
  it("test_AS_066_failure_non_owner_forbidden_nothing_written", async () => {
    const d = mk({ actor: async () => null });
    expect(await reorderCategories(d, { ids: [A, B, C] })).toEqual({ ok: false, error: "forbidden" });
    expect(d.setPosition).not.toHaveBeenCalled();
  });
  it("test_AS_066_failure_invalid_input_duplicates_foreign_or_missing_ids", async () => {
    const d = mk();
    expect(await reorderCategories(d, { ids: ["nope"] })).toEqual({ ok: false, error: "invalidInput" });
    expect(await reorderCategories(d, { ids: [A, A, B] })).toEqual({ ok: false, error: "invalidInput" });
    expect(await reorderCategories(d, "x")).toEqual({ ok: false, error: "invalidInput" });
    expect(await reorderCategories(d, { ids: [A, B] })).toEqual({ ok: false, error: "notFound" });
    expect(await reorderCategories(d, { ids: [A, B, "44444444-4444-4444-8444-444444444444"] })).toEqual({ ok: false, error: "notFound" });
    expect(d.setPosition).not.toHaveBeenCalled();
  });
  it("test_AS_066_failure_db_errors_are_generic", async () => {
    expect(await reorderCategories(mk({ listIds: async () => null }), { ids: [A, B, C] })).toEqual({ ok: false, error: "generic" });
    expect(await reorderCategories(mk({ setPosition: async () => ({ error: new Error("x") }) }), { ids: [A, B, C] })).toEqual({ ok: false, error: "generic" });
  });
});
