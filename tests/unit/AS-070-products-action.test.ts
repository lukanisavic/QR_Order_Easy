import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  revalidate: vi.fn(),
  sentry: vi.fn(),
  calls: [] as { table: string; op: string; arg: unknown; eq: [string, unknown][] }[],
  err: null as unknown,
  catExists: true,
  nullData: false,
  throwOnCreate: false,
}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@sentry/nextjs", () => ({ captureMessage: m.sentry, captureException: m.sentry }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    if (m.throwOnCreate) throw new Error("net");
    const chain = (table: string, op: string, arg: unknown) => {
      const rec = { table, op, arg, eq: [] as [string, unknown][] };
      m.calls.push(rec);
      const rows = () => (m.nullData ? null : table === "categories" ? (m.catExists ? [{ id: "c" }] : []) : [{ id: "x" }]);
      const q: Record<string, unknown> = {
        eq: (c: string, v: unknown) => {
          rec.eq.push([c, v]);
          return q;
        },
        select: () => (op === "select" ? q : Promise.resolve({ data: rows(), error: m.err })),
        order: () => q,
        limit: async () => ({ data: m.nullData ? null : [{ position: 4 }], error: null }),
        then: (res: (v: unknown) => void) => res({ data: op === "select" ? rows() : null, error: table === "categories" ? null : m.err }),
      };
      return q;
    };
    return {
      from: (table: string) => ({
        select: (a: unknown) => chain(table, "select", a),
        insert: (a: unknown) => chain(table, "insert", a),
        update: (a: unknown) => chain(table, "update", a),
        delete: () => chain(table, "delete", null),
      }),
    };
  },
}));

import { createProductAction, deleteProductAction, updateProductAction } from "@/app/panel/proizvodi/actions";

const CAT = "11111111-1111-4111-8111-111111111111";
const ID = "22222222-2222-4222-8222-222222222222";
const valid = { name: "Espreso", description: "", price: "1,80", categoryId: CAT };
beforeEach(() => {
  vi.clearAllMocks();
  m.calls = [];
  m.err = null;
  m.catExists = true;
  m.nullData = false;
  m.throwOnCreate = false;
  m.access = { kind: "allowed", role: "owner", venueId: "v1" };
});
const writes = () => m.calls.filter((c) => c.op !== "select");

describe("products server actions", () => {
  it("test_AS_070_create_inserts_into_own_venue_and_revalidates_only_products", async () => {
    expect(await createProductAction(valid)).toEqual({ ok: true });
    const ins = m.calls.find((c) => c.op === "insert")!;
    expect(ins.table).toBe("products");
    expect(ins.arg).toEqual({ venue_id: "v1", category_id: CAT, name: "Espreso", description: null, price: 1.8, position: 5 });
    expect(m.revalidate).toHaveBeenCalledTimes(1);
    expect(m.revalidate).toHaveBeenCalledWith("/panel/proizvodi");
    expect(writes()).toHaveLength(1);
  });
  it("test_AS_070_update_filters_by_id_and_own_venue", async () => {
    expect(await updateProductAction({ ...valid, id: ID })).toEqual({ ok: true });
    const up = m.calls.find((c) => c.op === "update")!;
    expect(up.eq).toEqual([["id", ID], ["venue_id", "v1"]]);
  });
  it("test_AS_073_delete_filters_by_id_and_own_venue_in_products_only", async () => {
    expect(await deleteProductAction({ id: ID })).toEqual({ ok: true });
    const del = m.calls.find((c) => c.op === "delete")!;
    expect(del.table).toBe("products");
    expect(del.eq).toEqual([["id", ID], ["venue_id", "v1"]]);
    expect(writes()).toHaveLength(1);
  });
  it("test_AS_071_failure_invalid_price_writes_nothing", async () => {
    expect(await createProductAction({ ...valid, price: "3,555" })).toEqual({ ok: false, error: "priceInvalid" });
    expect(await createProductAction({ ...valid, price: "-1" })).toEqual({ ok: false, error: "priceInvalid" });
    expect(writes()).toHaveLength(0);
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_070_failure_staff_superadmin_anonymous_forbidden_nothing_written", async () => {
    for (const access of [{ kind: "allowed", role: "staff", venueId: "v1" }, { kind: "superadmin" }, { kind: "anonymous" }, { kind: "pending", role: "owner", venueId: "v1" }]) {
      m.access = access;
      expect(await createProductAction(valid)).toEqual({ ok: false, error: "forbidden" });
      expect(await updateProductAction({ ...valid, id: ID })).toEqual({ ok: false, error: "forbidden" });
      expect(await deleteProductAction({ id: ID })).toEqual({ ok: false, error: "forbidden" });
    }
    expect(writes()).toHaveLength(0);
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_070_failure_category_of_another_venue_is_not_found", async () => {
    m.catExists = false;
    expect(await createProductAction(valid)).toEqual({ ok: false, error: "notFound" });
    expect(writes()).toHaveLength(0);
  });
  it("test_AS_070_failure_db_error_and_network_reported_to_sentry", async () => {
    m.err = { message: "boom" };
    expect(await createProductAction(valid)).toEqual({ ok: false, error: "generic" });
    expect(await deleteProductAction({ id: ID })).toEqual({ ok: false, error: "generic" });
    expect(m.sentry).toHaveBeenCalled();
    m.err = null;
    m.throwOnCreate = true;
    expect(await createProductAction(valid)).toEqual({ ok: false, error: "generic" });
  });
  it("test_AS_070_empty_category_starts_at_position_one_and_null_data_is_not_found", async () => {
    m.nullData = true;
    expect(await createProductAction(valid)).toEqual({ ok: false, error: "notFound" });
    expect(await updateProductAction({ ...valid, id: ID })).toEqual({ ok: false, error: "notFound" });
    expect(await deleteProductAction({ id: ID })).toEqual({ ok: false, error: "notFound" });
    expect(writes().map((w) => w.op)).toEqual(["delete"]);
  });
});
