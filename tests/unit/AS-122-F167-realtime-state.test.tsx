// F167 (M6 FU-4 a): stanje veze počinje kao „spaja se“ (nikad lažno „connected“), bez sesije se vidi upozorenje,
// a e2e čeka data-realtime umjesto fiksne pauze.
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

type Handlers = { onConnected: () => void; onState: (s: "connected" | "disconnected") => void };
const h = vi.hoisted(() => ({
  session: { access_token: "tok" } as { access_token: string } | null,
  handlers: { current: null as Handlers | null },
}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: h.session } }),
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
vi.mock("@/lib/staff/orders-query", () => ({ fetchActiveOrders: vi.fn(async () => []), fetchOrderById: vi.fn() }));
vi.mock("@/app/osoblje/actions", () => ({ acceptOrderAction: vi.fn(), rejectOrderAction: vi.fn(), advanceOrderAction: vi.fn() }));

import { OrderBoard } from "@/components/staff/order-board";
import { RealtimeMarker, StaffOrdersProvider } from "@/components/staff/staff-orders-provider";

const ui = () => (
  <NextIntlClientProvider locale="sr" messages={sr}>
    <StaffOrdersProvider venueId="v1" initialOrders={[]}>
      <RealtimeMarker />
      <OrderBoard />
    </StaffOrdersProvider>
  </NextIntlClientProvider>
);
const state = () => screen.getByTestId("realtime-state").getAttribute("data-realtime");

beforeEach(() => {
  h.session = { access_token: "tok" };
  h.handlers.current = null;
});
afterEach(() => cleanup());

describe("F167 stanje Realtime veze", () => {
  it("test_AS_122_state_is_connecting_until_first_subscribed_never_falsely_connected", async () => {
    render(ui());
    expect(state()).toBe("connecting");
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    expect(state()).toBe("connecting");
    expect(screen.queryByTestId("connection-lost")).toBeNull(); // „spaja se“ nije prekid veze
    await act(async () => h.handlers.current!.onState("connected"));
    expect(state()).toBe("connected");
  });

  it("test_AS_122_lost_channel_shows_warning_and_resubscribe_clears_it", async () => {
    render(ui());
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    await act(async () => h.handlers.current!.onState("connected"));
    await act(async () => h.handlers.current!.onState("disconnected"));
    expect(state()).toBe("disconnected");
    expect(screen.getByTestId("connection-lost")).toBeInTheDocument();
    await act(async () => h.handlers.current!.onState("connected"));
    expect(state()).toBe("connected");
    expect(screen.queryByTestId("connection-lost")).toBeNull();
  });

  it("test_AS_122_without_session_warning_is_shown_and_subscribed_does_not_hide_it", async () => {
    h.session = null;
    render(ui());
    await waitFor(() => expect(screen.getByTestId("connection-lost")).toBeInTheDocument());
    expect(state()).toBe("disconnected");
    await waitFor(() => expect(h.handlers.current).not.toBeNull());
    await act(async () => h.handlers.current!.onState("connected")); // kanal bez tokena ne dobija događaje
    expect(state()).toBe("disconnected");
    expect(screen.getByTestId("connection-lost")).toBeInTheDocument();
  });
});
