import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { advanceOrder, nextAdvance, type OrderActionDeps } from "@/lib/staff/order-actions";
import { mergeFetched, noteGone, noteOrder, type SeenRanks, type StaffOrder } from "@/lib/staff/orders";

type Handlers = { onChange: (id: string) => void; onDelete: (id: string) => void; onConnected: () => void; onState: (s: "connected" | "disconnected") => void };
const h = vi.hoisted(() => ({
  advance: vi.fn(),
  accept: vi.fn(),
  reject: vi.fn(),
  fetchAll: vi.fn(),
  fetchOne: vi.fn(),
  toastOk: vi.fn(),
  toastErr: vi.fn(),
  captureException: vi.fn(),
  handlers: null as unknown as { current: Handlers | null },
}));
h.handlers = { current: null };
vi.mock("@sentry/nextjs", () => ({ captureException: h.captureException }));
vi.mock("sonner", () => ({ toast: { success: h.toastOk, error: h.toastErr } }));
vi.mock("@/app/osoblje/actions", () => ({ acceptOrderAction: h.accept, rejectOrderAction: h.reject, advanceOrderAction: h.advance }));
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

import { OrderBoard } from "@/components/staff/order-board";
import { StaffOrdersProvider } from "@/components/staff/staff-orders-provider";

const ID1 = "11111111-1111-4111-8111-111111111111";
const ID2 = "22222222-2222-4222-8222-222222222222";
const mk = (id: string, over: Partial<StaffOrder> = {}): StaffOrder => ({
  id,
  venue_id: "v1",
  table_id: null,
  table_name: "Sto 3",
  daily_number: 1,
  status: "accepted",
  note: null,
  created_at: "2026-12-20T10:00:00Z",
  items: [{ id: `${id}-i`, name_snapshot: "Espresso", quantity: 1, price_snapshot: 1.5, note: null }],
  ...over,
});
const ui = (initial: StaffOrder[]) => (
  <NextIntlClientProvider locale="sr" messages={sr}>
    <StaffOrdersProvider venueId="v1" initialOrders={initial}>
      <OrderBoard />
    </StaffOrdersProvider>
  </NextIntlClientProvider>
);
const status = () => screen.getByTestId("order-status").textContent;

describe("logika pomjeranja statusa (server)", () => {
  const base = (over: Partial<OrderActionDeps> = {}) =>
    ({
      actor: async () => ({ venueId: "v1" }),
      setStatus: vi.fn(async () => ({ data: { ok: true }, error: null })),
      fetchOrder: async () => mk(ID1, { status: "preparing" }),
      ...over,
    }) as OrderActionDeps & { setStatus: ReturnType<typeof vi.fn> };

  it("test_AS_131_next_step_is_only_forward_one_at_a_time", () => {
    expect(nextAdvance("pending")).toBeNull();
    expect(nextAdvance("accepted")).toBe("preparing");
    expect(nextAdvance("preparing")).toBe("ready");
    expect(nextAdvance("ready")).toBe("served");
    expect(nextAdvance("served")).toBeNull();
    expect(nextAdvance("rejected")).toBeNull();
  });

  it("test_AS_131_advance_sends_requested_status_and_returns_fresh_order", async () => {
    const d = base();
    const r = await advanceOrder(d, { orderId: ID1, to: "preparing" });
    expect(d.setStatus).toHaveBeenCalledWith(ID1, "preparing", null);
    expect(r).toEqual({ ok: true, order: expect.objectContaining({ status: "preparing" }) });
  });

  it("test_AS_131_advance_rejects_backward_or_unknown_status_without_calling_database", async () => {
    const d = base();
    for (const to of ["pending", "accepted", "rejected", "nesto", undefined, 3]) {
      expect(await advanceOrder(d, { orderId: ID1, to })).toEqual({ ok: false, error: "invalid_input" });
    }
    expect(await advanceOrder(d, { orderId: "bad", to: "ready" })).toEqual({ ok: false, error: "invalid_input" });
    expect(d.setStatus).not.toHaveBeenCalled();
  });

  it("test_AS_131_server_refusal_maps_to_invalid_transition_forbidden_and_generic", async () => {
    const refused = base({ setStatus: vi.fn(async () => ({ data: { ok: false, error: "invalid_transition" }, error: null })) as never });
    expect(await advanceOrder(refused, { orderId: ID1, to: "ready" })).toEqual({ ok: false, error: "invalid_transition" });
    const forbidden = base({ actor: async () => null });
    expect(await advanceOrder(forbidden, { orderId: ID1, to: "ready" })).toEqual({ ok: false, error: "forbidden" });
    expect(forbidden.setStatus).not.toHaveBeenCalled();
    const net = base({ setStatus: vi.fn(async () => ({ data: null, error: new Error("x") })) as never });
    expect(await advanceOrder(net, { orderId: ID1, to: "ready" })).toEqual({ ok: false, error: "generic" });
  });
});

describe("redosljed podataka (AS-132, trke)", () => {
  it("test_AS_132_older_status_never_overwrites_newer_in_merge", () => {
    const seen: SeenRanks = new Map();
    noteOrder(seen, mk(ID1, { status: "ready" }));
    const cur = [mk(ID1, { status: "ready" })];
    const merged = mergeFetched(cur, [mk(ID1, { status: "accepted" })], seen);
    expect(merged[0].status).toBe("ready");
  });

  it("test_AS_132_stale_fetch_does_not_resurrect_served_order", () => {
    const seen: SeenRanks = new Map();
    noteGone(seen, ID1);
    expect(mergeFetched([], [mk(ID1, { status: "ready" })], seen)).toEqual([]);
  });
});

describe("dugme za sljedeći status na kartici", () => {
  beforeEach(() => {
    for (const f of [h.advance, h.accept, h.reject, h.fetchAll, h.fetchOne, h.toastOk, h.toastErr, h.captureException]) f.mockReset();
    h.fetchAll.mockResolvedValue([]);
    h.handlers.current = null;
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("test_AS_131_button_label_follows_status_and_pending_has_none", () => {
    for (const [st, label] of [["accepted", "Počni pripremu"], ["preparing", "Spremno"], ["ready", "Posluženo"]] as const) {
      render(ui([mk(ID1, { status: st })]));
      expect(screen.getByTestId("order-advance")).toHaveTextContent(label);
      cleanup();
    }
    render(ui([mk(ID1, { status: "pending" })]));
    expect(screen.queryByTestId("order-advance")).toBeNull();
  });

  it("test_AS_131_click_advances_card_immediately_and_double_click_sends_once", async () => {
    let release: (v: unknown) => void = () => {};
    h.advance.mockImplementation(() => new Promise((res) => (release = res)));
    render(ui([mk(ID1)]));
    const btn = screen.getByTestId("order-advance");
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(h.advance).toHaveBeenCalledTimes(1);
    expect(h.advance).toHaveBeenCalledWith(ID1, "preparing");
    await act(async () => release({ ok: true, order: mk(ID1, { status: "preparing" }) }));
    await waitFor(() => expect(status()).toBe("U pripremi"));
    expect(screen.getByTestId("order-advance")).toHaveTextContent("Spremno");
  });

  it("test_AS_131_serving_removes_card_from_active_list", async () => {
    h.advance.mockResolvedValue({ ok: true, order: mk(ID1, { status: "served" }) });
    render(ui([mk(ID1, { status: "ready" })]));
    fireEvent.click(screen.getByTestId("order-advance"));
    await waitFor(() => expect(screen.queryByTestId("order-card")).toBeNull());
  });

  it("test_AS_131_someone_else_already_moved_it_shows_message_and_refreshes", async () => {
    h.advance.mockResolvedValue({ ok: false, error: "invalid_transition" });
    h.fetchAll.mockResolvedValue([mk(ID1, { status: "ready" })]);
    render(ui([mk(ID1, { status: "accepted" })]));
    fireEvent.click(screen.getByTestId("order-advance"));
    await waitFor(() => expect(h.toastErr).toHaveBeenCalledWith("Ovu porudžbinu je već obradio neko drugi."));
    await waitFor(() => expect(status()).toBe("Spremno"));
  });

  it("test_AS_131_forbidden_and_network_errors_keep_status_and_button_works_again", async () => {
    h.advance.mockResolvedValueOnce({ ok: false, error: "forbidden" }).mockRejectedValueOnce(new Error("offline"));
    render(ui([mk(ID1)]));
    fireEvent.click(screen.getByTestId("order-advance"));
    await waitFor(() => expect(h.toastErr).toHaveBeenCalledWith("Nemaš dozvolu za ovu radnju."));
    await waitFor(() => expect(screen.getByTestId("order-advance")).not.toBeDisabled());
    fireEvent.click(screen.getByTestId("order-advance"));
    await waitFor(() => expect(h.toastErr).toHaveBeenCalledWith("Nema veze sa serverom. Pokušaj ponovo."));
    expect(h.captureException).toHaveBeenCalled();
    expect(status()).toBe("Prihvaćeno");
  });

  it("test_AS_132_other_staff_change_arrives_via_realtime_without_reload", async () => {
    h.fetchOne.mockResolvedValue(mk(ID1, { status: "preparing" }));
    render(ui([mk(ID1)]));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    await act(async () => h.handlers.current!.onChange(ID1));
    await waitFor(() => expect(status()).toBe("U pripremi"));
  });

  it("test_AS_132_two_fetches_arriving_in_reverse_order_keep_newer_status", async () => {
    let first: (o: StaffOrder) => void = () => {};
    let second: (o: StaffOrder) => void = () => {};
    h.fetchOne
      .mockImplementationOnce(() => new Promise((r) => (first = r)))
      .mockImplementationOnce(() => new Promise((r) => (second = r)));
    render(ui([mk(ID1)]));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    act(() => {
      h.handlers.current!.onChange(ID1); // starija promjena (preparing)
      h.handlers.current!.onChange(ID1); // novija promjena (ready)
    });
    await act(async () => second(mk(ID1, { status: "ready" })));
    await act(async () => first(mk(ID1, { status: "preparing" })));
    expect(status()).toBe("Spremno");
  });

  it("test_AS_132_action_response_older_than_realtime_does_not_overwrite", async () => {
    let release: (v: unknown) => void = () => {};
    h.advance.mockImplementation(() => new Promise((res) => (release = res)));
    h.fetchOne.mockResolvedValue(mk(ID1, { status: "ready" }));
    render(ui([mk(ID1)]));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    fireEvent.click(screen.getByTestId("order-advance"));
    await act(async () => h.handlers.current!.onChange(ID1));
    await waitFor(() => expect(status()).toBe("Spremno"));
    await act(async () => release({ ok: true, order: mk(ID1, { status: "preparing" }) }));
    expect(status()).toBe("Spremno");
  });

  it("test_AS_132_reload_started_before_new_order_does_not_make_it_disappear", async () => {
    let finishFirst: (l: StaffOrder[]) => void = () => {};
    h.fetchAll.mockImplementationOnce(() => new Promise((r) => (finishFirst = r)));
    h.fetchAll.mockResolvedValue([mk(ID1), mk(ID2, { status: "pending", created_at: "2026-12-20T10:05:00Z" })]);
    h.fetchOne.mockResolvedValue(mk(ID2, { status: "pending", created_at: "2026-12-20T10:05:00Z" }));
    render(ui([mk(ID1)]));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    act(() => h.handlers.current!.onConnected()); // reload krene
    await waitFor(() => expect(h.fetchAll).toHaveBeenCalledTimes(1));
    await act(async () => h.handlers.current!.onChange(ID2)); // nova porudžbina stigne dok reload traje
    await waitFor(() => expect(screen.getAllByTestId("order-card")).toHaveLength(2));
    await act(async () => finishFirst([mk(ID1)])); // stari odgovor reload-a bez nove porudžbine
    await waitFor(() => expect(screen.getAllByTestId("order-card")).toHaveLength(2));
  });

  it("test_AS_132_silent_fallback_reload_every_30s_and_warning_after_repeated_failures", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    h.fetchAll.mockRejectedValue(new Error("mreža"));
    render(ui([mk(ID1)]));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    await act(async () => h.handlers.current!.onState("connected")); // F168: „spaja se“ duže od 20 s bi samo po sebi bilo upozorenje
    expect(screen.queryByTestId("connection-lost")).toBeNull();
    await act(async () => void (await vi.advanceTimersByTimeAsync(30_000)));
    expect(h.fetchAll).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("connection-lost")).toBeNull(); // jedan neuspjeh još nije prekid
    await act(async () => void (await vi.advanceTimersByTimeAsync(30_000)));
    expect(h.fetchAll).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("connection-lost")).toBeInTheDocument();
    expect(screen.getByTestId("order-card")).toBeInTheDocument(); // lista ostaje
    h.fetchAll.mockResolvedValue([mk(ID1)]);
    await act(async () => void (await vi.advanceTimersByTimeAsync(30_000)));
    expect(screen.queryByTestId("connection-lost")).toBeNull();
  });

  it("test_AS_131_reject_dialog_closed_by_other_staff_explains_why", async () => {
    h.fetchOne.mockResolvedValue(mk(ID1, { status: "accepted" }));
    render(ui([mk(ID1, { status: "pending" })]));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    fireEvent.click(screen.getByTestId("order-reject"));
    await screen.findByTestId("reject-dialog");
    await act(async () => h.handlers.current!.onChange(ID1));
    await waitFor(() => expect(h.toastErr).toHaveBeenCalledWith("Ovu porudžbinu je već obradio neko drugi."));
  });

  it("test_AS_131_own_reject_does_not_show_someone_else_message", async () => {
    h.reject.mockResolvedValue({ ok: true, order: mk(ID1, { status: "rejected" }) });
    render(ui([mk(ID1, { status: "pending" })]));
    fireEvent.click(screen.getByTestId("order-reject"));
    fireEvent.change(await screen.findByTestId("reject-reason"), { target: { value: "Nema" } });
    fireEvent.click(screen.getByTestId("reject-confirm"));
    await waitFor(() => expect(screen.queryByTestId("order-card")).toBeNull());
    expect(h.toastErr).not.toHaveBeenCalled();
  });
});
