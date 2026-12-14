import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  revalidate: vi.fn(),
  sentry: vi.fn(),
  calls: [] as { op: string; arg: unknown; eq: [string, unknown][] }[],
  err: null as unknown,
  throwOnCreate: false,
}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@sentry/nextjs", () => ({ captureMessage: m.sentry, captureException: m.sentry }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    if (m.throwOnCreate) throw new Error("net");
    const chain = (op: string, arg: unknown) => {
      const rec = { op, arg, eq: [] as [string, unknown][] };
      m.calls.push(rec);
      const q: Record<string, unknown> = {
        eq: (c: string, v: unknown) => {
          rec.eq.push([c, v]);
          return q;
        },
        select: async () => ({ data: [{ id: "x" }], error: m.err }),
        order: () => q,
        limit: async () => ({ data: [{ position: 4 }], error: null }),
        then: (res: (v: unknown) => void) => res({ data: [{ id: "11111111-1111-4111-8111-111111111111" }, { id: "22222222-2222-4222-8222-222222222222" }], error: m.err }),
      };
      return q;
    };
    return {
      rpc: async (fn: string, args: unknown) => {
        m.calls.push({ op: "rpc:" + fn, arg: args, eq: [] });
        return { data: m.err ? null : (args as { p_ids: string[] }).p_ids.length, error: m.err };
      },
      from: () => ({
        select: (a: unknown) => chain("select", a),
        insert: (a: unknown) => chain("insert", a),
        update: (a: unknown) => chain("update", a),
        delete: () => chain("delete", null),
      }),
    };
  },
}));

import { categoryProductCountAction, createCategoryAction, deleteCategoryAction, renameCategoryAction, reorderCategoriesAction } from "@/app/panel/kategorije/actions";

const ID = "11111111-1111-4111-8111-111111111111";
beforeEach(() => {
  vi.clearAllMocks();
  m.calls = [];
  m.err = null;
  m.throwOnCreate = false;
  m.access = { kind: "allowed", role: "owner", venueId: "v1" };
});

describe("categories server actions", () => {
  it("test_AS_063_create_inserts_into_own_venue_and_revalidates_only_categories", async () => {
    expect(await createCategoryAction({ name: "Pića" })).toEqual({ ok: true });
    const ins = m.calls.find((c) => c.op === "insert")!;
    expect(ins.arg).toEqual({ venue_id: "v1", name: "Pića", position: 5 });
    expect(m.revalidate).toHaveBeenCalledTimes(1);
    expect(m.revalidate).toHaveBeenCalledWith("/panel/kategorije");
  });
  it("test_AS_064_rename_filters_by_id_and_own_venue", async () => {
    expect(await renameCategoryAction({ id: ID, name: "Hrana" })).toEqual({ ok: true });
    const up = m.calls.find((c) => c.op === "update")!;
    expect(up.arg).toEqual({ name: "Hrana" });
    expect(up.eq).toEqual([["id", ID], ["venue_id", "v1"]]);
  });
  it("test_AS_065_delete_filters_by_id_and_own_venue", async () => {
    expect(await deleteCategoryAction({ id: ID })).toEqual({ ok: true });
    const del = m.calls.find((c) => c.op === "delete")!;
    expect(del.eq).toEqual([["id", ID], ["venue_id", "v1"]]);
  });
  it("test_AS_063_failure_staff_and_superadmin_forbidden_nothing_written", async () => {
    for (const access of [{ kind: "allowed", role: "staff", venueId: "v1" }, { kind: "superadmin" }, { kind: "anonymous" }, { kind: "pending", role: "owner", venueId: "v1" }]) {
      m.access = access;
      expect(await createCategoryAction({ name: "A" })).toEqual({ ok: false, error: "forbidden" });
      expect(await renameCategoryAction({ id: ID, name: "A" })).toEqual({ ok: false, error: "forbidden" });
      expect(await deleteCategoryAction({ id: ID })).toEqual({ ok: false, error: "forbidden" });
    }
    expect(m.calls.filter((c) => c.op !== "select")).toHaveLength(0);
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_063_failure_db_error_goes_to_sentry_and_network_failure_is_generic", async () => {
    m.err = new Error("db");
    expect(await deleteCategoryAction({ id: ID })).toEqual({ ok: false, error: "generic" });
    expect(m.sentry).toHaveBeenCalled();
    m.err = null;
    m.throwOnCreate = true;
    expect(await createCategoryAction({ name: "A" })).toEqual({ ok: false, error: "generic" });
    expect(m.revalidate).not.toHaveBeenCalled();
  });
});

describe("reorder server action", () => {
  const ID2 = "22222222-2222-4222-8222-222222222222";
  it("test_AS_066_staff_forbidden_and_no_revalidate", async () => {
    m.access = { kind: "allowed", role: "staff", venueId: "v1" };
    expect(await reorderCategoriesAction({ ids: [ID, ID2] })).toEqual({ ok: false, error: "forbidden" });
    expect(m.calls.filter((c) => c.op === "update")).toHaveLength(0);
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_066_owner_reorder_is_one_rpc_scoped_to_own_venue", async () => {
    expect(await reorderCategoriesAction({ ids: [ID, ID2] })).toEqual({ ok: true });
    const rpcs = m.calls.filter((c) => c.op.startsWith("rpc:"));
    expect(rpcs).toHaveLength(1);
    expect(rpcs[0]).toMatchObject({ op: "rpc:reorder_categories", arg: { p_venue_id: "v1", p_ids: [ID, ID2] } });
    expect(m.calls.filter((c) => c.op === "update")).toHaveLength(0);
  });
  it("test_AS_066_invalid_input_rejected_before_db", async () => {
    expect(await reorderCategoriesAction({ ids: ["bad"] })).toEqual({ ok: false, error: "invalidInput" });
    expect(m.calls).toHaveLength(0);
  });
  it("test_AS_066_network_failure_is_generic", async () => {
    m.throwOnCreate = true;
    expect(await reorderCategoriesAction({ ids: [ID] })).toEqual({ ok: false, error: "generic" });
    expect(m.sentry).toHaveBeenCalled();
  });
});

describe("fresh product count action", () => {
  it("test_AS_181_count_action_rejects_non_owner_and_bad_id", async () => {
    m.access = { kind: "allowed", role: "staff", venueId: "v1" };
    expect(await categoryProductCountAction(ID)).toBeNull();
    m.access = { kind: "allowed", role: "owner", venueId: "v1" };
    expect(await categoryProductCountAction("bad")).toBeNull();
  });
});
