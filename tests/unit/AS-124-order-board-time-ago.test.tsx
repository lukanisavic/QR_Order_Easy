import { act, cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import type { StaffOrder } from "@/lib/staff/orders";
import type { StaffRequest } from "@/lib/staff/requests";

const h = vi.hoisted(() => ({ state: null as unknown as { orders: unknown[]; requests: unknown[] } }));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("@/app/osoblje/actions", () => ({ resolveRequestAction: vi.fn(), acceptOrderAction: vi.fn(), rejectOrderAction: vi.fn(), advanceOrderAction: vi.fn() }));
vi.mock("@/components/staff/staff-orders-provider", () => ({
  useStaffOrders: () => ({
    orders: h.state.orders,
    requests: h.state.requests,
    load: { kind: "ready" },
    conn: "connected",
    reload: vi.fn(),
    applyOrder: vi.fn(),
    applyRequest: vi.fn(),
  }),
}));

import { OrderBoard } from "@/components/staff/order-board";

const T0 = Date.parse("2026-12-20T10:00:00Z");
const MIN = 60_000;
const iso = (agoMin: number) => new Date(T0 - agoMin * MIN).toISOString();
const order = (id: string, ago: number): StaffOrder => ({
  id,
  venue_id: "v1",
  table_id: null,
  table_name: "Sto 3",
  daily_number: 1,
  status: "pending",
  note: null,
  created_at: iso(ago),
  items: [],
});
const request = (id: string, ago: number): StaffRequest => ({
  id,
  venue_id: "v1",
  table_id: null,
  table_name: "Sto 7",
  kind: "waiter",
  created_at: iso(ago),
  resolved_at: null,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  vi.setSystemTime(T0);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("AS-124 starost porudžbine na pravoj tabli", () => {
  it("test_AS_124_real_order_board_shows_age_on_order_and_request_cards_and_updates_without_remount", () => {
    h.state = { orders: [order("o1", 3), order("o2", 0)], requests: [request("r1", 5)] };
    render(
      <NextIntlClientProvider locale="sr" messages={sr}>
        <OrderBoard />
      </NextIntlClientProvider>,
    );
    const cards = screen.getAllByTestId("order-card");
    const reqCard = screen.getByTestId("service-request-card");
    const orderEl = cards[0].querySelector('[data-testid="order-time-ago"]');
    const text = () => [
      reqCard.querySelector('[data-testid="order-time-ago"]')?.textContent,
      ...cards.map((c) => c.querySelector('[data-testid="order-time-ago"]')?.textContent),
    ];
    expect(text()).toEqual(["prije 5 minuta", "prije 3 minuta", "upravo sada"]);
    act(() => {
      vi.advanceTimersByTime(MIN);
    });
    expect(text()).toEqual(["prije 6 minuta", "prije 4 minuta", "prije 1 minut"]);
    // isti DOM čvorovi: ništa se nije ponovo montiralo
    expect(screen.getAllByTestId("order-card")[0]).toBe(cards[0]);
    expect(cards[0].querySelector('[data-testid="order-time-ago"]')).toBe(orderEl);
  });
});
