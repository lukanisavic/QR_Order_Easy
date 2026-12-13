import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: { kind: "superadmin" } as Record<string, unknown>,
  revalidate: vi.fn(),
  sentry: vi.fn(),
  calls: [] as { table: string; op: string; arg: unknown; eq: [string, unknown][] }[],
  err: null as unknown,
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
      const q: Record<string, unknown> = {
        eq: (c: string, v: unknown) => {
          rec.eq.push([c, v]);
          return q;
        },
        select: async () => ({ data: [{ id: "x" }], error: m.err }),
        order: () => q,
        limit: async () => ({ data: [{ position: 4 }], error: null }),
        then: (res: (v: unknown) => void) => res({ data: [{ id: "c1" }], error: m.err }),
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

import {
  adminCreateCategoryAction,
  adminCreateProductAction,
  adminDeleteCategoryAction,
  adminDeleteProductAction,
  adminRenameCategoryAction,
  adminUpdateProductAction,
} from "@/app/admin/lokali/[id]/meni/actions";

const V = "22222222-2222-4222-8222-222222222222";
const ID = "11111111-1111-4111-8111-111111111111";
const writes = () => m.calls.filter((c) => c.op !== "select");
beforeEach(() => {
  vi.clearAllMocks();
  m.calls = [];
  m.err = null;
  m.throwOnCreate = false;
  m.access = { kind: "superadmin" };
});

describe("AS-054 admin menu server actions", () => {
  it("test_AS_054_superadmin_creates_category_in_chosen_venue_and_revalidates_only_that_menu", async () => {
    expect(await adminCreateCategoryAction(V, { name: "Pića" })).toEqual({ ok: true });
    expect(m.calls.find((c) => c.op === "insert")!.arg).toEqual({ venue_id: V, name: "Pića", position: 5 });
    expect(m.revalidate).toHaveBeenCalledTimes(1);
    expect(m.revalidate).toHaveBeenCalledWith(`/admin/lokali/${V}/meni`);
  });
  it("test_AS_054_superadmin_renames_and_deletes_category_scoped_to_chosen_venue", async () => {
    expect(await adminRenameCategoryAction(V, { id: ID, name: "Hrana" })).toEqual({ ok: true });
    expect(await adminDeleteCategoryAction(V, { id: ID })).toEqual({ ok: true });
    for (const w of writes()) expect(w.eq).toContainEqual(["venue_id", V]);
    expect(writes().map((w) => w.op)).toEqual(["update", "delete"]);
  });
  it("test_AS_054_superadmin_creates_updates_deletes_product_in_chosen_venue", async () => {
    const f = { name: "Espreso", description: "", price: "3,5", categoryId: ID };
    expect(await adminCreateProductAction(V, f)).toEqual({ ok: true });
    expect(m.calls.find((c) => c.table === "products" && c.op === "insert")!.arg).toMatchObject({ venue_id: V, category_id: ID, name: "Espreso", price: 3.5 });
    expect(await adminUpdateProductAction(V, { id: ID, ...f, price: "4" })).toEqual({ ok: true });
    expect(await adminDeleteProductAction(V, { id: ID })).toEqual({ ok: true });
    for (const w of writes().filter((x) => x.op !== "insert")) expect(w.eq).toContainEqual(["venue_id", V]);
    expect(m.revalidate).toHaveBeenCalledTimes(3);
  });
  it("test_AS_054_owner_cannot_use_admin_menu_actions_and_nothing_is_written", async () => {
    for (const access of [{ kind: "allowed", role: "owner", venueId: V }, { kind: "anonymous" }, { kind: "allowed", role: "staff", venueId: V }]) {
      m.access = access;
      expect(await adminCreateCategoryAction(V, { name: "X" })).toEqual({ ok: false, error: "forbidden" });
      expect(await adminDeleteProductAction(V, { id: ID })).toEqual({ ok: false, error: "forbidden" });
    }
    expect(writes()).toHaveLength(0);
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_054_invalid_venue_id_is_forbidden_and_invalid_input_is_rejected_without_writes", async () => {
    expect(await adminCreateCategoryAction("not-a-uuid", { name: "X" })).toEqual({ ok: false, error: "forbidden" });
    expect(await adminCreateCategoryAction(V, { name: "   " })).toEqual({ ok: false, error: "nameRequired" });
    expect(await adminCreateProductAction(V, { name: "A", description: "", price: "abc", categoryId: ID })).toMatchObject({ ok: false });
    expect(writes()).toHaveLength(0);
  });
  it("test_AS_054_database_error_returns_generic_and_reports_to_sentry", async () => {
    m.err = { message: "db" };
    expect(await adminCreateCategoryAction(V, { name: "X" })).toEqual({ ok: false, error: "generic" });
    expect(m.sentry).toHaveBeenCalled();
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_054_network_exception_returns_generic_and_reports_to_sentry", async () => {
    m.throwOnCreate = true;
    expect(await adminDeleteCategoryAction(V, { id: ID })).toEqual({ ok: false, error: "generic" });
    expect(m.sentry).toHaveBeenCalled();
  });
});
