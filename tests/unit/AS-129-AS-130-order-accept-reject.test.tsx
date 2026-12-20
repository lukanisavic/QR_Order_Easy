import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";
import { acceptOrder, mapRpcError, reasonError, rejectOrder, type OrderActionDeps } from "@/lib/staff/order-actions";
import type { StaffOrder } from "@/lib/staff/orders";

const h = vi.hoisted(() => ({
  accept: vi.fn(),
  reject: vi.fn(),
  fetchAll: vi.fn(),
  toastOk: vi.fn(),
  toastErr: vi.fn(),
  captureException: vi.fn(),
}));
vi.mock("@sentry/nextjs", () => ({ captureException: h.captureException }));
vi.mock("sonner", () => ({ toast: { success: h.toastOk, error: h.toastErr } }));
vi.mock("@/app/osoblje/actions", () => ({ acceptOrderAction: h.accept, rejectOrderAction: h.reject }));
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
  return { ...real, subscribeToVenueOrders: () => ({ unsubscribe: () => {} }) };
});
vi.mock("@/lib/staff/orders-query", () => ({ fetchActiveOrders: h.fetchAll, fetchOrderById: vi.fn() }));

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
  status: "pending",
  note: null,
  created_at: "2026-12-20T10:00:00Z",
  items: [{ id: `${id}-i`, name_snapshot: "Espresso", quantity: 1, price_snapshot: 1.5, note: null }],
  ...over,
});

describe("logika prihvatanja i odbijanja (server)", () => {
  const base = (over: Partial<OrderActionDeps> = {}): OrderActionDeps & { setStatus: ReturnType<typeof vi.fn> } => ({
    actor: async () => ({ venueId: "v1" }),
    setStatus: vi.fn(async () => ({ data: { ok: true, status: "accepted" }, error: null })),
    fetchOrder: async () => mk(ID1, { status: "accepted" }),
    ...over,
  }) as never;

  it("test_AS_129_accept_calls_status_change_to_accepted_and_returns_fresh_order", async () => {
    const d = base();
    const r = await acceptOrder(d, ID1);
    expect(d.setStatus).toHaveBeenCalledWith(ID1, "accepted", null);
    expect(r).toEqual({ ok: true, order: expect.objectContaining({ status: "accepted" }) });
  });

  it("test_AS_129_accept_is_forbidden_without_staff_session_and_changes_nothing", async () => {
    const d = base({ actor: async () => null });
    expect(await acceptOrder(d, ID1)).toEqual({ ok: false, error: "forbidden" });
    expect(d.setStatus).not.toHaveBeenCalled();
  });

  it("test_AS_129_accept_rejects_malformed_id_without_calling_database", async () => {
    const d = base();
    expect(await acceptOrder(d, "nije-uuid")).toEqual({ ok: false, error: "invalid_input" });
    expect(await acceptOrder(d, undefined)).toEqual({ ok: false, error: "invalid_input" });
    expect(d.setStatus).not.toHaveBeenCalled();
  });

  it("test_AS_129_already_handled_order_maps_to_invalid_transition_and_not_found", async () => {
    for (const code of ["invalid_transition", "not_found"] as const) {
      const d = base({ setStatus: vi.fn(async () => ({ data: { ok: false, error: code }, error: null })) as never });
      expect(await acceptOrder(d, ID1)).toEqual({ ok: false, error: code });
    }
    expect(mapRpcError("nesto_novo")).toBe("generic");
    expect(mapRpcError(undefined)).toBe("generic");
  });

  it("test_AS_129_transport_error_or_odd_reply_is_generic_and_refetch_failure_still_succeeds", async () => {
    const err = base({ setStatus: vi.fn(async () => ({ data: null, error: new Error("x") })) as never });
    expect(await acceptOrder(err, ID1)).toEqual({ ok: false, error: "generic" });
    const odd = base({ setStatus: vi.fn(async () => ({ data: null, error: null })) as never });
    expect(await acceptOrder(odd, ID1)).toEqual({ ok: false, error: "generic" });
    const noRefetch = base({ fetchOrder: async () => { throw new Error("mreža"); } });
    expect(await acceptOrder(noRefetch, ID1)).toEqual({ ok: true, order: null });
  });

  it("test_AS_130_reject_requires_reason_and_never_calls_database_without_it", async () => {
    const d = base();
    for (const reason of ["", "   ", "\n\t"]) {
      expect(await rejectOrder(d, { orderId: ID1, reason })).toEqual({ ok: false, error: "reason_required" });
    }
    expect(await rejectOrder(d, { orderId: ID1, reason: "x".repeat(301) })).toEqual({ ok: false, error: "reason_too_long" });
    expect(await rejectOrder(d, { orderId: "bad", reason: "Nema ga" })).toEqual({ ok: false, error: "invalid_input" });
    expect(await rejectOrder(d, { orderId: ID1 })).toEqual({ ok: false, error: "invalid_input" });
    expect(d.setStatus).not.toHaveBeenCalled();
  });

  it("test_AS_130_reject_sends_trimmed_reason_and_accepts_exactly_300_chars", async () => {
    const d = base();
    await rejectOrder(d, { orderId: ID1, reason: "  Nema više  " });
    expect(d.setStatus).toHaveBeenLastCalledWith(ID1, "rejected", "Nema više");
    await rejectOrder(d, { orderId: ID1, reason: "x".repeat(300) });
    expect(d.setStatus).toHaveBeenLastCalledWith(ID1, "rejected", "x".repeat(300));
  });

  it("test_AS_130_reject_forbidden_without_session", async () => {
    const d = base({ actor: async () => null });
    expect(await rejectOrder(d, { orderId: ID1, reason: "Razlog" })).toEqual({ ok: false, error: "forbidden" });
    expect(d.setStatus).not.toHaveBeenCalled();
  });

  it("test_AS_130_reasonError_matches_server_rules", () => {
    expect(reasonError("")).toBe("reason_required");
    expect(reasonError("  ")).toBe("reason_required");
    expect(reasonError("x".repeat(301))).toBe("reason_too_long");
    expect(reasonError("Razlog")).toBeNull();
  });
});

const ui = (initial: StaffOrder[], locale: "sr" | "en" = "sr") => (
  <NextIntlClientProvider locale={locale} messages={locale === "sr" ? sr : en}>
    <StaffOrdersProvider venueId="v1" initialOrders={initial}>
      <OrderBoard />
    </StaffOrdersProvider>
  </NextIntlClientProvider>
);

describe("dugmad na kartici", () => {
  beforeEach(() => {
    for (const f of Object.values(h)) f.mockReset();
    h.fetchAll.mockResolvedValue([]);
  });
  afterEach(cleanup);

  it("test_AS_129_pending_card_shows_buttons_other_statuses_do_not", () => {
    render(ui([mk(ID1), mk(ID2, { status: "accepted", created_at: "2026-12-20T10:01:00Z" })]));
    const cards = screen.getAllByTestId("order-card");
    expect(within(cards[0]).getByTestId("order-accept")).toHaveTextContent("Prihvati");
    expect(within(cards[0]).getByTestId("order-reject")).toHaveTextContent("Odbij");
    expect(within(cards[1]).queryByTestId("order-actions")).toBeNull();
  });

  it("test_AS_129_accept_updates_card_immediately_and_double_click_sends_once", async () => {
    let release: (v: unknown) => void = () => {};
    h.accept.mockImplementation(() => new Promise((res) => (release = res)));
    render(ui([mk(ID1)]));
    const btn = screen.getByTestId("order-accept");
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(h.accept).toHaveBeenCalledTimes(1);
    expect(h.accept).toHaveBeenCalledWith(ID1);
    await waitFor(() => expect(screen.getByTestId("order-accept")).toBeDisabled());
    expect(screen.getByTestId("order-reject")).toBeDisabled();
    await act(async () => release({ ok: true, order: mk(ID1, { status: "accepted" }) }));
    await waitFor(() => expect(screen.getByTestId("order-status")).toHaveTextContent("Prihvaćeno"));
    expect(screen.queryByTestId("order-actions")).toBeNull();
    expect(h.toastOk).toHaveBeenCalledWith("Porudžbina je prihvaćena.");
    expect(h.accept).toHaveBeenCalledTimes(1);
  });

  it("test_AS_129_already_handled_by_someone_else_shows_clear_message_and_refreshes", async () => {
    h.accept.mockResolvedValue({ ok: false, error: "invalid_transition" });
    h.fetchAll.mockResolvedValue([mk(ID1, { status: "accepted" })]);
    render(ui([mk(ID1)]));
    fireEvent.click(screen.getByTestId("order-accept"));
    await waitFor(() => expect(h.toastErr).toHaveBeenCalledWith("Ovu porudžbinu je već obradio neko drugi."));
    await waitFor(() => expect(h.fetchAll).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByTestId("order-status")).toHaveTextContent("Prihvaćeno"));
  });

  it("test_AS_129_forbidden_and_network_errors_show_message_and_buttons_work_again", async () => {
    h.accept.mockResolvedValueOnce({ ok: false, error: "forbidden" }).mockRejectedValueOnce(new Error("offline"));
    render(ui([mk(ID1)], "en"));
    fireEvent.click(screen.getByTestId("order-accept"));
    await waitFor(() => expect(h.toastErr).toHaveBeenCalledWith("You are not allowed to do this."));
    await waitFor(() => expect(screen.getByTestId("order-accept")).not.toBeDisabled());
    fireEvent.click(screen.getByTestId("order-accept"));
    await waitFor(() => expect(h.toastErr).toHaveBeenCalledWith("No connection to the server. Please try again."));
    expect(h.captureException).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByTestId("order-accept")).not.toBeDisabled());
    expect(screen.getByTestId("order-status")).toHaveTextContent("Pending");
  });

  it("test_AS_130_reject_needs_reason_confirm_disabled_until_typed", async () => {
    render(ui([mk(ID1)]));
    fireEvent.click(screen.getByTestId("order-reject"));
    const confirm = await screen.findByTestId("reject-confirm");
    expect(confirm).toBeDisabled();
    const field = screen.getByLabelText("Razlog odbijanja");
    fireEvent.change(field, { target: { value: "   " } });
    expect(confirm).toBeDisabled();
    fireEvent.change(field, { target: { value: "Nema više" } });
    expect(confirm).not.toBeDisabled();
    expect(h.reject).not.toHaveBeenCalled();
  });

  it("test_AS_130_reject_sends_reason_removes_card_and_closes_dialog", async () => {
    h.reject.mockResolvedValue({ ok: true, order: mk(ID1, { status: "rejected" }) });
    render(ui([mk(ID1)]));
    fireEvent.click(screen.getByTestId("order-reject"));
    fireEvent.change(await screen.findByLabelText("Razlog odbijanja"), { target: { value: "Nema više" } });
    fireEvent.click(screen.getByTestId("reject-confirm"));
    await waitFor(() => expect(h.reject).toHaveBeenCalledWith(ID1, "Nema više"));
    await waitFor(() => expect(screen.queryByTestId("order-card")).toBeNull());
    expect(h.toastOk).toHaveBeenCalledWith("Porudžbina je odbijena.");
    expect(screen.queryByTestId("reject-dialog")).toBeNull();
  });

  it("test_AS_130_network_failure_keeps_typed_reason_and_retry_works", async () => {
    h.reject.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ ok: true, order: mk(ID1, { status: "rejected" }) });
    render(ui([mk(ID1)]));
    fireEvent.click(screen.getByTestId("order-reject"));
    fireEvent.change(await screen.findByLabelText("Razlog odbijanja"), { target: { value: "Zatvaramo" } });
    fireEvent.click(screen.getByTestId("reject-confirm"));
    await waitFor(() => expect(h.toastErr).toHaveBeenCalledWith("Nema veze sa serverom. Pokušaj ponovo."));
    await waitFor(() => expect(screen.getByTestId("reject-confirm")).not.toBeDisabled());
    expect(screen.getByLabelText("Razlog odbijanja")).toHaveValue("Zatvaramo");
    fireEvent.click(screen.getByTestId("reject-confirm"));
    await waitFor(() => expect(h.reject).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByTestId("order-card")).toBeNull());
  });

  it("test_AS_130_server_reason_error_is_shown_next_to_field_and_dialog_stays_open", async () => {
    h.reject.mockResolvedValue({ ok: false, error: "reason_too_long" });
    render(ui([mk(ID1)]));
    fireEvent.click(screen.getByTestId("order-reject"));
    fireEvent.change(await screen.findByLabelText("Razlog odbijanja"), { target: { value: "x" } });
    fireEvent.click(screen.getByTestId("reject-confirm"));
    expect(await screen.findByTestId("reject-error")).toHaveTextContent("Razlog je predug");
    expect(screen.getByTestId("reject-dialog")).toBeInTheDocument();
  });

  it("test_AS_130_already_handled_on_reject_closes_dialog_and_refreshes", async () => {
    h.reject.mockResolvedValue({ ok: false, error: "not_found" });
    h.fetchAll.mockResolvedValue([]);
    render(ui([mk(ID1)]));
    fireEvent.click(screen.getByTestId("order-reject"));
    fireEvent.change(await screen.findByLabelText("Razlog odbijanja"), { target: { value: "Razlog" } });
    fireEvent.click(screen.getByTestId("reject-confirm"));
    await waitFor(() => expect(h.toastErr).toHaveBeenCalledWith(expect.stringContaining("već obradio neko drugi")));
    await waitFor(() => expect(screen.queryByTestId("order-card")).toBeNull());
  });
});
