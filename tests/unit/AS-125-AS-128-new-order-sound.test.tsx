import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../messages/en.json";
import sr from "../../messages/sr.json";
import { createAlertTracker } from "@/lib/sound/new-order-alert";
import { createSoundEngine } from "@/lib/sound/engine";
import type { StaffOrder } from "@/lib/staff/orders";

const rt = vi.hoisted(() => ({
  handlers: null as null | Record<string, (...a: never[]) => void>,
  fetchAll: vi.fn(),
  fetchOne: vi.fn(),
  engine: null as null | {
    active: boolean;
    listeners: Set<() => void>;
    plays: number;
    activations: number;
  },
}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: { access_token: "t" } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
    realtime: { setAuth: async () => {} },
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
vi.mock("@/lib/sound/engine", async (orig) => {
  const real = await orig<typeof import("@/lib/sound/engine")>();
  return {
    ...real,
    createBrowserSoundEngine: () => {
      const e = { active: false, listeners: new Set<() => void>(), plays: 0, activations: 0 };
      rt.engine = e;
      return {
        isActive: () => e.active,
        activate: async () => {
          e.activations++;
          e.active = true;
          e.listeners.forEach((l) => l());
          return true;
        },
        play: () => {
          if (!e.active) return false;
          e.plays++;
          return true;
        },
        subscribe: (cb: () => void) => {
          e.listeners.add(cb);
          return () => void e.listeners.delete(cb);
        },
        setVolume: () => {},
        setMuted: () => {},
        preview: () => true,
        dispose: () => {},
      };
    },
  };
});

import { SoundControl } from "@/components/staff/sound-control";
import { StaffOrdersProvider } from "@/components/staff/staff-orders-provider";

const mk = (id: string, over: Partial<StaffOrder> = {}): StaffOrder => ({
  id,
  venue_id: "v1",
  table_id: null,
  table_name: "Sto 1",
  daily_number: 1,
  status: "pending",
  note: null,
  created_at: "2026-12-20T10:00:00Z",
  items: [],
  ...over,
});

describe("AS-125 pravila kad se pušta zvuk", () => {
  it("test_AS_125_orders_found_on_first_open_do_not_beep", () => {
    const t = createAlertTracker();
    expect(t.observe([mk("a"), mk("b")])).toBe(false);
  });
  it("test_AS_125_new_pending_order_beeps_once_and_never_twice_for_same_order", () => {
    const t = createAlertTracker();
    t.observe([mk("a")]);
    expect(t.observe([mk("a"), mk("n")])).toBe(true);
    expect(t.observe([mk("a"), mk("n")])).toBe(false);
    // ista porudžbina nestane pa se vrati (npr. ponovno učitavanje): ne ponavlja se
    t.observe([mk("a")]);
    expect(t.observe([mk("a"), mk("n")])).toBe(false);
  });
  it("test_AS_125_status_change_does_not_beep", () => {
    const t = createAlertTracker();
    t.observe([mk("a")]);
    expect(t.observe([mk("a", { status: "accepted" })])).toBe(false);
    expect(t.observe([mk("a", { status: "ready" })])).toBe(false);
  });
  it("test_AS_125_new_order_that_is_not_pending_does_not_beep", () => {
    const t = createAlertTracker();
    t.observe([]);
    expect(t.observe([mk("x", { status: "accepted" })])).toBe(false);
  });
  it("test_AS_125_several_new_orders_at_once_give_a_single_signal", () => {
    const t = createAlertTracker();
    t.observe([]);
    expect(t.observe([mk("a"), mk("b"), mk("c")])).toBe(true);
    expect(t.observe([mk("a"), mk("b"), mk("c")])).toBe(false);
  });
  it("test_AS_125_empty_first_list_then_order_beeps", () => {
    const t = createAlertTracker();
    expect(t.observe([])).toBe(false);
    expect(t.observe([mk("a")])).toBe(true);
  });
});

type FakeCtx = ReturnType<typeof fakeContext>;
function fakeContext(state = "suspended") {
  const starts: unknown[] = [];
  const c = {
    state,
    destination: "dest",
    onstatechange: null as null | (() => void),
    resume: vi.fn(async () => {
      c.state = "running";
    }),
    close: vi.fn(async () => {}),
    decodeAudioData: vi.fn(async () => "buf"),
    createBufferSource: () => ({ buffer: null as unknown, connect: vi.fn(), start: () => starts.push(1) }),
    starts,
  };
  return c;
}

describe("AS-128 zvučni engine", () => {
  it("test_AS_128_is_inactive_until_activated_then_plays_test_sound_on_click", async () => {
    const ctx: FakeCtx = fakeContext();
    const e = createSoundEngine({ createContext: () => ctx, loadSound: async () => new ArrayBuffer(1) });
    expect(e.isActive()).toBe(false);
    expect(e.play()).toBe(false);
    expect(await e.activate()).toBe(true);
    expect(e.isActive()).toBe(true);
    expect(ctx.starts).toHaveLength(1); // probni zvuk
    expect(e.play()).toBe(true);
    expect(ctx.starts).toHaveLength(2);
  });
  it("test_AS_128_goes_inactive_again_when_context_is_suspended_by_the_phone", async () => {
    const ctx = fakeContext();
    const e = createSoundEngine({ createContext: () => ctx, loadSound: async () => new ArrayBuffer(1) });
    const cb = vi.fn();
    e.subscribe(cb);
    await e.activate();
    cb.mockClear();
    ctx.state = "suspended";
    ctx.onstatechange?.();
    expect(cb).toHaveBeenCalled();
    expect(e.isActive()).toBe(false);
    expect(e.play()).toBe(false);
  });
  it("test_AS_128_failure_to_load_sound_does_not_throw_and_stays_inactive_or_silent", async () => {
    const ctx = fakeContext();
    const e = createSoundEngine({ createContext: () => ctx, loadSound: async () => Promise.reject(new Error("mreža")) });
    await expect(e.activate()).resolves.toBe(false); // F055: bez učitanog zvuka nije aktivan, nego nudi ponovni pokušaj
    expect(e.isActive()).toBe(false);
    expect(e.play()).toBe(false);
  });
  it("test_AS_128_browser_without_audio_support_stays_inactive", async () => {
    const e = createSoundEngine({ createContext: () => null, loadSound: async () => new ArrayBuffer(1) });
    expect(await e.activate()).toBe(false);
    expect(e.isActive()).toBe(false);
  });
  it("test_AS_128_dispose_closes_context", async () => {
    const ctx = fakeContext();
    const e = createSoundEngine({ createContext: () => ctx, loadSound: async () => new ArrayBuffer(1) });
    await e.activate();
    e.dispose();
    expect(ctx.close).toHaveBeenCalled();
    expect(e.isActive()).toBe(false);
  });
});

const ui = (initial: StaffOrder[] | null, locale: "sr" | "en" = "sr") => (
  <NextIntlClientProvider locale={locale} messages={locale === "sr" ? sr : en}>
    <StaffOrdersProvider venueId="v1" initialOrders={initial}>
      <SoundControl />
    </StaffOrdersProvider>
  </NextIntlClientProvider>
);

describe("AS-125/AS-128 provider i dugme", () => {
  beforeEach(() => {
    rt.fetchAll.mockReset();
    rt.fetchOne.mockReset();
    rt.handlers = null;
    rt.engine = null;
  });
  afterEach(cleanup);

  it("test_AS_128_shows_sound_off_label_and_enable_button_then_on_after_click", async () => {
    render(ui([]));
    const box = screen.getByTestId("sound-status");
    expect(box).toHaveAttribute("data-sound", "off");
    expect(box).toHaveTextContent("Zvuk nije aktivan");
    const btn = screen.getByRole("button", { name: "Uključi zvuk" });
    await act(async () => btn.click());
    await waitFor(() => expect(screen.getByTestId("sound-status")).toHaveAttribute("data-sound", "on"));
    expect(screen.queryByRole("button", { name: "Uključi zvuk" })).toBeNull();
    expect(rt.engine!.activations).toBe(1);
  });

  it("test_AS_128_label_returns_when_audio_goes_to_sleep_and_english_text_exists", async () => {
    render(ui([], "en"));
    await act(async () => screen.getByRole("button", { name: "Turn on sound" }).click());
    await waitFor(() => expect(screen.getByTestId("sound-status")).toHaveAttribute("data-sound", "on"));
    await act(async () => {
      rt.engine!.active = false;
      rt.engine!.listeners.forEach((l) => l());
    });
    expect(screen.getByTestId("sound-status")).toHaveAttribute("data-sound", "off");
    expect(screen.getByTestId("sound-status")).toHaveTextContent("Sound is off");
  });

  it("test_AS_125_new_order_event_plays_sound_once_but_not_for_existing_or_status_change", async () => {
    render(ui([mk("old")]));
    await waitFor(() => expect(rt.handlers).not.toBeNull());
    await act(async () => screen.getByRole("button", { name: "Uključi zvuk" }).click());
    expect(rt.engine!.plays).toBe(0); // zatečena porudžbina ne zvuči
    rt.fetchOne.mockResolvedValueOnce(mk("n"));
    await act(async () => rt.handlers!.onChange("n" as never));
    await waitFor(() => expect(rt.engine!.plays).toBe(1));
    // isti događaj ponovo (promjena statusa) ne zvuči
    rt.fetchOne.mockResolvedValueOnce(mk("n", { status: "accepted" }));
    await act(async () => rt.handlers!.onChange("n" as never));
    rt.fetchOne.mockResolvedValueOnce(mk("n", { status: "accepted" }));
    await act(async () => rt.handlers!.onChange("n" as never));
    expect(rt.engine!.plays).toBe(1);
  });

  it("test_AS_125_order_found_by_reload_after_connection_loss_plays_once", async () => {
    render(ui([]));
    await waitFor(() => expect(rt.handlers).not.toBeNull());
    await act(async () => screen.getByRole("button", { name: "Uključi zvuk" }).click());
    rt.fetchAll.mockResolvedValue([mk("a"), mk("b")]);
    await act(async () => rt.handlers!.onConnected());
    await waitFor(() => expect(rt.engine!.plays).toBe(1)); // dvije odjednom = jedan signal
    await act(async () => rt.handlers!.onConnected());
    expect(rt.engine!.plays).toBe(1);
  });

  it("test_AS_125_orders_found_by_first_successful_load_after_initial_failure_do_not_beep", async () => {
    render(ui(null));
    await waitFor(() => expect(rt.handlers).not.toBeNull());
    await act(async () => screen.getByRole("button", { name: "Uključi zvuk" }).click());
    rt.fetchAll.mockResolvedValueOnce([mk("a")]);
    await act(async () => rt.handlers!.onConnected());
    expect(rt.engine!.plays).toBe(0);
    rt.fetchOne.mockResolvedValueOnce(mk("b"));
    await act(async () => rt.handlers!.onChange("b" as never));
    await waitFor(() => expect(rt.engine!.plays).toBe(1));
  });

  it("test_AS_125_nothing_plays_while_sound_is_not_activated", async () => {
    render(ui([]));
    await waitFor(() => expect(rt.handlers).not.toBeNull());
    rt.fetchOne.mockResolvedValueOnce(mk("n"));
    await act(async () => rt.handlers!.onChange("n" as never));
    expect(rt.engine!.plays).toBe(0);
  });

  it("test_AS_128_messages_exist_in_both_languages", () => {
    expect(Object.keys(en.StaffSound).sort()).toEqual(Object.keys(sr.StaffSound).sort());
  });
});
