// F200 (M9 scrutiny FU-7): pretplata panela osoblja preživi grešku pri pripremi, ugašena pretplata više ne mijenja stanje,
// a zvuk zahtjeva prati najnoviji zahtjev.
import { act, cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import type { StaffOrder } from "@/lib/staff/orders";
import type { StaffRequest } from "@/lib/staff/requests";

type Handlers = {
  onDelete: (id: string) => void;
  onConnected: () => void;
  onState: (s: "connected" | "disconnected") => void;
  requests?: { onDelete: (id: string) => void };
};
const h = vi.hoisted(() => ({
  getSession: vi.fn(),
  setAuth: vi.fn(),
  subscribe: vi.fn(),
  fetchAll: vi.fn(),
  fetchReqs: vi.fn(),
  capture: vi.fn(),
  plays: [] as (string | undefined)[],
  handlers: [] as unknown[],
}));
vi.mock("@sentry/nextjs", () => ({ captureException: h.capture, captureMessage: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: { getSession: h.getSession, onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
    realtime: { setAuth: h.setAuth },
  }),
}));
vi.mock("@/lib/realtime/orders-channel", async (orig) => ({
  ...(await orig<typeof import("@/lib/realtime/orders-channel")>()),
  subscribeToVenueOrders: h.subscribe,
}));
vi.mock("@/lib/staff/orders-query", () => ({ fetchActiveOrders: h.fetchAll, fetchOrderById: vi.fn() }));
vi.mock("@/lib/staff/requests-query", () => ({ fetchOpenRequests: h.fetchReqs, fetchRequestById: vi.fn() }));
vi.mock("@/lib/sound/engine", async (orig) => ({
  ...(await orig<typeof import("@/lib/sound/engine")>()),
  createBrowserSoundEngine: () => ({
    isActive: () => true,
    activate: async () => true,
    play: (kind?: string) => (h.plays.push(kind), true),
    subscribe: () => () => {},
    setVolume: () => {},
    setMuted: () => {},
    preview: () => true,
    hasServiceSound: () => true,
    dispose: () => {},
  }),
}));

import {
  RealtimeMarker,
  StaffOrdersProvider,
  SUBSCRIBE_RETRY_BASE_MS,
  SUBSCRIBE_RETRY_MAX_MS,
  useStaffOrders,
} from "@/components/staff/staff-orders-provider";

const order: StaffOrder = { id: "o1", venue_id: "v1", table_id: null, table_name: "Sto 3", daily_number: 1, status: "pending", note: null, created_at: "2026-12-20T10:00:00Z", items: [] };
const req = (id: string, kind: StaffRequest["kind"], at: string): StaffRequest => ({ id, venue_id: "v1", table_id: null, table_name: "Sto 7", kind, created_at: at, resolved_at: null });

const probe: { reload?: (silent: boolean) => Promise<void> } = {};
function Probe() {
  const ctx = useStaffOrders();
  useEffect(() => {
    probe.reload = ctx.reload;
  }, [ctx.reload]);
  return <span data-testid="ids">{[...ctx.orders.map((o) => o.id), ...ctx.requests.map((r) => r.id)].join(",")}</span>;
}
const ui = (venueId: string, requests: StaffRequest[] = []) => (
  <NextIntlClientProvider locale="sr" messages={sr}>
    <StaffOrdersProvider venueId={venueId} initialOrders={[order]} initialRequests={requests}>
      <RealtimeMarker />
      <Probe />
    </StaffOrdersProvider>
  </NextIntlClientProvider>
);
const state = () => screen.getByTestId("realtime-state").getAttribute("data-realtime");
const flush = async (ms = 0) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};
const last = () => h.handlers.at(-1) as Handlers;

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  h.plays.length = 0;
  h.handlers.length = 0;
  h.getSession.mockResolvedValue({ data: { session: { access_token: "tok" } } });
  h.setAuth.mockResolvedValue(undefined);
  h.subscribe.mockImplementation((_c: unknown, _v: string, handlers: Handlers) => {
    h.handlers.push(handlers);
    return { unsubscribe: () => {} };
  });
  h.fetchAll.mockResolvedValue([order]);
  h.fetchReqs.mockResolvedValue([]);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("F200 priprema pretplate", () => {
  it("test_AS_122_rejected_getSession_is_reported_once_and_retried_with_growing_delay_until_subscribed", async () => {
    const boom = new Error("auth down");
    h.getSession.mockRejectedValueOnce(boom).mockRejectedValueOnce(boom);
    render(ui("v1"));
    await flush();
    expect(state()).toBe("disconnected");
    expect(h.subscribe).not.toHaveBeenCalled();
    expect(h.capture).toHaveBeenCalledWith(boom);
    await flush(SUBSCRIBE_RETRY_BASE_MS);
    expect(h.getSession).toHaveBeenCalledTimes(2);
    await flush(SUBSCRIBE_RETRY_BASE_MS); // drugi razmak je duži: još nema trećeg pokušaja
    expect(h.getSession).toHaveBeenCalledTimes(2);
    await flush(SUBSCRIBE_RETRY_BASE_MS);
    expect(h.getSession).toHaveBeenCalledTimes(3);
    expect(h.subscribe).toHaveBeenCalledTimes(1);
    expect(h.capture).toHaveBeenCalledTimes(1);
    await act(async () => last().onState("connected"));
    expect(state()).toBe("connected");
  });

  it.each([
    ["setAuth", () => h.setAuth.mockRejectedValueOnce(new Error("x"))],
    ["subscribe", () => h.subscribe.mockImplementationOnce(() => { throw new Error("x"); })],
    ["getSession_error_result", () => h.getSession.mockResolvedValueOnce({ data: { session: null }, error: new Error("x") })],
  ])("test_AS_122_failing_%s_does_not_stay_unsubscribed", async (_name, arrange) => {
    arrange();
    render(ui("v1"));
    await flush();
    expect(state()).toBe("disconnected");
    expect(h.capture).toHaveBeenCalledTimes(1);
    await flush(SUBSCRIBE_RETRY_BASE_MS);
    await act(async () => last().onState("connected"));
    expect(state()).toBe("connected");
  });

  it("test_AS_122_retry_delay_is_capped_and_retries_stop_on_unmount", async () => {
    h.getSession.mockRejectedValue(new Error("down"));
    const r = render(ui("v1"));
    await flush(10 * SUBSCRIBE_RETRY_MAX_MS);
    const n = h.getSession.mock.calls.length;
    await flush(SUBSCRIBE_RETRY_MAX_MS);
    expect(h.getSession).toHaveBeenCalledTimes(n + 1);
    r.unmount();
    await flush(5 * SUBSCRIBE_RETRY_MAX_MS);
    expect(h.getSession).toHaveBeenCalledTimes(n + 1);
  });

  it("test_AS_122_callbacks_of_a_torn_down_subscription_change_nothing", async () => {
    const open = req("r1", "waiter", "2026-12-20T10:00:00Z");
    h.fetchReqs.mockResolvedValue([open]);
    const r = render(ui("v1", [open]));
    await flush();
    const old = last();
    r.rerender(ui("v2", [open]));
    await flush();
    expect(h.subscribe).toHaveBeenCalledTimes(2);
    await act(async () => last().onState("connected"));
    h.fetchAll.mockClear();
    await act(async () => {
      old.onState("disconnected");
      old.onConnected();
      old.onDelete("o1");
      old.requests!.onDelete("r1");
    });
    await flush();
    expect(state()).toBe("connected");
    expect(h.fetchAll).not.toHaveBeenCalled();
    expect(screen.getByTestId("ids").textContent).toBe("o1,r1");
  });
});

describe("F200 zvuk zahtjeva", () => {
  it("test_AS_122_several_new_requests_at_once_play_the_kind_of_the_newest", async () => {
    render(ui("v1"));
    await flush();
    h.fetchReqs.mockResolvedValue([req("a", "pay_cash", "2026-12-20T10:00:00Z"), req("b", "waiter", "2026-12-20T10:00:05Z")]);
    await act(async () => probe.reload!(true));
    expect(h.plays).toEqual(["waiter"]);
  });
});
