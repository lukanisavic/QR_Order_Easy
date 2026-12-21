import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as Sentry from "@sentry/nextjs";
import { createSoundEngine, NEW_ORDER_SOUND_URL, SERVICE_REQUEST_SOUND_URL, type SoundKind } from "@/lib/sound/engine";

vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));

function setup(opts: { failService?: boolean; state?: string; noCreateBuffer?: boolean } = {}) {
  const started: unknown[] = [];
  const gains: { gain: { value: number } }[] = [];
  let contexts = 0;
  const c = {
    state: opts.state ?? "suspended",
    destination: "dest",
    onstatechange: null as null | (() => void),
    resume: vi.fn(async () => {
      c.state = "running";
    }),
    close: vi.fn(async () => {}),
    decodeAudioData: vi.fn(async (d: ArrayBuffer) => `buf:${d.byteLength}`),
    sampleRate: 8000,
    createBuffer: opts.noCreateBuffer ? undefined : (_ch: number, len: number) => ({ len, data: new Float32Array(len), getChannelData() { return this.data; } }),
    createBufferSource: () => {
      const s = { buffer: null as unknown, connect: vi.fn(), start: () => started.push(s.buffer) };
      return s;
    },
    createGain: () => {
      const g = { gain: { value: 1 }, connect: vi.fn() };
      gains.push(g);
      return g;
    },
  };
  let t = 1000;
  const e = createSoundEngine({
    createContext: () => (contexts++, c),
    loadSound: async (url) => {
      if (url === SERVICE_REQUEST_SOUND_URL) {
        if (opts.failService) throw new Error("mreža");
        return new ArrayBuffer(2);
      }
      expect(url).toBe(NEW_ORDER_SOUND_URL);
      return new ArrayBuffer(1);
    },
    now: () => t,
  });
  return { e, c, started, gains, advance: (ms: number) => (t += ms), contexts: () => contexts };
}

beforeEach(() => vi.clearAllMocks());

describe("AS-179 poseban zvuk poziva i plaćanja", () => {
  it("test_AS_179_waiter_and_payment_play_a_different_buffer_than_new_order", async () => {
    const { e, started, advance } = setup();
    await e.activate();
    started.length = 0;
    expect(e.play("order")).toBe(true);
    advance(1000);
    const kinds: SoundKind[] = ["waiter", "pay_card", "pay_cash"];
    for (const k of kinds) {
      advance(1000);
      expect(e.play(k)).toBe(true);
    }
    expect(started[0]).toBe("buf:1");
    expect(started.slice(1)).toEqual(["buf:2", "buf:2", "buf:2"]);
    expect(started[0]).not.toBe(started[1]);
  });

  it("test_AS_179_both_sounds_share_one_context_and_one_gain_node_and_volume", async () => {
    const { e, gains, advance, contexts } = setup();
    await e.activate();
    e.setVolume(0.4);
    e.play("order");
    advance(1000);
    e.play("waiter");
    expect(contexts()).toBe(1);
    expect(gains).toHaveLength(1);
    expect(gains[0].gain.value).toBe(0.4);
  });

  it("test_AS_179_mute_silences_service_calls_too", async () => {
    const { e, started, advance } = setup();
    await e.activate();
    started.length = 0;
    e.setMuted(true);
    advance(1000);
    expect(e.play("waiter")).toBe(false);
    expect(e.play("pay_card")).toBe(false);
    expect(started).toHaveLength(0);
    e.setMuted(false);
    expect(e.play("waiter")).toBe(true);
  });

  it("test_AS_179_failed_service_sound_uses_builtin_tone_different_from_order_sound_and_reports_to_sentry", async () => {
    const { e, started, advance } = setup({ failService: true });
    expect(await e.activate()).toBe(true);
    expect(e.isActive()).toBe(true);
    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
    started.length = 0;
    advance(1000);
    expect(e.play("waiter")).toBe(true);
    advance(1000);
    expect(e.play("order")).toBe(true);
    expect(started[0]).not.toBe("buf:1");
    expect(started[0]).not.toBe(started[1]);
    expect(started[1]).toBe("buf:1");
    const tone = started[0] as { data: Float32Array };
    expect(Math.max(...tone.data)).toBeGreaterThan(0.1); // nije tišina
  });

  it("test_AS_179_failed_service_sound_without_buffer_support_still_sounds_with_order_sound", async () => {
    const { e, started, advance } = setup({ failService: true, noCreateBuffer: true });
    await e.activate();
    started.length = 0;
    advance(1000);
    expect(e.play("pay_cash")).toBe(true);
    expect(started).toEqual(["buf:1"]);
  });

  it("test_AS_179_a_burst_of_events_does_not_pile_up_but_order_and_call_both_sound", async () => {
    const { e, started, advance } = setup();
    await e.activate();
    started.length = 0;
    advance(1000);
    const results = [e.play("order"), e.play("order"), e.play("order"), e.play("waiter"), e.play("pay_cash"), e.play("waiter")];
    expect(results).toEqual([true, false, false, true, false, false]);
    expect(started).toEqual(["buf:1", "buf:2"]);
    advance(300);
    expect(e.play("order")).toBe(true);
  });

  it("test_AS_179_inactive_engine_plays_nothing_for_calls", () => {
    const { e, started } = setup();
    expect(e.play("waiter")).toBe(false);
    expect(started).toHaveLength(0);
  });

  it("test_AS_179_wav_file_is_valid_short_and_small", () => {
    const read = (f: string) => readFileSync(`public/zvuk/${f}`);
    const info = (b: Buffer) => {
      expect(b.toString("ascii", 0, 4)).toBe("RIFF");
      expect(b.toString("ascii", 8, 12)).toBe("WAVE");
      expect(b.readUInt32LE(4) + 8).toBe(b.length);
      expect(b.readUInt16LE(20)).toBe(1); // PCM
      const rate = b.readUInt32LE(24);
      const idx = b.indexOf("data");
      const dataLen = b.readUInt32LE(idx + 4);
      expect(idx + 8 + dataLen).toBe(b.length);
      return { seconds: dataLen / (rate * b.readUInt16LE(22) * (b.readUInt16LE(34) / 8)), rate, samples: b.subarray(idx + 8, idx + 8 + dataLen) };
    };
    const svc = read("poziv-konobara.wav");
    const ord = read("nova-porudzbina.wav");
    const a = info(svc);
    const o = info(ord);
    expect(a.seconds).toBeGreaterThan(0.2);
    expect(a.seconds).toBeLessThan(1.5);
    expect(svc.length).toBeLessThan(100_000);
    expect(Buffer.compare(svc, ord)).not.toBe(0);
    const peak = (s: Buffer) => Math.max(...Array.from({ length: s.length / 2 }, (_, i) => Math.abs(s.readInt16LE(i * 2))));
    expect(peak(a.samples)).toBeGreaterThan(8000); // ne tiha
    expect(peak(a.samples) / peak(o.samples)).toBeGreaterThan(0.5);
    expect(peak(a.samples) / peak(o.samples)).toBeLessThan(2);
  });
});
