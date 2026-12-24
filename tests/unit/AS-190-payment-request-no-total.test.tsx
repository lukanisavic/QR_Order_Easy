import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { AMOUNT_RE } from "../helpers/amount-regex";
import type { StaffRequest } from "@/lib/staff/requests";
import type { StaffOrder } from "@/lib/staff/orders";

type Handlers = { onChange: (id: string) => void; onDelete: (id: string) => void; onConnected: () => void; onState: (s: "connected" | "disconnected") => void };
const h = vi.hoisted(() => ({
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
});
afterEach(() => cleanup());

describe("AS-190 zahtjev za plaćanje bez iznosa", () => {
  it("test_AS_190_amount_check_catches_whole_number_amounts_with_currency_but_not_table_numbers", () => {
    for (const bad of ["12,50", "12.50 €", "350 KM", "350KM", "350 EUR", "€350", "EUR 350", "Ukupno 35 eura", "350 din"]) expect(bad, bad).toMatch(AMOUNT_RE);
    for (const ok of ["Sto 7", "Terasa 2", "Plaćanje karticom", "Sto 14 Plaćanje gotovinom", "Riješeno"]) expect(ok, ok).not.toMatch(AMOUNT_RE);
  });
  it("test_AS_190_pay_card_request_shows_table_and_method_without_any_amount", async () => {
    render(ui([mkOrder("o1")], [mkReq("r1")]));
    const card = await screen.findByTestId("service-request-card");
    expect(screen.getByTestId("request-table")).toHaveTextContent("Sto 7");
    expect(screen.getByTestId("request-kind")).toHaveTextContent("Plaćanje karticom");
    expect(screen.getByTestId("request-resolve")).toHaveTextContent("Riješeno");
    expect(card.textContent).not.toContain("€");
    expect(card.textContent).not.toMatch(AMOUNT_RE);
    expect(card.textContent).not.toMatch(/Ukupno|poslužena/i);
    for (const id of ["request-total", "request-total-block", "request-total-loading", "request-total-error", "request-unserved"]) expect(screen.queryByTestId(id)).toBeNull();
  });
  it("test_AS_190_pay_cash_request_shows_method_without_any_amount", async () => {
    render(ui([], [mkReq("r1", { kind: "pay_cash" })]));
    const card = await screen.findByTestId("service-request-card");
    expect(screen.getByTestId("request-kind")).toHaveTextContent("Plaćanje gotovinom");
    expect(card.textContent).not.toContain("€");
    expect(card.textContent).not.toMatch(AMOUNT_RE);
    expect(screen.queryByTestId("request-total")).toBeNull();
  });
  it("test_AS_190_waiter_call_card_unchanged_without_amount", async () => {
    render(ui([], [mkReq("r1", { kind: "waiter" })]));
    const card = await screen.findByTestId("service-request-card");
    expect(screen.getByTestId("request-kind")).toHaveTextContent("Poziv konobara");
    expect(screen.getByTestId("request-table")).toHaveTextContent("Sto 7");
    expect(card.textContent).not.toContain("€");
    expect(card.textContent).not.toMatch(AMOUNT_RE);
  });
  it("test_AS_190_payment_request_without_table_still_renders_with_no_table_label", async () => {
    render(ui([], [mkReq("r1", { table_id: null, table_name: null })]));
    const card = await screen.findByTestId("service-request-card");
    expect(screen.getByTestId("request-kind")).toHaveTextContent("Plaćanje karticom");
    expect(card.textContent).not.toContain("€");
    expect(card.textContent).not.toMatch(AMOUNT_RE);
    expect(screen.queryByTestId("request-total")).toBeNull();
  });
  it("test_AS_190_two_payment_requests_of_same_table_have_no_amount", async () => {
    render(ui([], [mkReq("r1"), mkReq("r2", { kind: "pay_cash", created_at: "2026-12-20T10:01:00Z" })]));
    await waitFor(() => expect(screen.getAllByTestId("service-request-card")).toHaveLength(2));
    for (const c of screen.getAllByTestId("service-request-card")) {
      expect(c.textContent).not.toContain("€");
      expect(c.textContent).not.toMatch(AMOUNT_RE);
    }
  });
});
