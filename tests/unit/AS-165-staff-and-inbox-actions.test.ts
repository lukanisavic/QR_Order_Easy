import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  access: { kind: "allowed", role: "staff", venueId: "v1" } as unknown,
  rpc: vi.fn(),
  from: vi.fn(),
  revalidatePath: vi.fn(),
  captureMessage: vi.fn(),
  captureException: vi.fn(),
  createClientThrows: false,
}));

vi.mock("@sentry/nextjs", () => ({ captureMessage: h.captureMessage, captureException: h.captureException }));
vi.mock("next/cache", () => ({ revalidatePath: h.revalidatePath }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => h.access }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    if (h.createClientThrows) throw new Error("boom");
    return { rpc: h.rpc, from: h.from };
  },
}));
vi.mock("@/lib/staff/orders-query", () => ({ fetchOrderById: async () => null }));
vi.mock("@/lib/staff/requests-query", () => ({ fetchRequestById: async () => null }));

import {
  acceptOrderAction,
  advanceOrderAction,
  rejectOrderAction,
  resolveRequestAction,
  setProductUnavailableAction,
} from "@/app/osoblje/actions";
import { changeContactMessageAction } from "@/app/admin/poruke/actions";

const ID = "11111111-1111-4111-8111-111111111111";

/** Lanac .update/.delete().eq().eq().is().select() koji se razrješava u zadani rezultat. */
function chain(result: { data: unknown; error: unknown }) {
  const c: Record<string, unknown> = {};
  for (const m of ["update", "delete", "eq", "is"]) c[m] = vi.fn(() => c);
  c.select = vi.fn(async () => result);
  return c;
}

beforeEach(() => {
  vi.clearAllMocks();
  h.access = { kind: "allowed", role: "staff", venueId: "v1" };
  h.createClientThrows = false;
});

describe("AS-165 staff order actions (server wiring)", () => {
  it("AS-165 accept: revalidates staff and panel pages on success", async () => {
    h.rpc.mockResolvedValue({ data: { ok: true }, error: null });
    const r = await acceptOrderAction(ID);
    expect(r.ok).toBe(true);
    expect(h.rpc).toHaveBeenCalledWith("set_order_status", { p_order_id: ID, p_new_status: "accepted" });
    expect(h.revalidatePath).toHaveBeenCalledWith("/osoblje");
    expect(h.revalidatePath).toHaveBeenCalledWith("/panel/porudzbine");
  });

  it("AS-165 reject: passes the reason to the database", async () => {
    h.rpc.mockResolvedValue({ data: { ok: true }, error: null });
    await rejectOrderAction(ID, "nema sastojaka");
    expect(h.rpc).toHaveBeenCalledWith("set_order_status", { p_order_id: ID, p_new_status: "rejected", p_reason: "nema sastojaka" });
  });

  it("AS-165 advance: forbidden for a non-staff role, no database call", async () => {
    h.access = { kind: "allowed", role: "guest", venueId: "v1" };
    const r = await advanceOrderAction(ID, "preparing");
    expect(r).toEqual({ ok: false, error: "forbidden" });
    expect(h.rpc).not.toHaveBeenCalled();
    expect(h.revalidatePath).not.toHaveBeenCalled();
  });

  it("AS-165 accept: transport error reports generic and notifies Sentry without revalidating", async () => {
    h.rpc.mockResolvedValue({ data: null, error: { message: "net" } });
    const r = await acceptOrderAction(ID);
    expect(r).toEqual({ ok: false, error: "generic" });
    expect(h.captureMessage).toHaveBeenCalled();
    expect(h.revalidatePath).not.toHaveBeenCalled();
  });

  it("AS-165 accept: thrown failure is caught and returned as generic", async () => {
    h.createClientThrows = true;
    expect(await acceptOrderAction(ID)).toEqual({ ok: false, error: "generic" });
    expect(h.captureException).toHaveBeenCalled();
  });

  it("AS-165 accept: invalid id is rejected before reaching the database", async () => {
    const r = await acceptOrderAction("nije-uuid");
    expect(r).toEqual({ ok: false, error: "invalid_input" });
    expect(h.rpc).not.toHaveBeenCalled();
  });
});

describe("AS-165 service request and availability actions", () => {
  it("AS-165 resolve request: scopes the update to the actor's venue and unresolved rows", async () => {
    const c = chain({ data: [{ id: ID }], error: null });
    h.from.mockReturnValue(c);
    const r = await resolveRequestAction(ID);
    expect(r.ok).toBe(true);
    expect(h.from).toHaveBeenCalledWith("service_requests");
    expect(c.eq).toHaveBeenCalledWith("venue_id", "v1");
    expect(c.is).toHaveBeenCalledWith("resolved_at", null);
    expect(h.revalidatePath).toHaveBeenCalledWith("/osoblje");
  });

  it("AS-165 resolve request: database error becomes generic and is reported", async () => {
    h.from.mockReturnValue(chain({ data: null, error: { message: "x" } }));
    expect(await resolveRequestAction(ID)).toEqual({ ok: false, error: "generic" });
    expect(h.captureMessage).toHaveBeenCalled();
  });

  it("AS-165 resolve request: forbidden without staff role, nothing written", async () => {
    h.access = { kind: "none" };
    expect(await resolveRequestAction(ID)).toEqual({ ok: false, error: "forbidden" });
    expect(h.from).not.toHaveBeenCalled();
  });

  it("AS-165 resolve request: thrown failure is caught", async () => {
    h.createClientThrows = true;
    expect(await resolveRequestAction(ID)).toEqual({ ok: false, error: "generic" });
    expect(h.captureException).toHaveBeenCalled();
  });

  it("AS-165 availability: changes only is_unavailable in own venue and revalidates guest menu", async () => {
    const c = chain({ data: [{ id: ID }], error: null });
    h.from.mockReturnValue(c);
    const r = await setProductUnavailableAction(ID, true);
    expect(r.ok).toBe(true);
    expect(c.update).toHaveBeenCalledWith({ is_unavailable: true });
    expect(c.eq).toHaveBeenCalledWith("venue_id", "v1");
    expect(h.revalidatePath).toHaveBeenCalledWith("/m/[token]", "page");
  });

  it("AS-165 availability: database error is generic, reported, and revalidates nothing", async () => {
    h.from.mockReturnValue(chain({ data: null, error: { message: "x" } }));
    expect(await setProductUnavailableAction(ID, false)).toEqual({ ok: false, error: "generic" });
    expect(h.captureMessage).toHaveBeenCalled();
    expect(h.revalidatePath).not.toHaveBeenCalled();
  });

  it("AS-165 availability: forbidden for a non-staff role", async () => {
    h.access = { kind: "allowed", role: "guest", venueId: "v1" };
    expect(await setProductUnavailableAction(ID, true)).toEqual({ ok: false, error: "forbidden" });
    expect(h.from).not.toHaveBeenCalled();
  });

  it("AS-165 availability: thrown failure is caught", async () => {
    h.createClientThrows = true;
    expect(await setProductUnavailableAction(ID, true)).toEqual({ ok: false, error: "generic" });
    expect(h.captureException).toHaveBeenCalled();
  });
});

describe("AS-165 admin contact message action", () => {
  beforeEach(() => {
    h.access = { kind: "superadmin" };
  });

  it("AS-165 mark read: sets read_at and revalidates the inbox", async () => {
    const c = chain({ data: [{ id: ID }], error: null });
    h.from.mockReturnValue(c);
    const r = await changeContactMessageAction({ id: ID, action: "markRead" });
    expect(r).toEqual({ ok: true });
    const arg = (c.update as ReturnType<typeof vi.fn>).mock.calls[0][0] as { read_at: string };
    expect(Number.isNaN(Date.parse(arg.read_at))).toBe(false);
    expect(h.revalidatePath).toHaveBeenCalledWith("/admin/poruke");
  });

  it("AS-165 mark unread: clears read_at", async () => {
    const c = chain({ data: [{ id: ID }], error: null });
    h.from.mockReturnValue(c);
    await changeContactMessageAction({ id: ID, action: "markUnread" });
    expect(c.update).toHaveBeenCalledWith({ read_at: null });
  });

  it("AS-165 delete: removes only the targeted message", async () => {
    const c = chain({ data: [{ id: ID }], error: null });
    h.from.mockReturnValue(c);
    expect(await changeContactMessageAction({ id: ID, action: "delete" })).toEqual({ ok: true });
    expect(c.delete).toHaveBeenCalled();
    expect(c.eq).toHaveBeenCalledWith("id", ID);
  });

  it("AS-165 non-superadmin is forbidden and nothing is changed", async () => {
    h.access = { kind: "allowed", role: "owner", venueId: "v1" };
    expect(await changeContactMessageAction({ id: ID, action: "delete" })).toEqual({ ok: false, error: "forbidden" });
    expect(h.from).not.toHaveBeenCalled();
  });

  it("AS-165 database error is generic and reported", async () => {
    h.from.mockReturnValue(chain({ data: null, error: { message: "x" } }));
    expect(await changeContactMessageAction({ id: ID, action: "markRead" })).toEqual({ ok: false, error: "generic" });
    expect(h.captureMessage).toHaveBeenCalled();
  });

  it("AS-165 thrown failure is caught and reported", async () => {
    h.createClientThrows = true;
    expect(await changeContactMessageAction({ id: ID, action: "markRead" })).toEqual({ ok: false, error: "generic" });
    expect(h.captureException).toHaveBeenCalled();
  });
});
