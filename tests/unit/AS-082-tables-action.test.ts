import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  revalidate: vi.fn(),
  sentry: vi.fn(),
  calls: [] as { op: string; table: string; arg?: unknown; eq: [string, unknown][] }[],
  existing: [{ number: 1 }, { number: 2 }] as { number: number }[] | null,
  err: null as unknown,
  throwOnCreate: false,
  active: 0,
}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@sentry/nextjs", () => ({ captureMessage: m.sentry, captureException: m.sentry }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    if (m.throwOnCreate) throw new Error("net");
    const chain = (rec: { eq: [string, unknown][] }, final: () => unknown) => {
      const q: Record<string, unknown> = {
        eq: (c: string, v: unknown) => {
          rec.eq.push([c, v]);
          return q;
        },
        select: async () => final(),
        not: (c: string, op: string, v: unknown) => {
          rec.eq.push([`not ${c} ${op}`, v]);
          return q;
        },
        then: (res: (v: unknown) => unknown) => res(final()),
      };
      return q;
    };
    return {
      from: (table: string) => ({
        select: (_cols?: string, opts?: { head?: boolean }) => {
          const rec = { op: "select", table, eq: [] as [string, unknown][] };
          m.calls.push(rec);
          if (opts?.head) return chain(rec, () => ({ data: null, count: m.active, error: m.err }));
          return chain(rec, () => ({ data: m.err ? null : m.existing, error: m.err }));
        },
        insert: async (arg: unknown) => {
          m.calls.push({ op: "insert", table, arg, eq: [] });
          return { error: m.err };
        },
        update: (arg: unknown) => {
          const rec = { op: "update", table, arg, eq: [] as [string, unknown][] };
          m.calls.push(rec);
          return chain(rec, () => ({ data: m.err ? null : [{ id: "x" }], error: m.err }));
        },
        delete: () => {
          const rec = { op: "delete", table, eq: [] as [string, unknown][] };
          m.calls.push(rec);
          return chain(rec, () => ({ data: m.err ? null : [{ id: "x" }], error: m.err }));
        },
      }),
    };
  },
}));

import { addTablesAction, deleteTableAction, renameTableAction } from "@/app/panel/stolovi/actions";

const ID = "22222222-2222-4222-8222-222222222222";
beforeEach(() => {
  vi.clearAllMocks();
  m.calls = [];
  m.err = null;
  m.existing = [{ number: 1 }, { number: 2 }];
  m.throwOnCreate = false;
  m.active = 0;
  m.access = { kind: "allowed", role: "owner", venueId: "v1" };
});

describe("tables actions", () => {
  it("test_AS_082_add_inserts_next_number_for_own_venue_and_revalidates", async () => {
    expect(await addTablesAction({ count: 1 })).toEqual({ ok: true });
    expect(m.calls[0]).toMatchObject({ op: "select", table: "tables", eq: [["venue_id", "v1"]] });
    expect(m.calls[1]).toMatchObject({ op: "insert", table: "tables", arg: [{ venue_id: "v1", number: 3, name: "Sto 3" }] });
    expect(m.revalidate).toHaveBeenCalledWith("/panel/stolovi");
  });
  it("test_AS_083_add_many", async () => {
    await addTablesAction({ count: 3 });
    expect((m.calls[1].arg as unknown[]).length).toBe(3);
  });
  it("test_AS_084_rename_scoped_by_id_and_venue", async () => {
    expect(await renameTableAction({ id: ID, name: "Bašta" })).toEqual({ ok: true });
    expect(m.calls[0]).toMatchObject({ op: "update", arg: { name: "Bašta" }, eq: [["id", ID], ["venue_id", "v1"]] });
  });
  it("test_AS_095_delete_scoped_by_id_and_venue", async () => {
    expect(await deleteTableAction({ id: ID })).toEqual({ ok: true });
    expect(m.calls[0]).toMatchObject({ op: "select", table: "orders", eq: [["venue_id", "v1"], ["table_id", ID], ["not status in", "(served,rejected)"]] });
    expect(m.calls[1]).toMatchObject({ op: "delete", table: "tables", eq: [["id", ID], ["venue_id", "v1"]] });
    expect(m.revalidate).toHaveBeenCalledTimes(1);
  });
  it("test_AS_182_failure_table_with_active_order_not_deleted_and_not_revalidated", async () => {
    m.active = 1;
    expect(await deleteTableAction({ id: ID })).toEqual({ ok: false, error: "hasActiveOrders" });
    expect(m.calls.filter((c) => c.op === "delete")).toEqual([]);
    expect(m.revalidate).not.toHaveBeenCalled();
    expect(m.sentry).not.toHaveBeenCalled();
  });
  it("test_AS_095_failure_staff_anonymous_forbidden_no_write", async () => {
    for (const a of [{ kind: "allowed", role: "staff", venueId: "v1" }, { kind: "anonymous" }]) {
      m.access = a;
      expect(await deleteTableAction({ id: ID })).toEqual({ ok: false, error: "forbidden" });
      expect(await renameTableAction({ id: ID, name: "A" })).toEqual({ ok: false, error: "forbidden" });
      expect(await addTablesAction({ count: 1 })).toEqual({ ok: false, error: "forbidden" });
    }
    expect(m.calls.filter((c) => c.op !== "select")).toEqual([]);
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_095_failure_db_error_and_network_go_to_sentry", async () => {
    m.err = new Error("db");
    expect(await deleteTableAction({ id: ID })).toEqual({ ok: false, error: "generic" });
    expect(await addTablesAction({ count: 1 })).toEqual({ ok: false, error: "generic" });
    m.err = null;
    m.throwOnCreate = true;
    expect(await renameTableAction({ id: ID, name: "A" })).toEqual({ ok: false, error: "generic" });
    expect(m.sentry).toHaveBeenCalledTimes(3);
  });
  it("test_AS_083_null_existing_numbers_data_is_treated_as_empty_and_starts_at_sto_1", async () => {
    m.existing = null;
    m.err = null;
    expect(await addTablesAction({ count: 1 })).toEqual({ ok: true }); // null data -> [] -> Sto 1
    expect(m.calls[1].arg).toEqual([{ venue_id: "v1", number: 1, name: "Sto 1", token: expect.stringMatching(/^[0-9A-Za-z]{22}$/) }]);
  });
});
