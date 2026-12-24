// F167 (M6 FU-4 b, c): jačina 0 se jasno vidi, probni zvuk samo poslije tipki za jačinu, kvar activate() ide u Sentry.
import * as Sentry from "@sentry/nextjs";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { createSoundEngine } from "@/lib/sound/engine";
import { SOUND_SETTINGS_KEY } from "@/lib/sound/settings";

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
  return { ...real, subscribeToVenueOrders: () => ({ unsubscribe: () => {} }) };
});
vi.mock("@/lib/staff/orders-query", () => ({ fetchActiveOrders: vi.fn(async () => []), fetchOrderById: vi.fn() }));
vi.mock("@/app/osoblje/actions", () => ({ acceptOrderAction: vi.fn(), rejectOrderAction: vi.fn() }));

import { SoundControl } from "@/components/staff/sound-control";
import { StaffOrdersProvider } from "@/components/staff/staff-orders-provider";

const log = vi.hoisted(() => ({ starts: 0 }));

class FakeAudioContext {
  state = "suspended";
  destination = {};
  onstatechange: (() => void) | null = null;
  resume = async () => {
    this.state = "running";
  };
  close = async () => {};
  decodeAudioData = async () => ({});
  createGain() {
    return { connect() {}, gain: { value: 1 } };
  }
  createBufferSource() {
    return { buffer: null as unknown, connect() {}, start: () => void log.starts++ };
  }
}

beforeEach(() => {
  log.starts = 0;
  window.localStorage.clear();
  vi.mocked(Sentry.captureException).mockClear();
  vi.stubGlobal("AudioContext", FakeAudioContext);
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function renderActive(volume: number) {
  window.localStorage.setItem(SOUND_SETTINGS_KEY, JSON.stringify({ muted: false, volume }));
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      <StaffOrdersProvider venueId="v1" initialOrders={[]}>
        <SoundControl />
      </StaffOrdersProvider>
    </NextIntlClientProvider>,
  );
  fireEvent.click(await screen.findByTestId("sound-enable"));
  // F168: jačina 0 je zaseban status "silent" (aktivan ali bez čujnog zvuka), ne "on"
  await waitFor(() => expect(screen.getByTestId("sound-status")).toHaveAttribute("data-sound", volume === 0 ? "silent" : "on"));
}

describe("F167 jačina zvuka", () => {
  it("test_AS_127_volume_zero_shows_a_clear_warning_and_nonzero_does_not", async () => {
    await renderActive(0);
    expect(screen.getByTestId("sound-volume-zero")).toHaveTextContent("Jačina je na nuli");
    fireEvent.change(screen.getByTestId("sound-volume"), { target: { value: "40" } });
    await waitFor(() => expect(screen.queryByTestId("sound-volume-zero")).toBeNull());
    fireEvent.change(screen.getByTestId("sound-volume"), { target: { value: "0" } });
    await waitFor(() => expect(screen.getByTestId("sound-volume-zero")).toBeInTheDocument());
  });

  it("test_AS_127_preview_plays_only_after_volume_keys_not_after_tab_or_shift", async () => {
    await renderActive(0.5);
    const slider = screen.getByTestId("sound-volume");
    const base = log.starts;
    for (const key of ["Tab", "Shift", "Enter", "a"]) fireEvent.keyUp(slider, { key });
    expect(log.starts).toBe(base);
    let expected = base;
    for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"]) {
      fireEvent.keyUp(slider, { key });
      expected += 1;
      expect(log.starts).toBe(expected);
    }
  });
});

describe("F167 kvar pri aktiviranju zvuka", () => {
  it("test_AS_128_activate_failure_is_reported_to_sentry_and_does_not_throw", async () => {
    const boom = new Error("resume pao");
    const ctx = new FakeAudioContext();
    ctx.resume = async () => {
      throw boom;
    };
    const e = createSoundEngine({ createContext: () => ctx as never, loadSound: async () => new ArrayBuffer(1) });
    await expect(e.activate()).resolves.toBe(false);
    expect(Sentry.captureException).toHaveBeenCalledWith(boom);
  });
});
