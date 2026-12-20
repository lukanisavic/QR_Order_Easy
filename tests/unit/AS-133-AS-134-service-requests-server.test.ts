import { beforeEach, describe, expect, it, vi } from "vitest";
import { toStaffRequest } from "@/lib/staff/requests";

const m = vi.hoisted(() => ({
  revalidate: vi.fn(),
  sentryMsg: vi.fn(),
  sentryExc: vi.fn(),
  access: { kind: "allowed", role: "staff", venueId: "v1" } as unknown,
  updateRows: [{ id: "x" }] as unknown[] | null,
  updateError: null as unknown,
  selectRow: null as unknown,
  throwOnCreate: false,
  calls: [] as string[],
}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@sentry/nextjs", () => ({ captureMessage: m.sentryMsg, captureException: m.sentryExc }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    if (m.throwOnCreate) throw new Error("boom");
    const chain = {
      update: (v: Record<string, unknown>) => {
        m.calls.push(`update:${Object.keys(v).join(",")}`);
        return chain;
      },
      eq: (c: string, v: string) => {
        m.calls.push(`eq:${c}=${v}`);
        return chain;
      },
      is: (c: string, v: unknown) => {
        m.calls.push(`is:${c}=${v}`);
        return chain;
      },
      select: () => {
        m.calls.push("select");
        return Object.assign(chain, {
          maybeSingle: async () => ({ data: m.selectRow, error: null }),
          then: (res: (v: unknown) => unknown) => res({ data: m.updateRows, error: m.updateError }),
        });
      },
    };
    return { from: () => chain };
  },
}));

import { resolveRequestAction } from "@/app/osoblje/actions";
import { fetchOpenRequests, fetchRequestById } from "@/lib/staff/requests-query";
import { subscribeToVenueOrders } from "@/lib/realtime/orders-channel";

const ID = "11111111-1111-4111-8111-111111111111";
const row = { id: ID, venue_id: "v1", kind: "waiter", created_at: "2026-12-20T10:00:00Z", resolved_at: "2026-12-20T10:01:00Z", tables: { name: "Sto 4", number: 4 } };

beforeEach(() => {
  vi.clearAllMocks();
  m.access = { kind: "allowed", role: "staff", venueId: "v1" };
  m.updateRows = [{ id: ID }];
  m.updateError = null;
  m.selectRow = null;
  m.throwOnCreate = false;
  m.calls = [];
});

describe("AS-134 server akcija Riješeno", () => {
  it("test_AS_134_action_resolves_only_open_request_of_own_venue_and_revalidates", async () => {
    m.selectRow = row;
    const r = await resolveRequestAction(ID);
    expect(r).toEqual({ ok: true, request: expect.objectContaining({ id: ID, table_name: "Sto 4" }) });
    expect(m.calls).toContain("update:resolved_at");
    expect(m.calls).toContain(`eq:id=${ID}`);
    expect(m.calls).toContain("eq:venue_id=v1");
    expect(m.calls).toContain("is:resolved_at=null");
    expect(m.revalidate).toHaveBeenCalledWith("/osoblje");
  });
  it("test_AS_134_action_is_forbidden_for_anonymous_and_does_not_touch_database", async () => {
    m.access = { kind: "anonymous" };
    expect(await resolveRequestAction(ID)).toEqual({ ok: false, error: "forbidden" });
    expect(m.calls).toEqual([]);
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_134_action_reports_already_resolved_without_error_report_when_zero_rows", async () => {
    m.updateRows = [];
    m.selectRow = row;
    expect(await resolveRequestAction(ID)).toEqual({ ok: false, error: "already_resolved" });
    expect(m.sentryMsg).not.toHaveBeenCalled();
  });
  it("test_AS_134_action_database_error_is_generic_and_reported", async () => {
    m.updateRows = null;
    m.updateError = new Error("db");
    expect(await resolveRequestAction(ID)).toEqual({ ok: false, error: "generic" });
    expect(m.sentryMsg).toHaveBeenCalled();
  });
  it("test_AS_134_action_unexpected_throw_is_generic_and_reported", async () => {
    m.throwOnCreate = true;
    expect(await resolveRequestAction(ID)).toEqual({ ok: false, error: "generic" });
    expect(m.sentryExc).toHaveBeenCalled();
  });
  it("test_AS_134_action_rejects_malformed_id", async () => {
    expect(await resolveRequestAction("nije-uuid")).toEqual({ ok: false, error: "invalid_input" });
    expect(m.calls).toEqual([]);
  });
});

describe("AS-133 čitanje i oblik podataka", () => {
  it("test_AS_133_table_name_falls_back_to_number_then_null_and_handles_array_embed", () => {
    expect(toStaffRequest({ ...row, tables: { name: "  ", number: 4 } } as never).table_name).toBe("4");
    expect(toStaffRequest({ ...row, tables: { name: null, number: null } } as never).table_name).toBeNull();
    expect(toStaffRequest({ ...row, tables: [{ name: "Terasa" }] } as never).table_name).toBe("Terasa");
    expect(toStaffRequest({ ...row, tables: null } as never).table_name).toBeNull();
    expect(toStaffRequest({ ...row, tables: undefined } as never).table_name).toBeNull();
  });
  it("test_AS_133_queries_map_rows_and_throw_on_error", async () => {
    const mk = (data: unknown, error: unknown) => {
      const chain: Record<string, unknown> = {};
      for (const k of ["select", "eq", "is", "order"]) chain[k] = () => chain;
      chain.maybeSingle = async () => ({ data, error });
      chain.then = (res: (v: unknown) => unknown) => res({ data, error });
      return { from: () => chain } as never;
    };
    expect(await fetchOpenRequests(mk([{ ...row, resolved_at: null }], null), "v1")).toHaveLength(1);
    expect(await fetchOpenRequests(mk(null, null), "v1")).toEqual([]);
    await expect(fetchOpenRequests(mk(null, { message: "x" }), "v1")).rejects.toThrow("x");
    expect((await fetchRequestById(mk(row, null), "v1", ID))?.id).toBe(ID);
    expect(await fetchRequestById(mk(null, null), "v1", ID)).toBeNull();
    await expect(fetchRequestById(mk(null, { message: "y" }), "v1", ID)).rejects.toThrow("y");
  });
});

describe("AS-133 Realtime kanal za zahtjeve", () => {
  it("test_AS_133_channel_routes_service_request_events_with_venue_filter", () => {
    let cbs: ((p: unknown) => void)[] = [];
    const cfg: unknown[] = [];
    const channel = {
      on: (_t: string, c: unknown, cb: (p: unknown) => void) => {
        cfg.push(c);
        cbs.push(cb);
        return channel;
      },
      subscribe: () => channel,
    };
    const client = { channel: () => channel, removeChannel: vi.fn() };
    const h = { onChange: vi.fn(), onDelete: vi.fn(), onConnected: vi.fn(), onState: vi.fn(), requests: { onChange: vi.fn(), onDelete: vi.fn() } };
    subscribeToVenueOrders(client as never, "v1", h);
    expect(cfg[0]).toMatchObject({ table: "service_requests", filter: "venue_id=eq.v1" });
    const reqCb = cbs[0];
    reqCb({ eventType: "INSERT", new: { id: "r1" } });
    reqCb({ eventType: "UPDATE", new: { id: "r2" } });
    reqCb({ eventType: "DELETE", old: { id: "r3" } });
    reqCb({ eventType: "DELETE", old: {} });
    reqCb({ eventType: "INSERT", new: {} });
    expect(h.requests.onChange.mock.calls).toEqual([["r1"], ["r2"]]);
    expect(h.requests.onDelete.mock.calls).toEqual([["r3"]]);
    expect(h.onChange).not.toHaveBeenCalled();
    cbs = [];
  });
});
