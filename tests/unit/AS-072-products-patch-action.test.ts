import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  revalidate: vi.fn(),
  sentry: vi.fn(),
  calls: [] as { table: string; arg: unknown; eq: [string, unknown][] }[],
  err: null as unknown,
  throwOnCreate: false,
}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@sentry/nextjs", () => ({ captureMessage: m.sentry, captureException: m.sentry }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    if (m.throwOnCreate) throw new Error("net");
    return {
      from: (table: string) => ({
        update: (arg: unknown) => {
          const rec = { table, arg, eq: [] as [string, unknown][] };
          m.calls.push(rec);
          const q: Record<string, unknown> = {
            eq: (c: string, v: unknown) => {
              rec.eq.push([c, v]);
              return q;
            },
            select: async () => ({ data: m.err ? null : [{ id: "x" }], error: m.err }),
          };
          return q;
        },
      }),
    };
  },
}));

import { setProductHiddenAction, updateProductPriceAction } from "@/app/panel/proizvodi/actions";

const ID = "22222222-2222-4222-8222-222222222222";
beforeEach(() => {
  vi.clearAllMocks();
  m.calls = [];
  m.err = null;
  m.throwOnCreate = false;
  m.access = { kind: "allowed", role: "owner", venueId: "v1" };
});

describe("quick price + hide actions", () => {
  it("test_AS_072_price_update_scoped_by_id_and_venue_and_revalidates", async () => {
    expect(await updateProductPriceAction({ id: ID, price: "5" })).toEqual({ ok: true });
    expect(m.calls).toHaveLength(1);
    expect(m.calls[0]).toMatchObject({ table: "products", arg: { price: 5 }, eq: [["id", ID], ["venue_id", "v1"]] });
    expect(m.revalidate).toHaveBeenCalledWith("/panel/proizvodi");
  });
  it("test_AS_074_hide_and_AS_075_show_write_only_is_hidden", async () => {
    await setProductHiddenAction({ id: ID, hidden: true });
    await setProductHiddenAction({ id: ID, hidden: false });
    expect(m.calls.map((c) => c.arg)).toEqual([{ is_hidden: true }, { is_hidden: false }]);
    expect(m.calls.every((c) => c.table === "products")).toBe(true);
  });
  it("test_AS_074_failure_staff_and_anonymous_forbidden_no_write", async () => {
    for (const a of [{ kind: "allowed", role: "staff", venueId: "v1" }, { kind: "anonymous" }]) {
      m.access = a;
      expect(await setProductHiddenAction({ id: ID, hidden: true })).toEqual({ ok: false, error: "forbidden" });
      expect(await updateProductPriceAction({ id: ID, price: "5" })).toEqual({ ok: false, error: "forbidden" });
    }
    expect(m.calls).toEqual([]);
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_072_failure_db_error_and_network_go_to_sentry", async () => {
    m.err = new Error("db");
    expect(await updateProductPriceAction({ id: ID, price: "5" })).toEqual({ ok: false, error: "generic" });
    m.err = null;
    m.throwOnCreate = true;
    expect(await setProductHiddenAction({ id: ID, hidden: true })).toEqual({ ok: false, error: "generic" });
    expect(m.sentry).toHaveBeenCalledTimes(2);
  });
});
