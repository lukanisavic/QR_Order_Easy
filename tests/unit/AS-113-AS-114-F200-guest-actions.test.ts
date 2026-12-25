// F200: actions.ts gostove rute ulazi u prag pokrivenosti; greške liste porudžbina i poziva osoblja ne smiju proći tiho.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn(), capture: vi.fn() }));
vi.mock("@sentry/nextjs", () => ({ captureException: m.capture }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: m.rpc }) }));
vi.mock("@/lib/supabase/env", () => ({ getPublicSupabaseEnv: () => ({ url: "http://x", publishableKey: "k" }) }));
import { createServiceRequestAction } from "@/app/m/[token]/actions";
import { GET } from "@/app/m/[token]/orders/route";

const input = { token: "t".repeat(22), deviceToken: "device-12345678" };
beforeEach(() => vi.resetAllMocks());

const getDeviceOrders = async ({ token, deviceToken }: { token: string; deviceToken?: string }) => {
  const res = await GET(new Request(`http://x/m/${token}/orders`, { headers: deviceToken ? { "x-device-token": deviceToken } : {} }), {
    params: Promise.resolve({ token }),
  });
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toContain("no-store");
  return res.json();
};

describe("F200 akcije gosta i ruta statusa", () => {
  it("test_AS_113_device_orders_are_asked_for_this_table_and_device_only", async () => {
    m.rpc.mockResolvedValue({ data: [], error: null });
    expect(await getDeviceOrders(input)).toEqual({ ok: true, orders: [] });
    expect(m.rpc).toHaveBeenCalledWith("get_device_orders", { p_table_token: input.token, p_device_token: input.deviceToken });
    m.rpc.mockClear();
    expect(await getDeviceOrders({ token: "kratko", deviceToken: input.deviceToken })).toEqual({ ok: true, orders: [] });
    expect(await getDeviceOrders({ token: input.token })).toEqual({ ok: true, orders: [] });
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it("test_AS_111_status_read_failures_are_errors_not_an_empty_list", async () => {
    m.rpc.mockResolvedValueOnce({ data: null, error: new Error("db") }).mockRejectedValueOnce(new Error("net"));
    expect(await getDeviceOrders(input)).toEqual({ ok: false, error: "unknown" });
    expect(await getDeviceOrders(input)).toEqual({ ok: false, error: "network" });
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
