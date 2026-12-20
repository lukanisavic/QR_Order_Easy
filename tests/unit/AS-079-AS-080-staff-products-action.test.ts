import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  revalidate: vi.fn(),
  sentryMsg: vi.fn(),
  sentryExc: vi.fn(),
  access: { kind: "allowed", role: "staff", venueId: "v1" } as unknown,
  rows: [{ id: "x" }] as unknown[] | null,
  error: null as unknown,
  throwOnCreate: false,
  calls: [] as string[],
}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@sentry/nextjs", () => ({ captureMessage: m.sentryMsg, captureException: m.sentryExc }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    if (m.throwOnCreate) throw new Error("boom");
    const chain: Record<string, unknown> = {};
    chain.update = (v: Record<string, unknown>) => (m.calls.push(`update:${JSON.stringify(v)}`), chain);
    chain.eq = (c: string, v: string) => (m.calls.push(`eq:${c}=${v}`), chain);
    chain.select = () => Object.assign(chain, { then: (res: (v: unknown) => unknown) => res({ data: m.rows, error: m.error }) });
    return { from: (t: string) => (m.calls.push(`from:${t}`), chain) };
  },
}));

import { setProductUnavailableAction } from "@/app/osoblje/actions";

const ID = "11111111-1111-4111-8111-111111111111";
beforeEach(() => {
  vi.clearAllMocks();
  m.access = { kind: "allowed", role: "staff", venueId: "v1" };
  m.rows = [{ id: ID }];
  m.error = null;
  m.throwOnCreate = false;
  m.calls = [];
});

describe("AS-079 AS-080 AS-081 server akcija", () => {
  it("test_AS_079_action_updates_only_is_unavailable_in_own_venue_and_revalidates", async () => {
    expect(await setProductUnavailableAction(ID, true)).toEqual({ ok: true, unavailable: true });
    expect(m.calls).toEqual(["from:products", 'update:{"is_unavailable":true}', `eq:id=${ID}`, "eq:venue_id=v1"]);
    expect(m.revalidate).toHaveBeenCalledWith("/osoblje/proizvodi");
    expect(m.revalidate).toHaveBeenCalledWith("/m/[token]", "page");
  });
  it("test_AS_080_action_sends_false_explicitly", async () => {
    expect(await setProductUnavailableAction(ID, false)).toEqual({ ok: true, unavailable: false });
    expect(m.calls).toContain('update:{"is_unavailable":false}');
  });
  it("test_AS_081_action_is_forbidden_for_anonymous_and_for_other_roles", async () => {
    for (const a of [{ kind: "anonymous" }, { kind: "allowed", role: "superadmin", venueId: "v1" }]) {
      m.access = a;
      expect(await setProductUnavailableAction(ID, true)).toEqual({ ok: false, error: "forbidden" });
    }
    expect(m.calls).toEqual([]);
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_079_action_zero_rows_is_not_success_and_does_not_revalidate", async () => {
    m.rows = [];
    expect(await setProductUnavailableAction(ID, true)).toEqual({ ok: false, error: "not_found" });
    m.rows = null;
    expect(await setProductUnavailableAction(ID, true)).toEqual({ ok: false, error: "not_found" });
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_079_action_database_error_is_generic_and_reported", async () => {
    m.error = new Error("db");
    expect(await setProductUnavailableAction(ID, true)).toEqual({ ok: false, error: "generic" });
    expect(m.sentryMsg).toHaveBeenCalled();
  });
  it("test_AS_079_action_unexpected_throw_is_generic_and_reported", async () => {
    m.throwOnCreate = true;
    expect(await setProductUnavailableAction(ID, true)).toEqual({ ok: false, error: "generic" });
    expect(m.sentryExc).toHaveBeenCalled();
  });
  it("test_AS_081_action_rejects_malformed_input_without_database_call", async () => {
    expect(await setProductUnavailableAction("nije-uuid", true)).toEqual({ ok: false, error: "invalid_input" });
    expect(m.calls).toEqual([]);
  });
});
