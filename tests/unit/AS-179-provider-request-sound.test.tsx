import { act, cleanup, render, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import type { StaffRequest } from "@/lib/staff/requests";
import type { StaffOrder } from "@/lib/staff/orders";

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
  plays: [] as (string | undefined)[],
  handlers: { current: null as Handlers | null },
}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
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
      hasServiceSound: () => true,
      dispose: () => {},
    }),
  };
});

import { StaffOrdersProvider } from "@/components/staff/staff-orders-provider";

const mkReq = (id: string, kind: StaffRequest["kind"]): StaffRequest => ({
  id,
  venue_id: "v1",
  table_id: null,
  table_name: "Sto 7",
  kind,
  created_at: "2026-12-20T10:00:00Z",
  resolved_at: null,
});
const mkOrder = (id: string): StaffOrder => ({
  id,
  venue_id: "v1",
  table_id: null,
  table_name: "Sto 3",
  daily_number: 1,
  status: "pending",
  note: null,
  created_at: "2026-12-20T10:00:00Z",
  items: [],
});

function mount() {
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      <StaffOrdersProvider venueId="v1" initialOrders={[]} initialRequests={[]}>
        <div />
      </StaffOrdersProvider>
    </NextIntlClientProvider>,
  );
  return waitFor(() => expect(h.handlers.current?.requests).toBeTruthy());
}

beforeEach(() => {
  vi.clearAllMocks();
  h.plays.length = 0;
  h.handlers.current = null;
  h.fetchAll.mockResolvedValue([]);
  h.fetchReqs.mockResolvedValue([]);
});
afterEach(() => cleanup());

describe("AS-179 zvuk zahtjeva sa pravog Realtime puta", () => {
  it.each(["waiter", "pay_card", "pay_cash"] as const)("test_AS_179_realtime_insert_of_%s_request_plays_that_kind_never_order", async (kind) => {
    await mount();
    h.fetchReq.mockResolvedValue(mkReq("r-" + kind, kind));
    await act(async () => {
      h.handlers.current!.requests!.onChange("r-" + kind);
    });
    await waitFor(() => expect(h.plays).toEqual([kind]));
    expect(h.plays).not.toContain("order");
  });

  it("test_AS_179_realtime_new_order_plays_order_sound", async () => {
    await mount();
    h.fetchOne.mockResolvedValue(mkOrder("o-new"));
    await act(async () => {
      h.handlers.current!.onChange("o-new");
    });
    await waitFor(() => expect(h.plays).toEqual(["order"]));
  });
});
