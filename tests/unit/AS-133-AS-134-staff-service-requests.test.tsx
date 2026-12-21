import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { resolveRequest, type RequestActionDeps } from "@/lib/staff/request-actions";
import { mergeFetchedRequests, noteRequest, noteResolved, type StaffRequest } from "@/lib/staff/requests";
import { mergeFetched, noteMissing, noteOrder, type SeenRanks, type SoftGone, type StaffOrder } from "@/lib/staff/orders";

type Handlers = {
  onChange: (id: string) => void;
  onDelete: (id: string) => void;
  onConnected: () => void;
  onState: (s: "connected" | "disconnected") => void;
  requests?: { onChange: (id: string) => void; onDelete: (id: string) => void };
};
const h = vi.hoisted(() => ({
  resolve: vi.fn(),
  accept: vi.fn(),
  reject: vi.fn(),
  advance: vi.fn(),
  fetchAll: vi.fn(),
  fetchOne: vi.fn(),
  fetchReqs: vi.fn(),
  fetchReq: vi.fn(),
  toastOk: vi.fn(),
  toastErr: vi.fn(),
  toastInfo: vi.fn(),
  plays: [] as (string | undefined)[],
  handlers: null as unknown as { current: Handlers | null },
}));
h.handlers = { current: null };
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: h.toastOk, error: h.toastErr, info: h.toastInfo } }));
vi.mock("@/app/osoblje/actions", () => ({
  acceptOrderAction: h.accept,
  rejectOrderAction: h.reject,
  advanceOrderAction: h.advance,
  resolveRequestAction: h.resolve,
}));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: null } }),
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
vi.mock("@/lib/sound/engine", async (orig) => {
  const real = await orig<typeof import("@/lib/sound/engine")>();
  return {
    ...real,
    createBrowserSoundEngine: () => ({
      isActive: () => true,
      activate: async () => true,
      play: (kind?: string) => {
        h.plays.push(kind);
        return true;
      },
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

const R1 = "11111111-1111-4111-8111-111111111111";
const R2 = "22222222-2222-4222-8222-222222222222";
const R3 = "33333333-3333-4333-8333-333333333333";
const O1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const mkReq = (id: string, over: Partial<StaffRequest> = {}): StaffRequest => ({
  id,
  venue_id: "v1",
  table_id: null,
  table_name: "Sto 7",
  kind: "waiter",
  created_at: "2026-12-20T10:00:00Z",
  resolved_at: null,
  ...over,
});
const mkOrder = (id: string, over: Partial<StaffOrder> = {}): StaffOrder => ({
  id,
  venue_id: "v1",
  table_id: null,
  table_name: "Sto 3",
  daily_number: 1,
  status: "pending",
  note: null,
  created_at: "2026-12-20T10:00:00Z",
  items: [{ id: `${id}-i`, name_snapshot: "Espresso", quantity: 1, price_snapshot: 1.5, note: null }],
  ...over,
});
const ui = (orders: StaffOrder[], requests: StaffRequest[] | null | undefined) => (
  <NextIntlClientProvider locale="sr" messages={sr}>
    <StaffOrdersProvider venueId="v1" initialOrders={orders} initialRequests={requests}>
      <OrderBoard />
    </StaffOrdersProvider>
  </NextIntlClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  h.plays.length = 0;
  h.handlers.current = null;
  h.fetchAll.mockResolvedValue([]);
  h.fetchReqs.mockResolvedValue([]);
});
afterEach(() => cleanup());

describe("AS-134 logika rješavanja (server)", () => {
  const ok = (over: Partial<RequestActionDeps> = {}) =>
    ({
      actor: async () => ({ venueId: "v1" }),
      resolve: vi.fn(async () => ({ count: 1, error: null })),
      fetchRequest: async () => mkReq(R1, { resolved_at: "2026-12-20T10:05:00Z" }),
      ...over,
    }) as RequestActionDeps & { resolve: ReturnType<typeof vi.fn> };

  it("test_AS_134_staff_can_resolve_open_request_in_own_venue", async () => {
    const d = ok();
    const r = await resolveRequest(d, { requestId: R1 });
    expect(d.resolve).toHaveBeenCalledWith("v1", R1);
    expect(r).toEqual({ ok: true, request: expect.objectContaining({ resolved_at: expect.any(String) }) });
  });
  it("test_AS_134_invalid_id_never_reaches_database", async () => {
    const d = ok();
    for (const requestId of ["", "x", undefined, 5]) expect(await resolveRequest(d, { requestId })).toEqual({ ok: false, error: "invalid_input" });
    expect(await resolveRequest(d, null)).toEqual({ ok: false, error: "invalid_input" });
    expect(d.resolve).not.toHaveBeenCalled();
  });
  it("test_AS_134_forbidden_without_staff_role_and_no_database_call", async () => {
    const d = ok({ actor: async () => null });
    expect(await resolveRequest(d, { requestId: R1 })).toEqual({ ok: false, error: "forbidden" });
    expect(d.resolve).not.toHaveBeenCalled();
  });
  it("test_AS_134_second_click_gets_already_resolved_not_generic_error", async () => {
    const d = ok({ resolve: vi.fn(async () => ({ count: 0, error: null })) as never });
    expect(await resolveRequest(d, { requestId: R1 })).toEqual({ ok: false, error: "already_resolved" });
  });
  it("test_AS_134_request_of_other_venue_or_missing_is_not_found", async () => {
    const d = ok({ resolve: vi.fn(async () => ({ count: 0, error: null })) as never, fetchRequest: async () => null });
    expect(await resolveRequest(d, { requestId: R1 })).toEqual({ ok: false, error: "not_found" });
  });
  it("test_AS_134_database_error_is_generic_and_success_survives_failed_reread", async () => {
    expect(await resolveRequest(ok({ resolve: vi.fn(async () => ({ count: 0, error: new Error("x") })) as never }), { requestId: R1 })).toEqual({ ok: false, error: "generic" });
    const d = ok({ fetchRequest: async () => { throw new Error("net"); } });
    expect(await resolveRequest(d, { requestId: R1 })).toEqual({ ok: true, request: null });
  });
});

describe("AS-134 redosljed podataka", () => {
  it("test_AS_134_resolved_request_is_not_revived_by_older_open_response", () => {
    const seen: SeenRanks = new Map();
    noteRequest(seen, mkReq(R1));
    noteResolved(seen, R1);
    expect(noteRequest(seen, mkReq(R1))).toBe(false);
    expect(mergeFetchedRequests([], [mkReq(R1)], seen)).toEqual([]);
  });
  it("test_AS_134_open_list_keeps_current_version_for_stale_rows", () => {
    const seen: SeenRanks = new Map();
    noteRequest(seen, mkReq(R1));
    expect(mergeFetchedRequests([mkReq(R1)], [mkReq(R1), mkReq(R2)], seen).map((r) => r.id)).toEqual([R1, R2]);
  });
});

describe("AS-133 prikaz i zvuk", () => {
  it("test_AS_133_open_requests_are_marked_with_table_name_and_kind", () => {
    render(ui([], [mkReq(R1, { kind: "waiter", table_name: "Sto 7" }), mkReq(R2, { kind: "pay_card", table_name: "Terasa 2", created_at: "2026-12-20T10:01:00Z" }), mkReq(R3, { kind: "pay_cash", table_name: "Sto 9", created_at: "2026-12-20T10:02:00Z" })]));
    const cards = screen.getAllByTestId("service-request-card");
    expect(cards).toHaveLength(3);
    expect(within(cards[0]).getByTestId("request-table")).toHaveTextContent("Sto 7");
    expect(within(cards[0]).getByTestId("request-kind")).toHaveTextContent("Poziv konobara");
    expect(within(cards[1]).getByTestId("request-table")).toHaveTextContent("Terasa 2");
    expect(within(cards[1]).getByTestId("request-kind")).toHaveTextContent("Plaćanje karticom");
    expect(within(cards[2]).getByTestId("request-kind")).toHaveTextContent("Plaćanje gotovinom");
    expect(cards.map((c) => c.getAttribute("data-kind"))).toEqual(["waiter", "pay_card", "pay_cash"]);
  });
  it("test_AS_133_requests_do_not_replace_orders_and_are_not_shown_as_orders", () => {
    render(ui([mkOrder(O1)], [mkReq(R1)]));
    expect(screen.getAllByTestId("order-card")).toHaveLength(1);
    expect(screen.getAllByTestId("service-request-card")).toHaveLength(1);
    expect(screen.getByTestId("order-card").textContent).not.toContain("Poziv konobara");
  });
  it("test_AS_133_no_requests_shows_no_section", () => {
    render(ui([], []));
    expect(screen.queryByTestId("service-requests")).toBeNull();
  });
  it("test_AS_133_requests_are_not_tracked_when_provider_has_no_initial_requests", () => {
    render(ui([mkOrder(O1)], undefined));
    expect(screen.queryByTestId("service-requests")).toBeNull();
    expect(h.handlers.current?.requests).toBeUndefined();
  });
  it("test_AS_133_request_found_on_open_is_silent_new_one_beeps_exactly_once_with_its_kind", async () => {
    render(ui([], [mkReq(R1)]));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    expect(h.plays).toEqual([]);
    h.fetchReq.mockResolvedValue(mkReq(R2, { kind: "pay_card", created_at: "2026-12-20T10:03:00Z" }));
    await act(async () => h.handlers.current!.requests!.onChange(R2));
    await waitFor(() => expect(screen.getAllByTestId("service-request-card")).toHaveLength(2));
    expect(h.plays).toEqual(["pay_card"]);
    // isti događaj ponovo (UPDATE, ponovno učitavanje): bez novog zvuka
    await act(async () => h.handlers.current!.requests!.onChange(R2));
    h.fetchReqs.mockResolvedValue([mkReq(R1), mkReq(R2, { kind: "pay_card", created_at: "2026-12-20T10:03:00Z" })]);
    await act(async () => h.handlers.current!.onConnected());
    expect(h.plays).toEqual(["pay_card"]);
  });
  it("test_AS_133_realtime_resolved_event_removes_card_without_sound", async () => {
    render(ui([], [mkReq(R1)]));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    h.fetchReq.mockResolvedValue(mkReq(R1, { resolved_at: "2026-12-20T10:05:00Z" }));
    await act(async () => h.handlers.current!.requests!.onChange(R1));
    await waitFor(() => expect(screen.queryByTestId("service-request-card")).toBeNull());
    expect(h.plays).toEqual([]);
  });
  it("test_AS_133_older_open_list_does_not_revive_request_resolved_by_event", async () => {
    render(ui([], [mkReq(R1)]));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    h.fetchReq.mockResolvedValue(mkReq(R1, { resolved_at: "2026-12-20T10:05:00Z" }));
    await act(async () => h.handlers.current!.requests!.onChange(R1));
    h.fetchReqs.mockResolvedValue([mkReq(R1)]);
    await act(async () => h.handlers.current!.onConnected());
    expect(screen.queryByTestId("service-request-card")).toBeNull();
  });
});

describe("AS-134 dugme Riješeno", () => {
  it("test_AS_134_resolve_button_removes_card_and_shows_success", async () => {
    h.resolve.mockResolvedValue({ ok: true, request: mkReq(R1, { resolved_at: "2026-12-20T10:05:00Z" }) });
    render(ui([], [mkReq(R1)]));
    fireEvent.click(screen.getByTestId("request-resolve"));
    await waitFor(() => expect(h.resolve).toHaveBeenCalledWith(R1));
    await waitFor(() => expect(screen.queryByTestId("service-request-card")).toBeNull());
    expect(h.toastOk).toHaveBeenCalledWith("Označeno kao riješeno.");
    expect(h.toastErr).not.toHaveBeenCalled();
  });
  it("test_AS_134_double_click_sends_one_request", async () => {
    let done!: (v: unknown) => void;
    h.resolve.mockReturnValue(new Promise((r) => (done = r)));
    render(ui([], [mkReq(R1)]));
    const b = screen.getByTestId("request-resolve");
    fireEvent.click(b);
    fireEvent.click(b);
    expect(b).toBeDisabled();
    expect(h.resolve).toHaveBeenCalledTimes(1);
    await act(async () => done({ ok: true, request: null }));
  });
  it("test_AS_134_other_staff_was_faster_gives_clear_message_not_error", async () => {
    h.resolve.mockResolvedValue({ ok: false, error: "already_resolved" });
    h.fetchReqs.mockResolvedValue([]);
    render(ui([], [mkReq(R1)]));
    fireEvent.click(screen.getByTestId("request-resolve"));
    await waitFor(() => expect(h.toastInfo).toHaveBeenCalledWith("Ovo je već riješio neko drugi."));
    expect(h.toastErr).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByTestId("service-request-card")).toBeNull());
  });
  it("test_AS_134_failure_keeps_card_and_allows_retry_for_forbidden_and_network", async () => {
    h.resolve.mockResolvedValueOnce({ ok: false, error: "forbidden" }).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ ok: true, request: null });
    render(ui([], [mkReq(R1)]));
    fireEvent.click(screen.getByTestId("request-resolve"));
    await waitFor(() => expect(h.toastErr).toHaveBeenLastCalledWith("Nemaš dozvolu za ovu radnju."));
    expect(screen.getByTestId("service-request-card")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("request-resolve")).not.toBeDisabled());
    fireEvent.click(screen.getByTestId("request-resolve"));
    await waitFor(() => expect(h.toastErr).toHaveBeenLastCalledWith("Nema veze sa serverom. Pokušaj ponovo."));
    expect(screen.getByTestId("service-request-card")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("request-resolve")).not.toBeDisabled());
    h.fetchReqs.mockResolvedValue([]);
    fireEvent.click(screen.getByTestId("request-resolve"));
    await waitFor(() => expect(screen.queryByTestId("service-request-card")).toBeNull());
  });
});

describe("regresija F057 (AS-130, AS-132)", () => {
  it("test_AS_130_card_vanishing_during_own_reject_shows_only_success_message", async () => {
    let done!: (v: unknown) => void;
    h.reject.mockReturnValue(new Promise((r) => (done = r)));
    render(ui([mkOrder(O1)], undefined));
    fireEvent.click(screen.getByTestId("order-reject"));
    fireEvent.change(await screen.findByTestId("reject-reason"), { target: { value: "Nema" } });
    fireEvent.click(screen.getByTestId("reject-confirm"));
    await waitFor(() => expect(h.reject).toHaveBeenCalled());
    // Realtime stiže prije odgovora akcije: kartica nestaje dok je zahtjev u toku
    h.fetchOne.mockResolvedValue(mkOrder(O1, { status: "rejected" }));
    await act(async () => h.handlers.current!.onChange(O1));
    await waitFor(() => expect(screen.queryByTestId("order-card")).toBeNull());
    await act(async () => done({ ok: true, order: mkOrder(O1, { status: "rejected" }) }));
    await waitFor(() => expect(h.toastOk).toHaveBeenCalledWith("Porudžbina je odbijena."));
    expect(h.toastErr).not.toHaveBeenCalled();
  });
  it("test_AS_130_card_vanishing_without_own_action_still_explains_someone_else_handled_it", async () => {
    render(ui([mkOrder(O1)], undefined));
    fireEvent.click(screen.getByTestId("order-reject"));
    await screen.findByTestId("reject-dialog");
    h.fetchOne.mockResolvedValue(mkOrder(O1, { status: "accepted" }));
    h.fetchOne.mockResolvedValue(mkOrder(O1, { status: "served" }));
    await act(async () => h.handlers.current!.onChange(O1));
    await waitFor(() => expect(h.toastErr).toHaveBeenCalledWith("Ovu porudžbinu je već obradio neko drugi."));
  });

  it("test_AS_132_order_missing_once_is_revived_by_list_that_started_later", () => {
    const seen: SeenRanks = new Map();
    const soft: SoftGone = new Map();
    const o = mkOrder(O1, { status: "accepted" });
    noteOrder(seen, o);
    noteMissing(seen, soft, O1, 3); // tri učitavanja su već počela kad je stigao null
    // učitavanje koje je počelo ranije (3) ne smije je oživjeti
    expect(mergeFetched([], [o], seen, { soft, startedSeq: 3 })).toEqual([]);
    // učitavanje koje je počelo poslije (4) mora
    expect(mergeFetched([], [o], seen, { soft, startedSeq: 4 })).toEqual([o]);
    expect(soft.has(O1)).toBe(false);
  });
  it("test_AS_132_provider_returns_order_after_null_when_next_full_load_contains_it", async () => {
    const o = mkOrder(O1, { status: "accepted" });
    render(ui([o], undefined));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    h.fetchOne.mockResolvedValue(null);
    await act(async () => h.handlers.current!.onChange(O1));
    await waitFor(() => expect(screen.queryByTestId("order-card")).toBeNull());
    h.fetchAll.mockResolvedValue([o]);
    await act(async () => h.handlers.current!.onConnected());
    await waitFor(() => expect(screen.getByTestId("order-card")).toBeInTheDocument());
  });
  it("test_AS_132_real_delete_stays_permanent", async () => {
    const o = mkOrder(O1, { status: "accepted" });
    render(ui([o], undefined));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    await act(async () => h.handlers.current!.onDelete(O1));
    h.fetchAll.mockResolvedValue([o]);
    await act(async () => h.handlers.current!.onConnected());
    expect(screen.queryByTestId("order-card")).toBeNull();
  });
});

describe("AS-133 provider: rubni slučajevi zahtjeva", () => {
  it("test_AS_133_failed_initial_request_load_recovers_on_connect_and_stays_silent_for_existing", async () => {
    h.fetchReqs.mockRejectedValueOnce(new Error("pad pri prvom pokušaju")).mockResolvedValue([mkReq(R1)]);
    render(ui([], null));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    await waitFor(() => expect(h.fetchReqs).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId("service-request-card")).toBeNull();
    await act(async () => h.handlers.current!.onConnected());
    await waitFor(() => expect(screen.getAllByTestId("service-request-card")).toHaveLength(1));
    expect(h.plays).toEqual([]); // zatečeni (tek učitani) ne sviraju
  });
  it("test_AS_133_failed_single_read_triggers_reload_and_missing_request_is_removed", async () => {
    render(ui([], [mkReq(R1), mkReq(R2, { created_at: "2026-12-20T10:01:00Z" })]));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    h.fetchReq.mockRejectedValueOnce(new Error("net"));
    h.fetchReqs.mockResolvedValue([mkReq(R1), mkReq(R2, { created_at: "2026-12-20T10:01:00Z" })]);
    await act(async () => h.handlers.current!.requests!.onChange(R1));
    await waitFor(() => expect(h.fetchReqs).toHaveBeenCalled());
    h.fetchReq.mockResolvedValue(null);
    await act(async () => h.handlers.current!.requests!.onChange(R2));
    await waitFor(() => expect(screen.getAllByTestId("service-request-card")).toHaveLength(1));
  });
  it("test_AS_133_deleted_request_disappears_and_stays_gone", async () => {
    render(ui([], [mkReq(R1)]));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    await act(async () => h.handlers.current!.requests!.onDelete(R1));
    expect(screen.queryByTestId("service-request-card")).toBeNull();
    h.fetchReqs.mockResolvedValue([mkReq(R1)]);
    await act(async () => h.handlers.current!.onConnected());
    expect(screen.queryByTestId("service-request-card")).toBeNull();
  });
  it("test_AS_133_older_open_response_of_request_resolved_by_own_click_is_ignored", async () => {
    h.resolve.mockResolvedValue({ ok: true, request: mkReq(R1, { resolved_at: "2026-12-20T10:05:00Z" }) });
    render(ui([], [mkReq(R1)]));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    fireEvent.click(screen.getByTestId("request-resolve"));
    await waitFor(() => expect(screen.queryByTestId("service-request-card")).toBeNull());
    h.fetchReq.mockResolvedValue(mkReq(R1)); // zakašnjeli odgovor sa otvorenim stanjem
    await act(async () => h.handlers.current!.requests!.onChange(R1));
    expect(screen.queryByTestId("service-request-card")).toBeNull();
  });
  it("test_AS_133_table_without_name_shows_placeholder_and_unknown_error_key_is_generic", async () => {
    h.resolve.mockResolvedValue({ ok: false, error: "generic" });
    render(ui([], [mkReq(R1, { table_name: null })]));
    expect(screen.getByTestId("request-table")).toHaveTextContent("Bez stola");
    fireEvent.click(screen.getByTestId("request-resolve"));
    await waitFor(() => expect(h.toastErr).toHaveBeenCalledWith("Nešto je pošlo naopako. Pokušaj ponovo."));
  });
  it("test_AS_133_not_found_on_resolve_informs_and_reloads", async () => {
    h.resolve.mockResolvedValue({ ok: false, error: "not_found" });
    render(ui([], [mkReq(R1)]));
    fireEvent.click(screen.getByTestId("request-resolve"));
    await waitFor(() => expect(h.toastInfo).toHaveBeenCalledWith("Ovaj zahtjev više ne postoji ili ga je već riješio neko drugi."));
    await waitFor(() => expect(h.fetchReqs).toHaveBeenCalled());
  });
});
