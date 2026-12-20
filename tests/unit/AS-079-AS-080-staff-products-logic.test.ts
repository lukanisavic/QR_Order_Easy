import { describe, expect, it, vi } from "vitest";
import { applyAvailability, groupProducts, setAvailability, type StaffCategory, type StaffProduct } from "@/lib/staff/products";
import { fetchStaffMenu } from "@/lib/staff/products-query";

const ID = "11111111-1111-4111-8111-111111111111";
const cat = (id: string, name: string, position: number, created_at = "2026-12-01T10:00:00Z"): StaffCategory => ({ id, name, position, created_at });
const prod = (id: string, category_id: string, name: string, position = 0, is_unavailable = false): StaffProduct => ({ id, category_id, name, position, is_unavailable });

describe("AS-079 grupisanje i pretraga", () => {
  const cats = [cat("c2", "Hrana", 2), cat("c1", "Pića", 1), cat("c3", "Prazno", 3)];
  const prods = [prod("p3", "c1", "Čaj", 2), prod("p1", "c1", "Sok", 1), prod("p2", "c2", "Ćevapi", 1), prod("p4", "c1", "Žuja", 2)];
  it("test_AS_079_groups_follow_menu_order_and_skip_empty_categories", () => {
    const g = groupProducts(cats, prods);
    expect(g.map((x) => x.category.name)).toEqual(["Pića", "Hrana"]);
    expect(g[0]!.products.map((p) => p.name)).toEqual(["Sok", "Čaj", "Žuja"]);
  });
  it("test_AS_079_categories_with_same_position_tiebreak_by_created_at_then_id", () => {
    const g = groupProducts([cat("b", "B", 1, "2026-12-02T00:00:00Z"), cat("a", "A", 1, "2026-12-03T00:00:00Z"), cat("c", "C", 1, "2026-12-02T00:00:00Z")], [prod("1", "a", "x"), prod("2", "b", "x"), prod("3", "c", "x")]);
    expect(g.map((x) => x.category.name)).toEqual(["B", "C", "A"]);
  });
  it("test_AS_079_search_ignores_case_and_diacritics", () => {
    expect(groupProducts(cats, prods, "CEVAPI")[0]!.products[0]!.name).toBe("Ćevapi");
    expect(groupProducts(cats, prods, "caj")[0]!.products[0]!.name).toBe("Čaj");
    expect(groupProducts(cats, prods, "zuja")[0]!.products[0]!.name).toBe("Žuja");
    expect(groupProducts(cats, prods, "xyz")).toEqual([]);
  });
  it("test_AS_079_apply_availability_changes_only_the_given_product", () => {
    const r = applyAvailability(prods, "p1", true);
    expect(r.find((p) => p.id === "p1")!.is_unavailable).toBe(true);
    expect(r.filter((p) => p.is_unavailable)).toHaveLength(1);
    expect(applyAvailability(prods, "nepoznat", true)).toEqual(prods);
  });
});

describe("AS-079 AS-080 pravila akcije", () => {
  const deps = (over: Partial<Parameters<typeof setAvailability>[0]> = {}) => ({
    actor: async () => ({ venueId: "v1" }),
    update: vi.fn(async () => ({ count: 1, error: null })),
    ...over,
  });
  it("test_AS_079_sends_explicit_true_value_for_own_venue", async () => {
    const d = deps();
    expect(await setAvailability(d, { productId: ID, unavailable: true })).toEqual({ ok: true, unavailable: true });
    expect(d.update).toHaveBeenCalledWith("v1", ID, true);
  });
  it("test_AS_080_sends_explicit_false_value", async () => {
    const d = deps();
    expect(await setAvailability(d, { productId: ID, unavailable: false })).toEqual({ ok: true, unavailable: false });
    expect(d.update).toHaveBeenCalledWith("v1", ID, false);
  });
  it("test_AS_079_rejects_invalid_input_without_database_call", async () => {
    const d = deps();
    for (const raw of [{ productId: "x", unavailable: true }, { productId: ID }, { productId: ID, unavailable: "da" }, null]) {
      expect(await setAvailability(d, raw)).toEqual({ ok: false, error: "invalid_input" });
    }
    expect(d.update).not.toHaveBeenCalled();
  });
  it("test_AS_079_forbidden_without_actor", async () => {
    const d = deps({ actor: async () => null });
    expect(await setAvailability(d, { productId: ID, unavailable: true })).toEqual({ ok: false, error: "forbidden" });
    expect(d.update).not.toHaveBeenCalled();
  });
  it("test_AS_079_zero_changed_rows_is_not_success", async () => {
    const d = deps({ update: vi.fn(async () => ({ count: 0, error: null })) });
    expect(await setAvailability(d, { productId: ID, unavailable: true })).toEqual({ ok: false, error: "not_found" });
  });
  it("test_AS_079_database_error_is_generic", async () => {
    const d = deps({ update: vi.fn(async () => ({ count: 0, error: new Error("x") })) });
    expect(await setAvailability(d, { productId: ID, unavailable: true })).toEqual({ ok: false, error: "generic" });
  });
});

describe("AS-079 čitanje menija", () => {
  const client = (c: unknown, p: unknown, ce: unknown = null, pe: unknown = null) => {
    const calls: string[] = [];
    const chain = (data: unknown, error: unknown, table: string) => {
      const o: Record<string, unknown> = {};
      o.select = () => o;
      o.eq = (col: string, v: unknown) => (calls.push(`${table}.${col}=${v}`), o);
      o.then = (res: (v: unknown) => unknown) => res({ data, error });
      return o;
    };
    return { calls, from: (t: string) => (t === "categories" ? chain(c, ce, t) : chain(p, pe, t)) } as never;
  };
  it("test_AS_079_reads_only_own_venue_and_visible_products", async () => {
    const cl = client([{ id: "c" }], [{ id: "p" }]);
    const m = await fetchStaffMenu(cl, "v1");
    expect(m).toEqual({ categories: [{ id: "c" }], products: [{ id: "p" }] });
    expect((cl as unknown as { calls: string[] }).calls).toEqual(["categories.venue_id=v1", "products.venue_id=v1", "products.is_hidden=false"]);
  });
  it("test_AS_079_null_data_is_empty_and_errors_throw", async () => {
    expect(await fetchStaffMenu(client(null, null), "v1")).toEqual({ categories: [], products: [] });
    await expect(fetchStaffMenu(client(null, null, { message: "c" }), "v1")).rejects.toThrow("c");
    await expect(fetchStaffMenu(client(null, null, null, { message: "p" }), "v1")).rejects.toThrow("p");
  });
});
