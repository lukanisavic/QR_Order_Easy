import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { createSoundEngine } from "@/lib/sound/engine";
import { DEFAULT_SOUND_SETTINGS, loadSoundSettings, parseSoundSettings, saveSoundSettings, SOUND_SETTINGS_KEY } from "@/lib/sound/settings";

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
  return { ...real, subscribeToVenueOrders: () => ({ unsubscribe: () => {} }) };
});
vi.mock("@/lib/staff/orders-query", () => ({ fetchActiveOrders: vi.fn(async () => []), fetchOrderById: vi.fn() }));
vi.mock("@/app/osoblje/actions", () => ({ acceptOrderAction: vi.fn(), rejectOrderAction: vi.fn() }));

import { SoundControl } from "@/components/staff/sound-control";
import { StaffOrdersProvider } from "@/components/staff/staff-orders-provider";

const log = vi.hoisted(() => ({ starts: 0, gains: [] as number[], failLoad: false }));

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
    const node = {
      _v: 1,
      connect() {},
      gain: {
        get value() {
          return node._v;
        },
        set value(v: number) {
          node._v = v;
          log.gains.push(v);
        },
      },
    };
    return node;
  }
  createBufferSource() {
    return { buffer: null as unknown, connect() {}, start: () => void log.starts++ };
  }
}

function setup() {
  return render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      <StaffOrdersProvider venueId="v1" initialOrders={[]}>
        <SoundControl />
      </StaffOrdersProvider>
    </NextIntlClientProvider>,
  );
}
const status = () => screen.getByTestId("sound-status").getAttribute("data-sound");

beforeEach(() => {
  log.starts = 0;
  log.gains = [];
  log.failLoad = false;
  window.localStorage.clear();
  vi.stubGlobal("AudioContext", FakeAudioContext);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => (log.failLoad ? { ok: false } : { ok: true, arrayBuffer: async () => new ArrayBuffer(1) })),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("F055 čiste funkcije podešavanja", () => {
  it("test_AS_127_invalid_stored_values_fall_back_to_defaults", () => {
    for (const raw of [null, "", "{", "null", "[]", '"x"', '{"volume":"glasno","muted":"da"}']) {
      expect(parseSoundSettings(raw)).toEqual(DEFAULT_SOUND_SETTINGS);
    }
    expect(parseSoundSettings('{"volume":7,"muted":true}')).toEqual({ muted: true, volume: 1 });
    expect(parseSoundSettings('{"volume":-3}').volume).toBe(0);
    expect(parseSoundSettings('{"volume":0.4,"muted":true}')).toEqual({ muted: true, volume: 0.4 });
  });
  it("test_AS_127_blocked_storage_does_not_throw", () => {
    const boom = {
      getItem: () => {
        throw new Error("blokirano");
      },
      setItem: () => {
        throw new Error("blokirano");
      },
    };
    expect(loadSoundSettings(boom)).toEqual(DEFAULT_SOUND_SETTINGS);
    expect(saveSoundSettings({ muted: true, volume: 0.2 }, boom)).toBe(false);
  });
});

describe("F055 engine: jačina i isključivanje", () => {
  const mkEngine = (state = "running") => {
    const ctx = new FakeAudioContext();
    ctx.state = state;
    const e = createSoundEngine({ createContext: () => ctx as never, loadSound: async () => new ArrayBuffer(1) });
    return { e, ctx };
  };
  it("test_AS_127_volume_goes_through_one_gain_node", async () => {
    const { e } = mkEngine();
    e.setVolume(0.3);
    await e.activate();
    expect(log.gains.at(-1)).toBe(0.3);
    e.setVolume(0.6);
    expect(log.gains.at(-1)).toBe(0.6);
  });
  it("test_AS_126_muted_engine_plays_nothing_and_unmuted_plays", async () => {
    const { e } = mkEngine();
    await e.activate();
    const before = log.starts;
    e.setMuted(true);
    expect(e.play()).toBe(false);
    expect(e.preview()).toBe(false);
    expect(log.starts).toBe(before);
    e.setMuted(false);
    expect(e.play()).toBe(true);
  });
  it("test_AS_126_sound_that_failed_to_load_is_not_active_and_retry_works", async () => {
    const ctx = new FakeAudioContext();
    let fail = true;
    const e2 = createSoundEngine({
      createContext: () => ctx as never,
      loadSound: async () => {
        if (fail) throw new Error("x");
        return new ArrayBuffer(1);
      },
    });
    expect(await e2.activate()).toBe(false);
    expect(e2.isActive()).toBe(false);
    fail = false;
    expect(await e2.activate()).toBe(true);
    expect(e2.isActive()).toBe(true);
  });
});

describe("F055 kontrola zvuka u panelu", () => {
  it("test_AS_126_employee_can_mute_and_unmute_sound", async () => {
    setup();
    expect(status()).toBe("off");
    fireEvent.click(screen.getByTestId("sound-enable"));
    await waitFor(() => expect(status()).toBe("on"));
    const afterProbe = log.starts;
    fireEvent.click(screen.getByTestId("sound-mute"));
    expect(status()).toBe("muted");
    expect(screen.getByText("Zvuk je isključen")).toBeTruthy();
    fireEvent.click(screen.getByTestId("sound-unmute"));
    await waitFor(() => expect(status()).toBe("on"));
    expect(log.starts).toBeGreaterThan(afterProbe); // probni zvuk pri ponovnom uključivanju
  });
  it("test_AS_126_muted_choice_survives_refresh_and_is_clearly_marked", async () => {
    const first = setup();
    fireEvent.click(screen.getByTestId("sound-enable"));
    await waitFor(() => expect(status()).toBe("on"));
    fireEvent.click(screen.getByTestId("sound-mute"));
    first.unmount();
    setup(); // „osvježavanje“: novi engine, isto skladište
    await waitFor(() => expect(status()).toBe("muted"));
    expect(screen.queryByTestId("sound-enable")).toBeNull();
  });
  it("test_AS_127_volume_is_changed_remembered_and_previewed_after_release", async () => {
    const first = setup();
    fireEvent.click(screen.getByTestId("sound-enable"));
    await waitFor(() => expect(status()).toBe("on"));
    const slider = screen.getByTestId("sound-volume") as HTMLInputElement;
    const startsBefore = log.starts;
    fireEvent.change(slider, { target: { value: "35" } });
    fireEvent.change(slider, { target: { value: "40" } });
    expect(log.starts).toBe(startsBefore); // klizanje ne pušta zvuk neprekidno
    fireEvent.pointerUp(slider);
    expect(log.starts).toBe(startsBefore + 1);
    expect(log.gains.at(-1)).toBe(0.4);
    expect(JSON.parse(window.localStorage.getItem(SOUND_SETTINGS_KEY)!).volume).toBe(0.4);
    first.unmount();
    setup();
    fireEvent.click(screen.getByTestId("sound-enable"));
    await waitFor(() => expect(status()).toBe("on"));
    expect((screen.getByTestId("sound-volume") as HTMLInputElement).value).toBe("40");
    expect(log.gains.at(-1)).toBe(0.4);
  });
  it("test_AS_127_broken_storage_value_does_not_crash_panel", async () => {
    window.localStorage.setItem(SOUND_SETTINGS_KEY, "{{{ pokvareno");
    setup();
    fireEvent.click(screen.getByTestId("sound-enable"));
    await waitFor(() => expect(status()).toBe("on"));
    expect((screen.getByTestId("sound-volume") as HTMLInputElement).value).toBe("100");
  });
  it("test_AS_126_failed_sound_load_shows_not_active_with_retry_button", async () => {
    log.failLoad = true;
    setup();
    await act(async () => {
      fireEvent.click(screen.getByTestId("sound-enable"));
    });
    expect(status()).toBe("off");
    expect(screen.getByTestId("sound-enable")).toBeTruthy();
    log.failLoad = false;
    fireEvent.click(screen.getByTestId("sound-enable"));
    await waitFor(() => expect(status()).toBe("on"));
  });
});
