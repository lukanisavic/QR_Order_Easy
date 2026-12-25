// F168 (M6 scrutiny FU-B, FU-C, FU-E): pozivi sviraju i dok su porudžbine u grešci, stanje Realtime veze pri
// ponovnoj pretplati / odjavi / predugom „spaja se“, jačina 0 kao poseban status, prijava activate()=false.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import type { StaffRequest } from "@/lib/staff/requests";

type Handlers = {
  onChange: (id: string) => void;
  onDelete: (id: string) => void;
  onConnected: () => void;
  onState: (s: "connected" | "disconnected") => void;
  requests?: { onChange: (id: string) => void; onDelete: (id: string) => void };
};
type AuthCb = (event: string, session: { access_token: string } | null) => void;
const h = vi.hoisted(() => ({
  session: { access_token: "tok" } as { access_token: string } | null,
  handlers: { current: null as Handlers | null },
  subscribes: 0,
  authCb: { current: null as AuthCb | null },
  fetchAll: vi.fn(),
  fetchReqs: vi.fn(),
  fetchReq: vi.fn(),
  plays: [] as (string | undefined)[],
  activateResult: { value: true },
  captureMessage: vi.fn(),
}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn(), captureMessage: h.captureMessage }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: h.session } }),
      onAuthStateChange: (cb: AuthCb) => {
        h.authCb.current = cb;
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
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
      h.subscribes += 1;
      return { unsubscribe: () => {} };
    },
  };
});
vi.mock("@/lib/staff/orders-query", () => ({ fetchActiveOrders: h.fetchAll, fetchOrderById: vi.fn() }));
vi.mock("@/lib/staff/requests-query", () => ({ fetchOpenRequests: h.fetchReqs, fetchRequestById: h.fetchReq }));
vi.mock("@/app/osoblje/actions", () => ({ acceptOrderAction: vi.fn(), rejectOrderAction: vi.fn(), advanceOrderAction: vi.fn(), resolveRequestAction: vi.fn() }));
vi.mock("@/lib/sound/engine", async (orig) => {
  const real = await orig<typeof import("@/lib/sound/engine")>();
  return {
    ...real,
    createBrowserSoundEngine: () => ({
      isActive: () => true,
      activate: async () => h.activateResult.value,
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

import { SOUND_SETTINGS_KEY } from "@/lib/sound/settings";
import { OrderBoard } from "@/components/staff/order-board";
import { SoundControl } from "@/components/staff/sound-control";
import { CONNECTING_TIMEOUT_MS, RealtimeMarker, StaffOrdersProvider } from "@/components/staff/staff-orders-provider";

const R1 = "11111111-1111-4111-8111-111111111111";
const R2 = "22222222-2222-4222-8222-222222222222";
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
const ui = (venueId = "v1", orders: null | [] = [], requests: StaffRequest[] | null | undefined = undefined) => (
  <NextIntlClientProvider locale="sr" messages={sr}>
    <StaffOrdersProvider venueId={venueId} initialOrders={orders} initialRequests={requests}>
      <RealtimeMarker />
      <SoundControl />
      <OrderBoard />
    </StaffOrdersProvider>
  </NextIntlClientProvider>
);
const state = () => screen.getByTestId("realtime-state").getAttribute("data-realtime");

beforeEach(() => {
  vi.clearAllMocks();
  h.session = { access_token: "tok" };
  h.handlers.current = null;
  h.authCb.current = null;
  h.subscribes = 0;
  h.plays.length = 0;
  h.activateResult.value = true;
  h.fetchAll.mockResolvedValue([]);
  h.fetchReqs.mockResolvedValue([]);
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("FU-B: pozivi i dok su porudžbine u grešci", () => {
  it("test_AS_133_realtime_call_plays_its_kind_once_while_orders_are_in_error", async () => {
    render(ui("v1", null, [mkReq(R1)]));
    expect(screen.getByTestId("orders-error")).toBeInTheDocument(); // porudžbine nisu učitane
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    expect(h.plays).toEqual([]); // zatečeni poziv ne svira
    h.fetchReq.mockResolvedValue(mkReq(R2, { kind: "pay_cash", table_name: "Sto 9", created_at: "2026-12-20T10:03:00Z" }));
    await act(async () => h.handlers.current!.requests!.onChange(R2));
    await waitFor(() => expect(screen.getAllByTestId("service-request-card")).toHaveLength(2));
    expect(h.plays).toEqual(["pay_cash"]);
    expect(screen.getByTestId("orders-error")).toBeInTheDocument(); // i dalje u grešci
    await act(async () => h.handlers.current!.requests!.onChange(R2)); // isti događaj ponovo
    expect(h.plays).toEqual(["pay_cash"]);
  });

  it("test_AS_133_call_list_inside_order_board_shows_table_name_and_kind", () => {
    render(ui("v1", [], [mkReq(R1, { table_name: "Terasa 2", kind: "pay_card" })]));
    const board = screen.getByTestId("order-board");
    const card = within(board).getByTestId("service-request-card");
    expect(within(card).getByTestId("request-table")).toHaveTextContent("Terasa 2");
    expect(within(card).getByTestId("request-kind")).toHaveTextContent("Plaćanje karticom");
  });

  it("test_AS_133_failed_call_load_is_shown_on_orders_tab_with_retry", async () => {
    h.fetchReqs.mockRejectedValueOnce(new Error("pad")).mockResolvedValue([mkReq(R1)]);
    render(ui("v1", [], null));
    const err = await screen.findByTestId("requests-error");
    expect(err).toHaveTextContent("Pozivi se nisu učitali");
    expect(screen.queryByTestId("service-request-card")).toBeNull();
    fireEvent.click(within(err).getByRole("button"));
    await waitFor(() => expect(screen.getAllByTestId("service-request-card")).toHaveLength(1));
    expect(screen.queryByTestId("requests-error")).toBeNull();
  });
});

describe("FU-C: stanje Realtime veze", () => {
  it("test_AS_122_resubscribe_resets_state_to_connecting", async () => {
    const { rerender } = render(ui("v1"));
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    await act(async () => h.handlers.current!.onState("connected"));
    expect(state()).toBe("connected");
    const before = h.subscribes;
    rerender(ui("v2")); // drugi lokal = nova pretplata
    await waitFor(() => expect(h.subscribes).toBe(before + 1));
    expect(state()).toBe("connecting"); // ne nasljeđuje staro „connected“
    expect(screen.queryByTestId("connection-lost")).toBeNull();
  });

  it("test_AS_122_sign_out_shows_connection_lost_and_sign_in_restores_channel_state", async () => {
    render(ui());
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    await act(async () => h.handlers.current!.onState("connected"));
    expect(state()).toBe("connected");
    await act(async () => h.authCb.current!("SIGNED_OUT", null));
    expect(state()).toBe("disconnected");
    expect(screen.getByTestId("connection-lost")).toBeInTheDocument();
    await act(async () => h.handlers.current!.onState("connected")); // kanal bez tokena ne dobija događaje
    expect(state()).toBe("disconnected");
    const before = h.subscribes;
    await act(async () => h.authCb.current!("SIGNED_IN", { access_token: "novi" }));
    // F205: poslije odjave se pretplata pravi iznova; „connected“ tek kad novi kanal to javi
    await waitFor(() => expect(h.subscribes).toBe(before + 1));
    expect(state()).toBe("disconnected");
    await act(async () => h.handlers.current!.onState("connected"));
    expect(state()).toBe("connected");
    expect(screen.queryByTestId("connection-lost")).toBeNull();
  });

  it("test_AS_122_expired_session_on_token_refresh_shows_connection_lost", async () => {
    render(ui());
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    await act(async () => h.handlers.current!.onState("connected"));
    await act(async () => h.authCb.current!("TOKEN_REFRESHED", null));
    expect(state()).toBe("disconnected");
    expect(screen.getByTestId("connection-lost")).toBeInTheDocument();
  });

  it("test_AS_122_connecting_longer_than_timeout_becomes_connection_lost_warning", async () => {
    vi.useFakeTimers();
    await act(async () => void render(ui()));
    await act(async () => void (await vi.advanceTimersByTimeAsync(CONNECTING_TIMEOUT_MS - 1_000)));
    expect(state()).toBe("connecting");
    expect(screen.queryByTestId("connection-lost")).toBeNull();
    await act(async () => void (await vi.advanceTimersByTimeAsync(2_000)));
    expect(state()).toBe("disconnected");
    expect(screen.getByTestId("connection-lost")).toBeInTheDocument();
    await act(async () => h.handlers.current!.onState("connected")); // kad se veza ipak uspostavi, upozorenje nestaje
    expect(state()).toBe("connected");
    expect(screen.queryByTestId("connection-lost")).toBeNull();
  });
});

describe("FU-E: zvuk", () => {
  it("test_AS_127_volume_zero_is_distinct_silent_status_not_on", async () => {
    localStorage.setItem(SOUND_SETTINGS_KEY, JSON.stringify({ muted: false, volume: 0 }));
    render(ui());
    await waitFor(() => expect(screen.getByTestId("sound-status")).toHaveAttribute("data-sound", "silent"));
    expect(screen.getByTestId("sound-volume-zero")).toBeInTheDocument();
    fireEvent.change(screen.getByTestId("sound-volume"), { target: { value: "50" } });
    await waitFor(() => expect(screen.getByTestId("sound-status")).toHaveAttribute("data-sound", "on"));
    expect(screen.queryByTestId("sound-volume-zero")).toBeNull();
  });

  it("test_AS_128_activate_returning_false_is_reported_to_sentry", async () => {
    h.activateResult.value = false;
    render(ui());
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    fireEvent.click(screen.getByTestId("sound-mute")); // isključi
    fireEvent.click(await screen.findByTestId("sound-unmute")); // uključi: poziva activate()
    await waitFor(() => expect(h.captureMessage).toHaveBeenCalledWith(expect.stringContaining("activate"), "warning"));
  });

  it("test_AS_128_activate_returning_true_is_not_reported", async () => {
    render(ui());
    fireEvent.click(screen.getByTestId("sound-mute"));
    fireEvent.click(await screen.findByTestId("sound-unmute"));
    await act(async () => {});
    expect(h.captureMessage).not.toHaveBeenCalled();
  });
});
