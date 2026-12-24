import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { buildTableTiles, type OverviewTable } from "@/lib/staff/tables";
import { toStaffRequest, type StaffRequest } from "@/lib/staff/requests";
import { toStaffOrder, type StaffOrder } from "@/lib/staff/orders";

type Handlers = {
  onChange: (id: string) => void;
  onDelete: (id: string) => void;
  onConnected: () => void;
  onState: (s: "connected" | "disconnected") => void;
  requests?: { onChange: (id: string) => void; onDelete: (id: string) => void };
};
const h = vi.hoisted(() => ({
  fetchAll: vi.fn(),
  fetchOne: vi.fn(),
  fetchReqs: vi.fn(),
  fetchReq: vi.fn(),
  fetchTables: vi.fn(),
  handlers: null as unknown as { current: Handlers | null },
}));
h.handlers = { current: null };
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock("@/app/osoblje/actions", () => ({ acceptOrderAction: vi.fn(), rejectOrderAction: vi.fn(), advanceOrderAction: vi.fn(), resolveRequestAction: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: { access_token: "tok" } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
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
vi.mock("@/lib/staff/orders-query", () => ({ fetchActiveOrders: h.fetchAll, fetchOrderById: h.fetchOne }));
vi.mock("@/lib/staff/requests-query", () => ({ fetchOpenRequests: h.fetchReqs, fetchRequestById: h.fetchReq }));
vi.mock("@/lib/staff/tables-query", () => ({ fetchOverviewTables: h.fetchTables }));
vi.mock("@/lib/sound/engine", async (orig) => {
  const real = await orig<typeof import("@/lib/sound/engine")>();
  return {
    ...real,
    createBrowserSoundEngine: () => ({
      isActive: () => true,
      activate: async () => true,
      play: () => true,
      subscribe: () => () => {},
      setVolume: () => {},
      setMuted: () => {},
      preview: () => true,
      dispose: () => {},
    }),
  };
});

import { OrderBoard } from "@/components/staff/order-board";
import { StaffOrdersProvider } from "@/components/staff/staff-orders-provider";
import { TablesGrid } from "@/components/staff/tables-grid";
import { ServiceRequestList } from "@/components/staff/service-request-card";

const T1 = "t1";
const T2 = "t2";
const T3 = "t3";
const R1 = "11111111-1111-4111-8111-111111111111";
const R2 = "22222222-2222-4222-8222-222222222222";
const O1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const O2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const tbl = (id: string, number: number, over: Partial<OverviewTable> = {}): OverviewTable => ({ id, name: `Sto ${number}`, number, is_active: true, ...over });
const mkOrder = (id: string, over: Partial<StaffOrder> = {}): StaffOrder => ({
  id,
  venue_id: "v1",
  table_id: T1,
  table_name: "Snimak naziva",
  daily_number: 1,
  status: "pending",
  note: null,
  created_at: "2026-12-20T10:00:00Z",
  items: [],
  ...over,
});
const mkReq = (id: string, over: Partial<StaffRequest> = {}): StaffRequest => ({
  id,
  venue_id: "v1",
  table_id: T1,
  table_name: "Sto 1",
  kind: "waiter",
  created_at: "2026-12-20T10:00:00Z",
  resolved_at: null,
  ...over,
});

describe("AS-135/AS-136 logika stolova", () => {
  it("test_AS_135_tables_with_active_orders_or_calls_are_marked_busy_and_sorted_by_number", () => {
    const tiles = buildTableTiles([tbl(T3, 10), tbl(T1, 2), tbl(T2, 3)], [mkOrder(O1, { table_id: T2 })], [mkReq(R1, { table_id: T3, kind: "pay_cash" })]);
    expect(tiles.map((t) => [t.id, t.free])).toEqual([[T1, true], [T2, false], [T3, false]]);
    expect(tiles[1].orderCount).toBe(1);
    expect(tiles[2].requestKinds).toEqual(["pay_cash"]);
  });
  it("test_AS_135_table_with_order_and_call_shows_both_and_duplicate_kinds_are_collapsed", () => {
    const [t] = buildTableTiles([tbl(T1, 1)], [mkOrder(O1), mkOrder(O2)], [mkReq(R1), mkReq(R2, { kind: "waiter" })]);
    expect(t.orderCount).toBe(2);
    expect(t.requestKinds).toEqual(["waiter"]);
    const [both] = buildTableTiles([tbl(T1, 1)], [mkOrder(O1)], [mkReq(R1, { kind: "pay_card" })]);
    expect(both.orderCount).toBe(1);
    expect(both.requestKinds).toEqual(["pay_card"]);
  });
  it("test_AS_136_table_is_free_when_all_orders_served_or_rejected_and_no_open_calls", () => {
    const [t] = buildTableTiles([tbl(T1, 1)], [mkOrder(O1, { status: "served" }), mkOrder(O2, { status: "rejected" })], [mkReq(R1, { resolved_at: "2026-12-20T10:05:00Z" })]);
    expect(t.free).toBe(true);
  });
  it("test_AS_135_orders_are_matched_by_table_id_not_by_name", () => {
    const tiles = buildTableTiles(
      [tbl(T1, 1, { name: "Terasa" }), tbl(T2, 2, { name: "Terasa" })],
      [mkOrder(O1, { table_id: T2, table_name: "Terasa" })],
      [],
    );
    expect(tiles.map((t) => t.free)).toEqual([true, false]);
  });
  it("test_AS_135_order_of_deleted_table_or_without_table_does_not_break_overview", () => {
    const tiles = buildTableTiles([tbl(T1, 1)], [mkOrder(O1, { table_id: null }), mkOrder(O2, { table_id: "obrisan" })], [mkReq(R1, { table_id: null })]);
    expect(tiles).toHaveLength(1);
    expect(tiles[0].free).toBe(true);
  });
  it("test_AS_135_inactive_table_hidden_when_idle_but_shown_with_activity", () => {
    const tables = [tbl(T1, 1, { is_active: false }), tbl(T2, 2, { is_active: false })];
    const tiles = buildTableTiles(tables, [mkOrder(O1, { table_id: T2 })], []);
    expect(tiles.map((t) => t.id)).toEqual([T2]);
  });
  it("test_AS_135_table_id_is_read_from_database_rows", () => {
    expect(toStaffOrder({ ...mkOrder(O1), order_items: [] }).table_id).toBe(T1);
    expect(toStaffOrder({ ...mkOrder(O1), table_id: undefined as unknown as null, order_items: [] }).table_id).toBeNull();
    expect(toStaffRequest({ id: R1, venue_id: "v1", table_id: T2, kind: "waiter", created_at: "x", resolved_at: null, tables: { name: "Sto", number: 2 } }).table_id).toBe(T2);
    expect(toStaffRequest({ id: R1, venue_id: "v1", kind: "waiter", created_at: "x", resolved_at: null }).table_id).toBeNull();
  });
});

const ui = (tables: OverviewTable[] | null, orders: StaffOrder[], requests: StaffRequest[] | null, withBoard = false) => (
  <NextIntlClientProvider locale="sr" messages={sr}>
    <StaffOrdersProvider venueId="v1" initialOrders={orders} initialRequests={requests}>
      <TablesGrid venueId="v1" initialTables={tables} />
      {withBoard && <OrderBoard />}
    </StaffOrdersProvider>
  </NextIntlClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  h.handlers.current = null;
  h.fetchAll.mockResolvedValue([]);
  h.fetchReqs.mockResolvedValue([]);
  h.fetchTables.mockResolvedValue([]);
});
afterEach(() => cleanup());

const tile = (id: string) => document.querySelector(`[data-table-id="${id}"]`) as HTMLElement;

describe("AS-135/AS-136 prikaz", () => {
  it("test_AS_135_grid_marks_busy_tables_with_text_and_free_tables_as_free", () => {
    render(ui([tbl(T1, 1), tbl(T2, 2), tbl(T3, 3)], [mkOrder(O1, { table_id: T1 })], [mkReq(R1, { table_id: T1, kind: "pay_card" }), mkReq(R2, { table_id: T2 })]));
    expect(screen.getAllByTestId("table-tile")).toHaveLength(3);
    expect(tile(T1).dataset.state).toBe("busy");
    expect(within(tile(T1)).getByTestId("table-orders")).toHaveTextContent("1 porudžbina");
    expect(within(tile(T1)).getByTestId("table-request")).toHaveTextContent("Plaćanje karticom");
    expect(within(tile(T2)).getByTestId("table-request")).toHaveTextContent("Poziv konobara");
    expect(tile(T3).dataset.state).toBe("free");
    expect(within(tile(T3)).getByTestId("table-free")).toHaveTextContent("Slobodan");
  });
  it("test_AS_136_table_becomes_free_live_when_order_served_and_call_resolved", async () => {
    render(ui([tbl(T1, 1)], [mkOrder(O1, { status: "ready" })], [mkReq(R1)]));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    expect(tile(T1).dataset.state).toBe("busy");
    h.fetchOne.mockResolvedValue(mkOrder(O1, { status: "served" }));
    await act(async () => h.handlers.current!.onChange(O1));
    await waitFor(() => expect(within(tile(T1)).queryByTestId("table-orders")).toBeNull());
    expect(tile(T1).dataset.state).toBe("busy"); // poziv je još otvoren
    h.fetchReq.mockResolvedValue(mkReq(R1, { resolved_at: "2026-12-20T10:05:00Z" }));
    await act(async () => h.handlers.current!.requests!.onChange(R1));
    await waitFor(() => expect(tile(T1).dataset.state).toBe("free"));
  });
  it("test_AS_136_rejected_order_frees_table_and_new_order_marks_it_busy_again", async () => {
    render(ui([tbl(T1, 1)], [mkOrder(O1)], []));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    h.fetchOne.mockResolvedValue(mkOrder(O1, { status: "rejected" }));
    await act(async () => h.handlers.current!.onChange(O1));
    await waitFor(() => expect(tile(T1).dataset.state).toBe("free"));
    h.fetchOne.mockResolvedValue(mkOrder(O2));
    await act(async () => h.handlers.current!.onChange(O2));
    await waitFor(() => expect(tile(T1).dataset.state).toBe("busy"));
  });
  it("test_AS_135_empty_state_when_venue_has_no_tables", () => {
    render(ui([], [], []));
    expect(screen.getByTestId("tables-empty")).toHaveTextContent("Nema stolova");
  });
  it("test_AS_135_failed_table_list_shows_error_with_retry_that_reloads", async () => {
    render(ui(null, [], []));
    expect(screen.getByTestId("tables-error")).toBeInTheDocument();
    expect(screen.queryByTestId("tables-list")).toBeNull();
  });
  it("test_AS_135_failed_orders_load_shows_error", () => {
    render(
      <NextIntlClientProvider locale="sr" messages={sr}>
        <StaffOrdersProvider venueId="v1" initialOrders={null}>
          <TablesGrid venueId="v1" initialTables={[tbl(T1, 1)]} />
        </StaffOrdersProvider>
      </NextIntlClientProvider>,
    );
    expect(screen.getByTestId("tables-error")).toBeInTheDocument();
  });
  it("test_AS_135_table_list_is_refreshed_by_fallback_poll_and_failed_refresh_keeps_old_list", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      render(ui([tbl(T1, 1)], [], []));
      h.fetchTables.mockResolvedValueOnce([tbl(T1, 1, { name: "Preimenovan" }), tbl(T2, 2)]);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000);
      });
      await waitFor(() => expect(screen.getAllByTestId("table-tile")).toHaveLength(2));
      expect(tile(T1)).toHaveTextContent("Preimenovan");
      h.fetchTables.mockRejectedValueOnce(new Error("net"));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000);
      });
      expect(screen.getAllByTestId("table-tile")).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });
  it("test_AS_135_connection_lost_label_is_shown", async () => {
    render(ui([tbl(T1, 1)], [], []));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    await act(async () => h.handlers.current!.onState("disconnected"));
    expect(screen.getByTestId("connection-lost")).toBeInTheDocument();
  });
});

describe("AS-132/AS-133 nezavisno osvježavanje lista (F059)", () => {
  it("test_AS_133_failed_orders_read_does_not_stop_requests_refresh", async () => {
    render(ui([tbl(T1, 1)], [], [], false));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    h.fetchAll.mockRejectedValue(new Error("net"));
    h.fetchReqs.mockResolvedValue([mkReq(R1)]);
    await act(async () => h.handlers.current!.onConnected());
    await waitFor(() => expect(within(tile(T1)).getByTestId("table-request")).toBeInTheDocument());
  });
  it("test_AS_132_failed_requests_read_does_not_stop_orders_refresh", async () => {
    render(ui([tbl(T1, 1)], [], [], false));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    h.fetchReqs.mockRejectedValue(new Error("net"));
    h.fetchAll.mockResolvedValue([mkOrder(O1)]);
    await act(async () => h.handlers.current!.onConnected());
    await waitFor(() => expect(within(tile(T1)).getByTestId("table-orders")).toBeInTheDocument());
  });
  it("test_AS_132_failure_of_either_list_still_counts_toward_connection_lost_label", async () => {
    render(ui([tbl(T1, 1)], [], [], true));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    h.fetchReqs.mockRejectedValue(new Error("net"));
    await act(async () => h.handlers.current!.onConnected());
    await act(async () => h.handlers.current!.onConnected());
    await waitFor(() => expect(screen.getAllByTestId("connection-lost").length).toBeGreaterThan(0));
    // oporavak: oba čitanja uspješna → oznaka nestaje
    h.fetchReqs.mockResolvedValue([]);
    await act(async () => h.handlers.current!.onConnected());
    await waitFor(() => expect(screen.queryByTestId("connection-lost")).toBeNull());
  });
  it("test_AS_132_failed_orders_read_with_working_requests_also_counts_toward_label", async () => {
    render(ui([tbl(T1, 1)], [], [], true));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    h.fetchAll.mockRejectedValue(new Error("net"));
    await act(async () => h.handlers.current!.onConnected());
    await act(async () => h.handlers.current!.onConnected());
    await waitFor(() => expect(screen.getAllByTestId("connection-lost").length).toBeGreaterThan(0));
  });
});

describe("AS-135 upit stolova", () => {
  it("test_AS_135_overview_query_reads_only_given_venue_and_throws_on_error", async () => {
    const { fetchOverviewTables } = await vi.importActual<typeof import("@/lib/staff/tables-query")>("@/lib/staff/tables-query");
    const calls: [string, unknown][] = [];
    const mk = (result: { data: unknown; error: unknown }) => {
      const q: Record<string, unknown> = {};
      q.select = (c: string) => (calls.push(["select", c]), q);
      q.eq = (c: string, v: unknown) => (calls.push([c, v]), q);
      q.order = () => Promise.resolve(result);
      return { from: (t: string) => (calls.push(["from", t]), q) } as never;
    };
    const rows = await fetchOverviewTables(mk({ data: [{ id: T1, name: "Sto 1", number: 1, is_active: true, token: "tajna" }], error: null }), "v9");
    expect(rows).toEqual([{ id: T1, name: "Sto 1", number: 1, is_active: true }]);
    expect(calls).toContainEqual(["venue_id", "v9"]);
    expect(calls).toContainEqual(["from", "tables"]);
    expect(await fetchOverviewTables(mk({ data: null, error: null }), "v9")).toEqual([]);
    await expect(fetchOverviewTables(mk({ data: null, error: { message: "x" } }), "v9")).rejects.toThrow("x");
  });
});

describe("AS-135 ponovni pokušaj kad spisak stolova nije učitan (F060)", () => {
  it("test_AS_135_retry_button_reloads_table_list_immediately_without_waiting_for_fallback_poll", async () => {
    render(ui(null, [], []));
    expect(screen.getByTestId("tables-error")).toBeInTheDocument();
    h.fetchTables.mockResolvedValue([tbl(T1, 1), tbl(T2, 2)]);
    fireEvent.click(screen.getByRole("button", { name: "Pokušaj ponovo" }));
    await waitFor(() => expect(screen.getAllByTestId("table-tile")).toHaveLength(2));
    expect(screen.queryByTestId("tables-error")).toBeNull();
    expect(h.fetchAll).toHaveBeenCalled();
  });
  it("test_AS_135_retry_that_fails_again_keeps_error_message", async () => {
    render(ui(null, [], []));
    h.fetchTables.mockRejectedValue(new Error("net"));
    fireEvent.click(screen.getByRole("button", { name: "Pokušaj ponovo" }));
    await waitFor(() => expect(h.fetchTables).toHaveBeenCalled());
    expect(screen.getByTestId("tables-error")).toBeInTheDocument();
    expect(screen.queryByTestId("tables-list")).toBeNull();
  });
});

describe("AS-136 F166: pozivi nisu učitani", () => {
  it("test_AS_136_table_is_never_free_while_calls_failed_to_load_and_busy_after_successful_reload", async () => {
    h.fetchTables.mockResolvedValue([tbl(T1, 1)]);
    h.fetchReqs.mockRejectedValueOnce(new Error("down")); // prvo (automatsko) učitavanje poziva
    render(ui([tbl(T1, 1)], [], null));
    // F167: dok prvo učitavanje traje nema ni pločica „slobodan“ ni trajne greške, samo učitavanje
    expect(screen.queryAllByTestId("table-tile")).toHaveLength(0);
    expect(document.querySelector('[data-state="free"]')).toBeNull();
    expect(screen.getByTestId("tables-loading")).toBeInTheDocument();
    expect(screen.queryByTestId("tables-error")).toBeNull();
    await waitFor(() => expect(screen.getByTestId("tables-error")).toBeInTheDocument());
    expect(document.querySelector('[data-state="free"]')).toBeNull();
    expect(screen.getByTestId("tables-error")).toHaveTextContent("Pozivi osoblju se nisu učitali");
    // ponovni pokušaj ne uspijeva: i dalje se ne prikazuje „slobodan“
    h.fetchReqs.mockRejectedValueOnce(new Error("still down"));
    const callsBefore = h.fetchReqs.mock.calls.length;
    fireEvent.click(within(screen.getByTestId("tables-error")).getByRole("button"));
    await waitFor(() => expect(h.fetchReqs).toHaveBeenCalledTimes(callsBefore + 1)); // tačno jedan novi pokušaj
    await waitFor(() => expect(screen.queryByTestId("tables-loading")).toBeNull());
    expect(screen.getByTestId("tables-error")).toBeInTheDocument();
    expect(document.querySelector('[data-state="free"]')).toBeNull();
    h.fetchReqs.mockResolvedValue([mkReq(R1, { table_id: T1 })]);
    fireEvent.click(within(screen.getByTestId("tables-error")).getByRole("button"));
    await waitFor(() => expect(tile(T1)).not.toBeNull());
    expect(tile(T1).dataset.state).toBe("busy");
  });
  it.each([
    ["pending", "busy"],
    ["accepted", "busy"],
    ["preparing", "busy"],
    ["ready", "busy"],
    ["served", "free"],
    ["rejected", "free"],
  ] as const)("test_AS_136_order_status_%s_makes_table_%s", (status, state) => {
    render(ui([tbl(T1, 1)], [mkOrder(O1, { status })], []));
    expect(tile(T1).dataset.state).toBe(state);
  });
  it("test_AS_133_requests_still_listed_when_orders_failed_to_load", () => {
    render(
      <NextIntlClientProvider locale="sr" messages={sr}>
        <StaffOrdersProvider venueId="v1" initialOrders={null} initialRequests={[mkReq(R1)]}>
          <ServiceRequestList now={Date.parse("2026-12-20T10:01:00Z")} />
        </StaffOrdersProvider>
      </NextIntlClientProvider>,
    );
    expect(screen.getAllByTestId("request-table")).toHaveLength(1);
  });
});
