// F205 (M9 scrutiny 2. prolaz FU-D): zatvoren ili trajno neispravan kanal se uklanja i pravi iznova, a poslije
// ponovne prijave se pretplata obnavlja i lista učitava. Koristi se pravi subscribeToVenueOrders; lažan je samo klijent.
import { act, cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import type { StaffOrder } from "@/lib/staff/orders";

type Channel = {
  topic: string;
  params: unknown;
  status: (s: string) => void;
  removed: boolean;
  on: () => Channel;
  subscribe: (cb: (s: string) => void) => Channel;
};
type AuthCb = (event: string, session: { access_token: string } | null) => void;
const h = vi.hoisted(() => ({
  channels: [] as unknown[],
  session: { access_token: "tok" } as { access_token: string } | null,
  authCb: null as unknown,
  fetchAll: vi.fn(),
}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => {
    const all = h.channels as Channel[];
    return {
      auth: {
        getSession: async () => ({ data: { session: h.session } }),
        onAuthStateChange: (cb: AuthCb) => {
          h.authCb = cb;
          return { data: { subscription: { unsubscribe: () => {} } } };
        },
      },
      realtime: { setAuth: async () => {} },
      // Kao prava biblioteka: ista tema vraća postojeći kanal dok nije uklonjen, a uklanjanje javlja CLOSED.
      channel: (topic: string, params: unknown) => {
        const existing = all.find((c) => c.topic === topic && !c.removed);
        if (existing) return existing;
        const c: Channel = {
          topic,
          params,
          status: () => {},
          removed: false,
          on: () => c,
          subscribe: (cb) => ((c.status = cb), c),
        };
        all.push(c);
        return c;
      },
      removeChannel: async (c: Channel) => {
        c.removed = true;
        c.status("CLOSED");
      },
    };
  },
}));
vi.mock("@/lib/staff/orders-query", () => ({ fetchActiveOrders: h.fetchAll, fetchOrderById: vi.fn() }));

import {
  RealtimeMarker,
  RESUBSCRIBE_AFTER_ERROR_MS,
  StaffOrdersProvider,
  SUBSCRIBE_RETRY_BASE_MS,
  SUBSCRIBE_RETRY_MAX_MS,
  useStaffOrders,
} from "@/components/staff/staff-orders-provider";

const mk = (id: string): StaffOrder => ({ id, venue_id: "v1", table_id: null, table_name: "Sto 3", daily_number: 1, status: "pending", note: null, created_at: "2026-12-20T10:00:00Z", items: [] });
function Ids() {
  return <span data-testid="ids">{useStaffOrders().orders.map((o) => o.id).join(",")}</span>;
}
const ui = () => (
  <NextIntlClientProvider locale="sr" messages={sr}>
    <StaffOrdersProvider venueId="v1" initialOrders={[]}>
      <RealtimeMarker />
      <Ids />
    </StaffOrdersProvider>
  </NextIntlClientProvider>
);
const state = () => screen.getByTestId("realtime-state").getAttribute("data-realtime");
const flush = async (ms = 0) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};
const channels = () => h.channels as Channel[];
const live = () => channels().filter((c) => !c.removed);
const say = async (status: string, c = channels().at(-1)!) => {
  await act(async () => c.status(status));
};
const auth = async (event: string, session: { access_token: string } | null) => {
  await act(async () => (h.authCb as AuthCb)(event, session));
  await flush();
};
const connected = async () => {
  const r = render(ui());
  await flush();
  await say("SUBSCRIBED");
  expect(state()).toBe("connected");
  return r;
};

beforeEach(() => {
  vi.useFakeTimers();
  h.channels.length = 0;
  h.session = { access_token: "tok" };
  h.fetchAll.mockReset().mockResolvedValue([]);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("F205 ponovna pretplata", () => {
  it("test_AS_122_channel_closed_after_connected_is_replaced_and_the_list_reloaded", async () => {
    await connected();
    await say("CLOSED");
    expect(state()).toBe("disconnected");
    await flush(SUBSCRIBE_RETRY_BASE_MS);
    expect(channels()).toHaveLength(2);
    expect(live()).toEqual([channels()[1]]);
    expect(state()).toBe("disconnected"); // još nema potvrde novog kanala
    h.fetchAll.mockResolvedValue([mk("propustena")]);
    await say("SUBSCRIBED");
    await flush();
    expect(state()).toBe("connected");
    expect(screen.getByTestId("ids").textContent).toBe("propustena");
  });

  it("test_AS_122_connected_waits_for_the_server_to_confirm_database_changes", async () => {
    await connected();
    expect(channels()[0]!.params).toMatchObject({ config: { postgres_changes_options: { wait: true } } });
  });

  it("test_AS_122_channel_that_keeps_closing_is_retried_with_growing_capped_delay", async () => {
    await connected();
    for (const delay of [1, 2, 4, 8, 16, 30, 30].map((s) => s * 1000)) {
      const n = channels().length;
      await say("CLOSED");
      await flush(delay - 1);
      expect(channels()).toHaveLength(n);
      await flush(1);
      expect(channels()).toHaveLength(n + 1);
      await say("SUBSCRIBED"); // kratko spajanje ne vraća razmak na početak
    }
    expect(live()).toHaveLength(1);
  });

  it("test_AS_122_delay_starts_over_after_a_long_working_connection", async () => {
    await connected();
    await say("CLOSED");
    await flush(SUBSCRIBE_RETRY_BASE_MS);
    await say("SUBSCRIBED");
    await flush(SUBSCRIBE_RETRY_MAX_MS);
    await say("CLOSED");
    await flush(SUBSCRIBE_RETRY_BASE_MS);
    expect(channels()).toHaveLength(3);
  });

  it.each(["CHANNEL_ERROR", "TIMED_OUT"])("test_AS_122_persistent_%s_replaces_the_channel", async (status) => {
    await connected();
    await say(status);
    await flush(RESUBSCRIBE_AFTER_ERROR_MS - 1);
    await say(status); // ponovljena greška ne odlaže zamjenu
    expect(channels()).toHaveLength(1);
    await flush(1);
    expect(channels()).toHaveLength(2);
    expect(live()).toEqual([channels()[1]]);
    await say("SUBSCRIBED");
    expect(state()).toBe("connected");
  });

  it("test_AS_122_error_the_library_recovers_from_keeps_the_same_channel", async () => {
    await connected();
    await say("CHANNEL_ERROR");
    await flush(5_000);
    await say("SUBSCRIBED");
    await flush(2 * RESUBSCRIBE_AFTER_ERROR_MS);
    expect(channels()).toHaveLength(1);
    expect(state()).toBe("connected");
  });

  it("test_AS_122_sign_in_after_sign_out_makes_a_new_channel_and_reloads_the_list", async () => {
    await connected();
    await auth("SIGNED_OUT", null);
    expect(state()).toBe("disconnected");
    h.fetchAll.mockClear();
    h.fetchAll.mockResolvedValue([mk("poslije-prijave")]);
    await auth("SIGNED_IN", { access_token: "novi" });
    expect(channels()).toHaveLength(2);
    expect(live()).toEqual([channels()[1]]);
    expect(screen.getByTestId("ids").textContent).toBe("poslije-prijave");
    await say("SUBSCRIBED");
    expect(state()).toBe("connected");
  });

  it("test_AS_122_repeated_sign_in_event_without_sign_out_keeps_the_channel", async () => {
    await connected();
    await auth("SIGNED_IN", { access_token: "tok" });
    await auth("TOKEN_REFRESHED", { access_token: "tok2" });
    expect(channels()).toHaveLength(1);
    expect(state()).toBe("connected");
  });

  it("test_AS_122_unmount_stops_pending_resubscription", async () => {
    const r = await connected();
    await say("CLOSED");
    r.unmount();
    await flush(5 * SUBSCRIBE_RETRY_MAX_MS);
    expect(channels()).toHaveLength(1);
    expect(live()).toHaveLength(0);
  });
});
