import { describe, expect, it, vi } from "vitest";
import { addTables, deleteTable, nextFreeNumbers, renameTable, type TableDeps } from "@/lib/tables/tables";

const ID = "22222222-2222-4222-8222-222222222222";
const deps = (over: Partial<TableDeps> = {}): TableDeps => ({
  actor: async () => ({ venueId: "v1" }),
  existingNumbers: async () => [1, 2, 4],
  insert: vi.fn().mockResolvedValue({ error: null }),
  rename: vi.fn().mockResolvedValue({ data: [{ id: ID }], error: null }),
  activeOrderCount: async () => 0,
  remove: vi.fn().mockResolvedValue({ data: [{ id: ID }], error: null }),
  setActive: vi.fn().mockResolvedValue({ data: [{ id: ID }], error: null }),
  ...over,
});

describe("tables logic", () => {
  it("test_AS_082_next_free_numbers_fill_first_gap", () => {
    expect(nextFreeNumbers([], 1)).toEqual([1]);
    expect(nextFreeNumbers([1, 2, 4], 1)).toEqual([3]);
    expect(nextFreeNumbers([1, 2, 4], 3)).toEqual([3, 5, 6]);
  });
  it("test_AS_082_add_one_gets_default_name_with_next_free_number", async () => {
    const d = deps();
    expect(await addTables(d, { count: 1 })).toEqual({ ok: true });
    expect(d.insert).toHaveBeenCalledWith([{ venue_id: "v1", number: 3, name: "Sto 3", token: expect.stringMatching(/^[0-9A-Za-z]{22}$/) }]);
  });
  it("test_AS_083_add_many_inserts_count_rows_with_consecutive_free_numbers", async () => {
    const d = deps({ existingNumbers: async () => [] });
    expect(await addTables(d, { count: "5" })).toEqual({ ok: true });
    const rows = (d.insert as ReturnType<typeof vi.fn>).mock.calls[0][0] as { name: string; venue_id: string }[];
    expect(rows.map((r) => r.name)).toEqual(["Sto 1", "Sto 2", "Sto 3", "Sto 4", "Sto 5"]);
    expect(rows.every((r) => r.venue_id === "v1")).toBe(true);
  });
  it("test_AS_083_failure_invalid_counts_rejected_without_write", async () => {
    for (const [c, e] of [[0, "countInvalid"], ["abc", "countInvalid"], [1.5, "countInvalid"], [-2, "countInvalid"], [51, "countTooMany"], [undefined, "countInvalid"]] as const) {
      const d = deps();
      expect(await addTables(d, { count: c })).toEqual({ ok: false, error: e });
      expect(d.insert).not.toHaveBeenCalled();
    }
    expect(await addTables(deps(), null)).toEqual({ ok: false, error: "invalidInput" });
  });
  it("test_AS_083_failure_forbidden_and_db_errors", async () => {
    const d = deps({ actor: async () => null });
    expect(await addTables(d, { count: 1 })).toEqual({ ok: false, error: "forbidden" });
    expect(d.insert).not.toHaveBeenCalled();
    expect(await addTables(deps({ existingNumbers: async () => null }), { count: 1 })).toEqual({ ok: false, error: "generic" });
    expect(await addTables(deps({ insert: async () => ({ error: new Error("x") }) }), { count: 1 })).toEqual({ ok: false, error: "generic" });
  });
  it("test_AS_084_rename_trims_and_scopes_to_venue", async () => {
    const d = deps();
    expect(await renameTable(d, { id: ID, name: "  Terasa 1 " })).toEqual({ ok: true });
    expect(d.rename).toHaveBeenCalledWith("v1", ID, "Terasa 1");
  });
  it("test_AS_084_failure_rename_validation_forbidden_notfound_error", async () => {
    expect(await renameTable(deps(), { id: ID, name: "   " })).toEqual({ ok: false, error: "nameRequired" });
    expect(await renameTable(deps(), { id: ID, name: "x".repeat(81) })).toEqual({ ok: false, error: "nameTooLong" });
    expect(await renameTable(deps(), { id: "nope", name: "A" })).toEqual({ ok: false, error: "invalidInput" });
    expect(await renameTable(deps({ actor: async () => null }), { id: ID, name: "A" })).toEqual({ ok: false, error: "forbidden" });
    expect(await renameTable(deps({ rename: async () => ({ data: [], error: null }) }), { id: ID, name: "A" })).toEqual({ ok: false, error: "notFound" });
    expect(await renameTable(deps({ rename: async () => ({ data: null, error: null }) }), { id: ID, name: "A" })).toEqual({ ok: false, error: "notFound" });
    expect(await renameTable(deps({ rename: async () => ({ data: null, error: new Error("x") }) }), { id: ID, name: "A" })).toEqual({ ok: false, error: "generic" });
  });
  it("test_AS_182_delete_refused_with_message_key_when_active_orders_and_no_write", async () => {
    const d = deps({ activeOrderCount: async () => 2 });
    expect(await deleteTable(d, { id: ID })).toEqual({ ok: false, error: "hasActiveOrders" });
    expect(d.remove).not.toHaveBeenCalled();
    expect(await deleteTable(deps({ activeOrderCount: async () => null }), { id: ID })).toEqual({ ok: false, error: "generic" });
    expect(await deleteTable(deps({ activeOrderCount: async () => 0 }), { id: ID })).toEqual({ ok: true });
  });
  it("test_AS_182_race_trigger_error_P0001_maps_to_hasActiveOrders_not_generic", async () => {
    const d = deps({ remove: vi.fn().mockResolvedValue({ data: null, error: { code: "P0001", message: "Sto ima aktivne porudžbine" } }) });
    expect(await deleteTable(d, { id: ID })).toEqual({ ok: false, error: "hasActiveOrders" });
    const other = deps({ remove: vi.fn().mockResolvedValue({ data: null, error: { code: "42501", message: "x" } }) });
    expect(await deleteTable(other, { id: ID })).toEqual({ ok: false, error: "generic" });
    const net = deps({ remove: vi.fn().mockResolvedValue({ data: null, error: new Error("net") }) });
    expect(await deleteTable(net, { id: ID })).toEqual({ ok: false, error: "generic" });
  });
  it("test_AS_095_delete_scoped_and_failures", async () => {
    const d = deps();
    expect(await deleteTable(d, { id: ID })).toEqual({ ok: true });
    expect(d.remove).toHaveBeenCalledWith("v1", ID);
    expect(await deleteTable(deps(), { id: "x" })).toEqual({ ok: false, error: "invalidInput" });
    expect(await deleteTable(deps({ actor: async () => null }), { id: ID })).toEqual({ ok: false, error: "forbidden" });
    expect(await deleteTable(deps({ remove: async () => ({ data: [], error: null }) }), { id: ID })).toEqual({ ok: false, error: "notFound" });
    expect(await deleteTable(deps({ remove: async () => ({ data: null, error: null }) }), { id: ID })).toEqual({ ok: false, error: "notFound" });
    expect(await deleteTable(deps({ remove: async () => ({ data: null, error: new Error("x") }) }), { id: ID })).toEqual({ ok: false, error: "generic" });
  });
});
