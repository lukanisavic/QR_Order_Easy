import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../messages/en.json";
import sr from "../../messages/sr.json";
import {
  compareOrders,
  isActiveStatus,
  normalizeOrders,
  orderTotal,
  removeOrder,
  toStaffOrder,
  upsertOrder,
  type StaffOrder,
} from "@/lib/staff/orders";
import { connectionFromStatus } from "@/lib/realtime/orders-channel";

const sentry = vi.hoisted(() => ({ captureException: vi.fn() }));
vi.mock("@sentry/nextjs", () => sentry);

const rt = vi.hoisted(() => ({
  handlers: null as null | Record<string, (...a: never[]) => void>,
  fetchAll: vi.fn(),
  fetchOne: vi.fn(),
  setAuth: vi.fn(async (token?: string) => void token),
  authCb: null as null | ((e: string, s: unknown) => void),
}));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: { access_token: "tok" } } }),
      onAuthStateChange: (cb: (e: string, s: unknown) => void) => {
        rt.authCb = cb;
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
    },
    realtime: { setAuth: rt.setAuth },
  }),
}));
vi.mock("@/lib/realtime/orders-channel", async (orig) => {
  const real = await orig<typeof import("@/lib/realtime/orders-channel")>();
  return {
    ...real,
    subscribeToVenueOrders: (_c: unknown, _v: string, h: Record<string, (...a: never[]) => void>) => {
      rt.handlers = h;
      return { unsubscribe: () => (rt.handlers = null) };
    },
  };
});
vi.mock("@/lib/staff/orders-query", () => ({ fetchActiveOrders: rt.fetchAll, fetchOrderById: rt.fetchOne }));
vi.mock("@/app/osoblje/actions", () => ({ acceptOrderAction: vi.fn(), rejectOrderAction: vi.fn() }));

import { OrderBoard } from "@/components/staff/order-board";
import { StaffOrdersProvider } from "@/components/staff/staff-orders-provider";

const mk = (id: string, over: Partial<StaffOrder> = {}): StaffOrder => ({
  id,
  venue_id: "v1",
  table_id: null,
  table_name: "Sto 3",
  daily_number: 1,
  status: "pending",
  note: null,
  created_at: "2026-12-20T10:00:00Z",
  items: [{ id: `${id}-i`, name_snapshot: "Espresso", quantity: 2, price_snapshot: 1.5, note: "bez šećera" }],
  ...over,
});

describe("AS-123 čista logika", () => {
  it("test_AS_123_total_is_sum_of_price_times_quantity_in_cents", () => {
    expect(orderTotal([{ quantity: 2, price_snapshot: 1.5 }, { quantity: 3, price_snapshot: 0.1 }])).toBe(3.3);
    expect(orderTotal([])).toBe(0);
  });
  it("test_AS_122_list_has_no_duplicates_oldest_first_and_inactive_dropped", () => {
    const a = mk("a", { created_at: "2026-12-20T10:05:00Z" });
    const b = mk("b", { created_at: "2026-12-20T10:01:00Z" });
    const list = normalizeOrders([a, b, a, mk("c", { status: "served" })]);
    expect(list.map((o) => o.id)).toEqual(["b", "a"]);
    expect(upsertOrder(list, { ...a, status: "accepted" }).map((o) => o.id)).toEqual(["b", "a"]);
    expect(upsertOrder(list, { ...a, status: "rejected" }).map((o) => o.id)).toEqual(["b"]);
    expect(removeOrder(list, "b").map((o) => o.id)).toEqual(["a"]);
    expect(isActiveStatus("ready")).toBe(true);
    expect(isActiveStatus("served")).toBe(false);
  });
  it("test_AS_122_tie_breaks_by_daily_number_then_id", () => {
    expect(compareOrders(mk("a", { daily_number: 2 }), mk("b", { daily_number: 1 }))).toBeGreaterThan(0);
    expect(compareOrders(mk("a"), mk("b"))).toBeLessThan(0);
    expect(compareOrders(mk("b"), mk("a"))).toBeGreaterThan(0);
    expect(compareOrders(mk("a"), mk("a"))).toBe(0);
  });
  it("test_AS_123_toStaffOrder_maps_items_in_insert_order_and_defaults", () => {
    const o = toStaffOrder({
      ...mk("x"),
      order_items: [
        { id: "2", name_snapshot: "B", quantity: 1, price_snapshot: 2, created_at: "2" },
        { id: "1", name_snapshot: "A", quantity: 1, price_snapshot: 1, note: null, created_at: "1" },
        { id: "3" },
      ],
    } as never);
    expect(o.items.map((i) => i.id)).toEqual(["3", "1", "2"]);
    expect(o.items[0]).toMatchObject({ name_snapshot: "", quantity: 0, note: null });
    expect(toStaffOrder({ ...mk("y"), order_items: null } as never).items).toEqual([]);
  });
});

describe("realtime kanal", () => {
  it("test_AS_122_status_mapping_ignores_unknown", () => {
    expect(connectionFromStatus("SUBSCRIBED")).toBe("connected");
    for (const s of ["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"]) expect(connectionFromStatus(s)).toBe("disconnected");
    expect(connectionFromStatus("JOINING")).toBeNull();
  });
  it("test_AS_122_subscribes_with_venue_filter_and_routes_events", async () => {
    const real = await vi.importActual<typeof import("@/lib/realtime/orders-channel")>("@/lib/realtime/orders-channel");
    let onPg: (p: unknown) => void = () => {};
    let onStatus: (s: string) => void = () => {};
    const cfg: unknown[] = [];
    const channel = {
      on: (_t: string, c: unknown, cb: (p: unknown) => void) => {
        cfg.push(c);
        onPg = cb;
        return channel;
      },
      subscribe: (cb: (s: string) => void) => {
        onStatus = cb;
        return channel;
      },
    };
    const removed: unknown[] = [];
    const client = { channel: () => channel, removeChannel: (c: unknown) => removed.push(c) };
    const h = { onChange: vi.fn(), onDelete: vi.fn(), onConnected: vi.fn(), onState: vi.fn() };
    const sub = real.subscribeToVenueOrders(client as never, "v1", h);
    expect(cfg[0]).toMatchObject({ event: "*", table: "orders", filter: "venue_id=eq.v1" });
    onPg({ eventType: "INSERT", new: { id: "o1" } });
    onPg({ eventType: "UPDATE", new: { id: "o2" } });
    onPg({ eventType: "DELETE", old: { id: "o3" } });
    onPg({ eventType: "DELETE", old: {} });
    onPg({ eventType: "INSERT", new: {} });
    expect(h.onChange.mock.calls).toEqual([["o1"], ["o2"]]);
    expect(h.onDelete.mock.calls).toEqual([["o3"]]);
    onStatus("JOINING");
    expect(h.onState).not.toHaveBeenCalled();
    onStatus("CHANNEL_ERROR");
    expect(h.onState).toHaveBeenLastCalledWith("disconnected");
    expect(h.onConnected).not.toHaveBeenCalled();
    onStatus("SUBSCRIBED");
    expect(h.onConnected).toHaveBeenCalledTimes(1);
    sub.unsubscribe();
    expect(removed).toEqual([channel]);
  });
});

const ui = (initial: StaffOrder[] | null, locale: "sr" | "en" = "sr") => (
  <NextIntlClientProvider locale={locale} messages={locale === "sr" ? sr : en}>
    <StaffOrdersProvider venueId="v1" initialOrders={initial}>
      <OrderBoard />
    </StaffOrdersProvider>
  </NextIntlClientProvider>
);

describe("tabla porudžbina", () => {
  beforeEach(() => {
    rt.fetchAll.mockReset();
    rt.fetchOne.mockReset();
    sentry.captureException.mockReset();
    rt.handlers = null;
  });
  afterEach(cleanup);

  it("test_AS_123_card_shows_table_items_quantities_notes_and_total", async () => {
    const o = mk("a", { note: "Žurimo", items: [
      { id: "1", name_snapshot: "Espresso", quantity: 2, price_snapshot: 1.5, note: "bez šećera" },
      { id: "2", name_snapshot: "Sok", quantity: 1, price_snapshot: 3.5, note: null },
    ] });
    render(ui([o]));
    const card = screen.getByTestId("order-card");
    expect(within(card).getByTestId("order-table")).toHaveTextContent("Sto 3");
    const items = within(card).getAllByTestId("order-item");
    expect(items[0]).toHaveTextContent("2× Espresso");
    expect(items[0]).toHaveTextContent("bez šećera");
    expect(items[1]).toHaveTextContent("1× Sok");
    expect(within(items[1]).queryByTestId("item-note")).toBeNull();
    expect(within(card).getByTestId("order-note")).toHaveTextContent("Napomena: Žurimo");
    expect(within(card).getByTestId("order-total")).toHaveTextContent(/Ukupno: 6,50\s€/);
    expect(within(card).getByTestId("order-status")).toHaveTextContent("Na čekanju");
    await waitFor(() => expect(rt.handlers).not.toBeNull());
  });

  it("test_AS_123_card_without_table_or_note_has_fallbacks_and_english", async () => {
    render(ui([mk("a", { table_name: null })], "en"));
    expect(screen.getByTestId("order-table")).toHaveTextContent("No table");
    expect(screen.queryByTestId("order-note")).toBeNull();
    await waitFor(() => expect(rt.handlers).not.toBeNull());
  });

  it("test_AS_122_new_order_event_adds_card_without_reload_and_status_change_removes_it", async () => {
    render(ui([]));
    expect(screen.getByTestId("staff-empty")).toBeInTheDocument();
    await waitFor(() => expect(rt.handlers).not.toBeNull());
    rt.fetchOne.mockResolvedValueOnce(mk("n"));
    await act(async () => rt.handlers!.onChange("n" as never));
    await waitFor(() => expect(screen.getAllByTestId("order-card")).toHaveLength(1));
    expect(screen.queryByTestId("staff-empty")).toBeNull();
    // ista porudžbina ponovo (npr. promjena statusa) ne pravi duplikat
    rt.fetchOne.mockResolvedValueOnce(mk("n", { status: "accepted" }));
    await act(async () => rt.handlers!.onChange("n" as never));
    await waitFor(() => expect(screen.getByTestId("order-status")).toHaveTextContent("Prihvaćeno"));
    expect(screen.getAllByTestId("order-card")).toHaveLength(1);
    // porudžbina više nije vidljiva (npr. izvan lokala) -> uklanja se
    rt.fetchOne.mockResolvedValueOnce(null);
    await act(async () => rt.handlers!.onChange("n" as never));
    await waitFor(() => expect(screen.queryByTestId("order-card")).toBeNull());
    rt.fetchOne.mockResolvedValueOnce(mk("m"));
    await act(async () => rt.handlers!.onChange("m" as never));
    await waitFor(() => expect(screen.getAllByTestId("order-card")).toHaveLength(1));
    await act(async () => rt.handlers!.onDelete("m" as never));
    expect(screen.queryByTestId("order-card")).toBeNull();
  });

  it("test_AS_122_failed_event_fetch_reports_and_reloads_list", async () => {
    render(ui([]));
    await waitFor(() => expect(rt.handlers).not.toBeNull());
    rt.fetchOne.mockRejectedValueOnce(new Error("mreža"));
    rt.fetchAll.mockResolvedValueOnce([mk("z")]);
    await act(async () => rt.handlers!.onChange("z" as never));
    await waitFor(() => expect(screen.getAllByTestId("order-card")).toHaveLength(1));
    expect(sentry.captureException).toHaveBeenCalled();
  });

  it("test_AS_122_connection_lost_shows_label_and_reconnect_reloads_list", async () => {
    render(ui([]));
    await waitFor(() => expect(rt.handlers).not.toBeNull());
    await act(async () => rt.handlers!.onState("disconnected" as never));
    expect(screen.getByTestId("connection-lost")).toHaveTextContent("Veza prekinuta");
    rt.fetchAll.mockResolvedValueOnce([mk("q")]);
    await act(async () => {
      rt.handlers!.onState("connected" as never);
      rt.handlers!.onConnected();
    });
    await waitFor(() => expect(screen.getAllByTestId("order-card")).toHaveLength(1));
    expect(screen.queryByTestId("connection-lost")).toBeNull();
  });

  it("test_AS_122_returning_tab_reloads_and_token_refresh_updates_realtime_auth", async () => {
    render(ui([]));
    await waitFor(() => expect(rt.handlers).not.toBeNull());
    rt.fetchAll.mockResolvedValue([mk("v")]);
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await waitFor(() => expect(screen.getAllByTestId("order-card")).toHaveLength(1));
    rt.setAuth.mockClear();
    rt.authCb!("TOKEN_REFRESHED", { access_token: "new" });
    rt.authCb!("SIGNED_OUT", null);
    expect(rt.setAuth).toHaveBeenCalledTimes(1);
    expect(rt.setAuth).toHaveBeenCalledWith("new");
  });

  it("test_AS_122_server_load_failure_shows_error_with_retry_that_recovers", async () => {
    render(ui(null));
    expect(screen.getByTestId("orders-error")).toHaveTextContent("Porudžbine se nisu učitale.");
    rt.fetchAll.mockResolvedValueOnce([mk("r")]);
    screen.getByRole("button", { name: "Pokušaj ponovo" }).click();
    await waitFor(() => expect(screen.getAllByTestId("order-card")).toHaveLength(1));
  });

  it("test_AS_122_retry_failure_stays_on_error_and_reports", async () => {
    render(ui(null));
    rt.fetchAll.mockRejectedValueOnce(new Error("x"));
    screen.getByRole("button", { name: "Pokušaj ponovo" }).click();
    await waitFor(() => expect(sentry.captureException).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByTestId("orders-error")).toBeInTheDocument());
  });

  it("test_AS_122_shows_skeleton_while_retry_loads", async () => {
    render(ui(null));
    let resolve: (v: StaffOrder[]) => void = () => {};
    rt.fetchAll.mockReturnValueOnce(new Promise<StaffOrder[]>((r) => (resolve = r)));
    screen.getByRole("button", { name: "Pokušaj ponovo" }).click();
    await waitFor(() => expect(screen.getByTestId("orders-loading")).toBeInTheDocument());
    await act(async () => resolve([]));
    await waitFor(() => expect(screen.getByTestId("staff-empty")).toBeInTheDocument());
  });

  it("test_AS_122_messages_have_same_keys_in_both_languages", () => {
    expect(Object.keys(en.StaffOrders).sort()).toEqual(Object.keys(sr.StaffOrders).sort());
    expect(Object.keys(en.StaffOrders.status).sort()).toEqual(Object.keys(sr.StaffOrders.status).sort());
  });
});
