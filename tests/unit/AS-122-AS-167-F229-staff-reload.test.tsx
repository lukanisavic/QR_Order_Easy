// F229 (M9 scrutiny nalaz 9, dodatak F226): porudžbina koja stigne tokom ponovnog učitavanja spiska ostaje vidljiva,
// a neuspjela osvježavanja na 30 s prijavljuju se jednom po prekidu.
import { act, cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import type { StaffOrder } from "@/lib/staff/orders";
import type { StaffRequest } from "@/lib/staff/requests";

const h = vi.hoisted(() => ({
  fetchAll: vi.fn(),
  fetchOne: vi.fn(),
  fetchReqs: vi.fn(),
  fetchReq: vi.fn(),
  fetchTables: vi.fn(),
  capture: vi.fn(),
  handlers: null as null | { onChange: (id: string) => void; onState: (s: "connected") => void; requests?: { onChange: (id: string) => void } },
}));
vi.mock("@sentry/nextjs", () => ({ captureException: h.capture, captureMessage: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: { getSession: async () => ({ data: { session: { access_token: "t" } }, error: null }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
    realtime: { setAuth: async () => {} },
  }),
}));
vi.mock("@/lib/realtime/orders-channel", async (orig) => ({
  ...(await orig<typeof import("@/lib/realtime/orders-channel")>()),
  subscribeToVenueOrders: (_c: unknown, _v: string, handlers: typeof h.handlers) => {
    h.handlers = handlers;
    return { unsubscribe: () => {} };
  },
}));
vi.mock("@/lib/staff/orders-query", () => ({ fetchActiveOrders: h.fetchAll, fetchOrderById: h.fetchOne }));
vi.mock("@/lib/staff/requests-query", () => ({ fetchOpenRequests: h.fetchReqs, fetchRequestById: h.fetchReq }));
vi.mock("@/lib/staff/tables-query", () => ({ fetchOverviewTables: h.fetchTables }));

import { FALLBACK_POLL_MS, StaffOrdersProvider, useStaffOrders } from "@/components/staff/staff-orders-provider";
import { TablesGrid } from "@/components/staff/tables-grid";

const mk = (id: string, n: number): StaffOrder => ({ id, venue_id: "v1", table_id: null, table_name: "Sto 3", daily_number: n, status: "pending", note: null, created_at: `2026-12-20T10:0${n}:00Z`, items: [] });
const req = (id: string): StaffRequest => ({ id, venue_id: "v1", table_id: null, table_name: "Sto 7", kind: "waiter", created_at: "2026-12-20T10:00:00Z", resolved_at: null });
const o1 = mk("o1", 1);
const o2 = mk("o2", 2);

type Reload = (silent: boolean) => Promise<void>;
const probe: { reload?: Reload } = {};
function Probe() {
  const ctx = useStaffOrders();
  useEffect(() => {
    probe.reload = ctx.reload;
  }, [ctx.reload]);
  return <span data-testid="ids">{[...ctx.orders.map((o) => o.id), ...ctx.requests.map((r) => r.id)].join(",")}</span>;
}
const flush = (ms = 0) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
async function start(children: React.ReactNode = null) {
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      <StaffOrdersProvider venueId="v1" initialOrders={[o1]} initialRequests={[]}>
        <Probe />
        {children}
      </StaffOrdersProvider>
    </NextIntlClientProvider>,
  );
  await flush();
  await act(async () => h.handlers!.onState("connected")); // inače se javlja i „realtime ne radi“
}
const ids = () => screen.getByTestId("ids").textContent;
const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};
/** Pokreće učitavanje liste koje čeka da ga test sam završi. */
async function pendingReload() {
  const answer = deferred<StaffOrder[]>();
  h.fetchAll.mockReturnValueOnce(answer.promise);
  let done!: Promise<void>;
  await act(async () => {
    done = probe.reload!(true);
  });
  return { resolve: (v: StaffOrder[]) => act(async () => (answer.resolve(v), await done)) };
}
const reports = () => h.capture.mock.calls.map((c) => (c[0] as Error).message);

beforeEach(() => {
  vi.useFakeTimers();
  for (const f of [h.fetchAll, h.fetchOne, h.fetchReqs, h.fetchReq, h.fetchTables, h.capture]) f.mockReset();
  h.fetchAll.mockResolvedValue([o1]);
  h.fetchReqs.mockResolvedValue([]);
  h.handlers = null;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("AS-122 F229 porudžbina tokom ponovnog učitavanja", () => {
  it("test_AS_122_order_arriving_during_a_list_reload_stays_visible_even_if_the_next_reload_fails", async () => {
    await start();
    const load = await pendingReload();
    h.fetchOne.mockResolvedValueOnce(o2);
    await act(async () => h.handlers!.onChange("o2"));
    expect(ids()).toBe("o1,o2");
    h.fetchAll.mockRejectedValue(new Error("net")); // ponovljeno čitanje ne uspijeva
    await load.resolve([o1]); // odgovor snimljen prije nove porudžbine
    expect(ids()).toBe("o1,o2");
  });

  it("test_AS_122_older_list_answer_does_not_remove_an_order_shown_by_a_newer_one", async () => {
    await start();
    const older = await pendingReload();
    h.fetchAll.mockResolvedValueOnce([o1, o2]);
    await act(async () => probe.reload!(true));
    expect(ids()).toBe("o1,o2");
    await older.resolve([o1]);
    expect(ids()).toBe("o1,o2");
  });

  it("test_AS_122_a_reload_started_after_the_order_arrived_still_removes_it_when_it_is_gone", async () => {
    await start();
    h.fetchOne.mockResolvedValueOnce(o2);
    await act(async () => h.handlers!.onChange("o2"));
    await act(async () => probe.reload!(true));
    expect(ids()).toBe("o1");
  });

  it("test_AS_122_waiter_call_arriving_during_a_list_reload_stays_visible", async () => {
    await start();
    const answer = deferred<StaffRequest[]>();
    h.fetchReqs.mockReturnValueOnce(answer.promise).mockRejectedValue(new Error("net"));
    let done!: Promise<void>;
    await act(async () => {
      done = probe.reload!(true);
    });
    h.fetchReq.mockResolvedValueOnce(req("r1"));
    await act(async () => h.handlers!.requests!.onChange("r1"));
    await act(async () => (answer.resolve([]), await done));
    expect(ids()).toBe("o1,r1");
  });
});

describe("AS-167 F229 jedna prijava po prekidu", () => {
  const LIST = "staff: order list refresh keeps failing";
  const TABLES = "staff: table list refresh keeps failing";
  const down = () => {
    h.fetchAll.mockRejectedValue(new Error("tajni podatak"));
    h.fetchReqs.mockRejectedValue(new Error("tajni podatak"));
  };
  const up = () => {
    h.fetchAll.mockResolvedValue([o1]);
    h.fetchReqs.mockResolvedValue([]);
  };

  it("test_AS_167_repeated_failed_order_refreshes_are_reported_once_per_outage", async () => {
    await start();
    down();
    await flush(FALLBACK_POLL_MS);
    expect(reports()).toEqual([]); // jedan promašaj je prolazan
    for (let i = 0; i < 5; i++) await flush(FALLBACK_POLL_MS);
    expect(reports()).toEqual([LIST]);
    expect(JSON.stringify(h.capture.mock.calls.map((c) => [(c[0] as Error).message, c[1]]))).not.toContain("tajni");
    up();
    await flush(FALLBACK_POLL_MS);
    down();
    for (let i = 0; i < 4; i++) await flush(FALLBACK_POLL_MS);
    expect(reports()).toEqual([LIST, LIST]); // novi prekid, nova prijava
  });

  it("test_AS_167_failed_order_refreshes_without_network_are_not_reported", async () => {
    await start();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    down();
    for (let i = 0; i < 4; i++) await flush(FALLBACK_POLL_MS);
    expect(reports()).toEqual([]);
  });

  it("test_AS_167_repeated_failed_table_list_refreshes_are_reported_once_per_outage", async () => {
    h.fetchTables.mockRejectedValue(new Error("x"));
    await start(<TablesGrid venueId="v1" initialTables={[]} />);
    for (let i = 0; i < 5; i++) await flush(FALLBACK_POLL_MS);
    expect(reports()).toEqual([TABLES]);
    h.fetchTables.mockResolvedValue([]);
    await flush(FALLBACK_POLL_MS);
    h.fetchTables.mockRejectedValue(new Error("x"));
    for (let i = 0; i < 4; i++) await flush(FALLBACK_POLL_MS);
    expect(reports()).toEqual([TABLES, TABLES]);
  });
});
