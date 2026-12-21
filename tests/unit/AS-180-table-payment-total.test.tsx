import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import type { StaffRequest } from "@/lib/staff/requests";
import type { StaffOrder } from "@/lib/staff/orders";
import { showsTableTotal, toTableTotal } from "@/lib/staff/table-total";

type Handlers = { onChange: (id: string) => void; onDelete: (id: string) => void; onConnected: () => void; onState: (s: "connected" | "disconnected") => void };
const h = vi.hoisted(() => ({
  fetchTotal: vi.fn(),
  fetchAll: vi.fn(),
  fetchReqs: vi.fn(),
  handlers: { current: null } as { current: Handlers | null },
}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock("@/app/osoblje/actions", () => ({ acceptOrderAction: vi.fn(), rejectOrderAction: vi.fn(), advanceOrderAction: vi.fn(), resolveRequestAction: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
    realtime: { setAuth: async () => {} },
  }),
}));
vi.mock("@/lib/realtime/orders-channel", async (orig) => {
  const real = await orig<typeof import("@/lib/realtime/orders-channel")>();
  return {
    ...real,
    subscribeToVenueOrders: (_c: unknown, _v: string, handlers: Handlers) => {
      h.handlers.current = handlers;
      return { unsubscribe: () => {} };
    },
  };
});
vi.mock("@/lib/staff/orders-query", () => ({ fetchActiveOrders: h.fetchAll, fetchOrderById: vi.fn() }));
vi.mock("@/lib/staff/requests-query", () => ({ fetchOpenRequests: h.fetchReqs, fetchRequestById: vi.fn() }));
vi.mock("@/lib/staff/table-total", async (orig) => ({ ...(await orig<typeof import("@/lib/staff/table-total")>()), fetchTableTotal: h.fetchTotal }));
vi.mock("@/lib/sound/engine", async (orig) => {
  const real = await orig<typeof import("@/lib/sound/engine")>();
  return {
    ...real,
    createBrowserSoundEngine: () => ({ isActive: () => true, activate: async () => true, play: () => true, subscribe: () => () => {}, setVolume: () => {}, setMuted: () => {}, preview: () => true, dispose: () => {} }),
  };
});

import { OrderBoard } from "@/components/staff/order-board";
import { StaffOrdersProvider } from "@/components/staff/staff-orders-provider";

const T1 = "tttttttt-tttt-4ttt-8ttt-tttttttttttt".replace(/t/g, "1");
const mkReq = (id: string, over: Partial<StaffRequest> = {}): StaffRequest => ({
  id, venue_id: "v1", table_id: T1, table_name: "Sto 7", kind: "pay_card", created_at: "2026-12-20T10:00:00Z", resolved_at: null, ...over,
});
const mkOrder = (id: string, over: Partial<StaffOrder> = {}): StaffOrder => ({
  id, venue_id: "v1", table_id: T1, table_name: "Sto 7", daily_number: 1, status: "pending", note: null, created_at: "2026-12-20T10:00:00Z",
  items: [{ id: `${id}-i`, name_snapshot: "Espresso", quantity: 1, price_snapshot: 1.5, note: null }], ...over,
});
const ui = (orders: StaffOrder[], requests: StaffRequest[]) => (
  <NextIntlClientProvider locale="sr" messages={sr}>
    <StaffOrdersProvider venueId="v1" initialOrders={orders} initialRequests={requests}>
      <OrderBoard />
    </StaffOrdersProvider>
  </NextIntlClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  h.handlers.current = null;
  h.fetchAll.mockResolvedValue([]);
  h.fetchReqs.mockResolvedValue([]);
  h.fetchTotal.mockResolvedValue({ totalCents: 2350, unservedCount: 0 });
});
afterEach(() => cleanup());

describe("AS-180 iznos na kartici zahtjeva za plaćanje", () => {
  it("test_AS_180_pay_card_request_shows_total_formatted_as_price", async () => {
    render(ui([], [mkReq("r1")]));
    await waitFor(() => expect(screen.getByTestId("request-total")).toHaveTextContent("Ukupno: 23,50 €"));
    expect(h.fetchTotal).toHaveBeenCalledWith(expect.anything(), T1);
    expect(screen.queryByTestId("request-unserved")).toBeNull();
  });
  it("test_AS_180_pay_cash_request_shows_total_too", async () => {
    render(ui([], [mkReq("r1", { kind: "pay_cash" })]));
    await waitFor(() => expect(screen.getByTestId("request-total")).toHaveTextContent("Ukupno: 23,50 €"));
  });
  it("test_AS_180_waiter_call_has_no_total_and_no_query", async () => {
    render(ui([], [mkReq("r1", { kind: "waiter" })]));
    await screen.findByTestId("service-request-card");
    expect(screen.queryByTestId("request-total-block")).toBeNull();
    expect(screen.queryByTestId("request-total-loading")).toBeNull();
    expect(h.fetchTotal).not.toHaveBeenCalled();
  });
  it("test_AS_180_request_without_table_has_no_total", async () => {
    render(ui([], [mkReq("r1", { table_id: null })]));
    await screen.findByTestId("service-request-card");
    expect(h.fetchTotal).not.toHaveBeenCalled();
    expect(screen.queryByTestId("request-total")).toBeNull();
  });
  it("test_AS_180_unserved_orders_are_announced_with_a_note_but_not_added", async () => {
    h.fetchTotal.mockResolvedValue({ totalCents: 1000, unservedCount: 1 });
    render(ui([mkOrder("o1")], [mkReq("r1")]));
    await waitFor(() => expect(screen.getByTestId("request-total")).toHaveTextContent("Ukupno: 10,00 €"));
    expect(screen.getByTestId("request-unserved")).toHaveTextContent("+ 1 porudžbina još nije poslužena");
  });
  it("test_AS_180_two_pay_requests_of_same_table_show_same_amount", async () => {
    render(ui([], [mkReq("r1"), mkReq("r2", { kind: "pay_cash", created_at: "2026-12-20T10:01:00Z" })]));
    await waitFor(() => expect(screen.getAllByTestId("request-total")).toHaveLength(2));
    const texts = screen.getAllByTestId("request-total").map((e) => e.textContent);
    expect(texts).toEqual(["Ukupno: 23,50 €", "Ukupno: 23,50 €"]);
  });
  it("test_AS_180_total_refreshes_when_another_order_gets_served_while_request_is_open", async () => {
    render(ui([mkOrder("o1")], [mkReq("r1")]));
    await waitFor(() => expect(screen.getByTestId("request-total")).toHaveTextContent("23,50 €"));
    const calls = h.fetchTotal.mock.calls.length;
    h.fetchTotal.mockResolvedValue({ totalCents: 3100, unservedCount: 0 });
    h.fetchReqs.mockResolvedValue([mkReq("r1")]);
    h.fetchAll.mockResolvedValue([]); // porudžbina je poslužena pa nije više aktivna
    await act(async () => h.handlers.current!.onConnected());
    await waitFor(() => expect(screen.getByTestId("request-total")).toHaveTextContent("Ukupno: 31,00 €"));
    expect(h.fetchTotal.mock.calls.length).toBeGreaterThan(calls);
  });
  it("test_AS_180_failed_query_shows_error_text_not_a_wrong_amount", async () => {
    h.fetchTotal.mockRejectedValue(new Error("net"));
    render(ui([], [mkReq("r1")]));
    await waitFor(() => expect(screen.getByTestId("request-total-error")).toHaveTextContent("Iznos se nije učitao."));
    expect(screen.queryByTestId("request-total")).toBeNull();
  });
  it("test_AS_180_shows_loading_skeleton_until_amount_arrives", async () => {
    h.fetchTotal.mockReturnValue(new Promise(() => {}));
    render(ui([], [mkReq("r1")]));
    expect(await screen.findByTestId("request-total-loading")).toBeInTheDocument();
  });
});

describe("AS-180 čiste funkcije", () => {
  it("test_AS_180_showsTableTotal_only_for_pay_kinds_with_table", () => {
    expect(showsTableTotal({ kind: "pay_card", table_id: "t" })).toBe(true);
    expect(showsTableTotal({ kind: "pay_cash", table_id: "t" })).toBe(true);
    expect(showsTableTotal({ kind: "waiter", table_id: "t" })).toBe(false);
    expect(showsTableTotal({ kind: "pay_card", table_id: null })).toBe(false);
  });
  it("test_AS_180_toTableTotal_reads_rpc_row_and_defaults_to_zero", () => {
    expect(toTableTotal([{ total_cents: 2350, unserved_count: 2 }])).toEqual({ totalCents: 2350, unservedCount: 2 });
    expect(toTableTotal([])).toEqual({ totalCents: 0, unservedCount: 0 });
    expect(toTableTotal(null)).toEqual({ totalCents: 0, unservedCount: 0 });
    expect(toTableTotal({ total_cents: "x", unserved_count: undefined })).toEqual({ totalCents: 0, unservedCount: 0 });
  });
});
