// F200: actions.ts gostove rute ulazi u prag pokrivenosti; greške liste porudžbina i poziva osoblja ne smiju proći tiho.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn(), capture: vi.fn() }));
vi.mock("@sentry/nextjs", () => ({ captureException: m.capture }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: m.rpc }) }));
vi.mock("@/lib/supabase/env", () => ({ getPublicSupabaseEnv: () => ({ url: "http://x", publishableKey: "k" }) }));
import { createServiceRequestAction, getDeviceOrdersAction } from "@/app/m/[token]/actions";

const input = { token: "t".repeat(22), deviceToken: "device-12345678" };
beforeEach(() => vi.resetAllMocks());

describe("F200 akcije gosta", () => {
  it("test_AS_113_device_orders_are_asked_for_this_table_and_device_only", async () => {
    m.rpc.mockResolvedValue({ data: [], error: null });
    expect(await getDeviceOrdersAction(input)).toEqual({ ok: true, orders: [] });
    expect(m.rpc).toHaveBeenCalledWith("get_device_orders", { p_table_token: input.token, p_device_token: input.deviceToken });
    m.rpc.mockClear();
    expect(await getDeviceOrdersAction({ token: "kratko" })).toEqual({ ok: true, orders: [] });
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it("test_AS_111_status_read_failures_are_errors_not_an_empty_list", async () => {
    m.rpc.mockResolvedValueOnce({ data: null, error: new Error("db") }).mockRejectedValueOnce(new Error("net"));
    expect(await getDeviceOrdersAction(input)).toEqual({ ok: false, error: "unknown" });
    expect(await getDeviceOrdersAction(input)).toEqual({ ok: false, error: "network" });
    expect(m.capture).toHaveBeenCalledTimes(2);
  });
  it("test_AS_114_service_request_rejects_bad_input_and_reports_failures", async () => {
    expect(await createServiceRequestAction({})).toEqual({ ok: false, error: "invalid_input" });
    expect(m.rpc).not.toHaveBeenCalled();
    m.rpc.mockResolvedValueOnce({ data: null, error: new Error("db") }).mockRejectedValueOnce(new Error("net")).mockResolvedValue({ data: { ok: true }, error: null });
    expect(await createServiceRequestAction({ ...input, kind: "waiter" })).toEqual({ ok: false, error: "unknown" });
    expect(await createServiceRequestAction({ ...input, kind: "waiter" })).toEqual({ ok: false, error: "network" });
    expect((await createServiceRequestAction({ ...input, kind: "waiter" })).ok).toBe(true);
    expect(m.capture).toHaveBeenCalledTimes(2);
  });
});
