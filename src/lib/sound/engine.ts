import * as Sentry from "@sentry/nextjs";

// F054: Web Audio zvuk za panel osoblja (AS-125, AS-128). Browser dozvoljava zvuk tek poslije klika,
// pa se AudioContext pravi i pokreće u activate(). „Aktivan“ je samo dok je context u stanju running.
export const NEW_ORDER_SOUND_URL = "/zvuk/nova-porudzbina.wav";
/** F097: poseban zvuk poziva konobara i zahtjeva za plaćanje (isti motor, isti GainNode). */
export const SERVICE_REQUEST_SOUND_URL = "/zvuk/poziv-konobara.wav";
/** Isti zvuk se ne pušta češće od ovoga (ms) da ne nagomilava kad stigne mnogo događaja odjednom. */
export const SOUND_MIN_GAP_MS = 250;

/** F058: vrsta signala; zvuk se bira po vrsti (poseban zvuk poziva svi pozivi dijele poseban zvuk F097). */
export type SoundKind = "order" | "waiter" | "pay_card" | "pay_cash";

type ContextLike = {
  state: string;
  destination: unknown;
  resume: () => Promise<void>;
  close?: () => Promise<void>;
  decodeAudioData: (data: ArrayBuffer) => Promise<unknown>;
  /** F165: za ugrađeni dvotonski zvuk kad se poziv-konobara.wav ne učita. */
  createBuffer?: (channels: number, length: number, sampleRate: number) => { getChannelData: (c: number) => Float32Array };
  sampleRate?: number;
  createBufferSource: () => { buffer: unknown; connect: (d: unknown) => void; start: (when?: number) => void };
  createGain?: () => { gain: { value: number }; connect: (d: unknown) => void };
  onstatechange: (() => void) | null;
};

export type SoundEngineDeps = {
  createContext: () => ContextLike | null;
  loadSound: (url: string) => Promise<ArrayBuffer>;
  /** Za testove: sat u ms (zadano Date.now). */
  now?: () => number;
};

export type SoundEngine = {
  /** Aktivan = context running I zvuk učitan (inače se ništa ne bi čulo). */
  isActive: () => boolean;
  /** Jačina 0..1 preko jednog GainNode-a (dijele je svi zvuci panela). */
  setVolume: (v: number) => void;
  /** Zaposleni isključio zvuk: play() i probni zvuk ne rade. */
  setMuted: (m: boolean) => void;
  /** Kratak probni zvuk (poslije promjene jačine). */
  preview: () => boolean;
  /** Poziva se iz klika: pokreće context, učitava zvuk i pušta kratak probni signal. Vraća da li je zvuk aktivan. */
  activate: () => Promise<boolean>;
  /** Pušta signal nove porudžbine; ne radi ništa dok zvuk nije aktivan. Vraća da li je pušten. */
  play: (kind?: SoundKind) => boolean;
  /** F097: da li je poseban zvuk poziva učitan (inače pozivi sviraju zvuk porudžbine). */
  hasServiceSound: () => boolean;
  subscribe: (cb: () => void) => () => void;
  dispose: () => void;
};

/** F165: ugrađeni dvotonski signal (880 Hz pa 1175 Hz), različit od zvuka porudžbine; null ako context ne zna da pravi buffer. */
export function makeFallbackServiceBuffer(ctx: ContextLike): unknown {
  if (!ctx.createBuffer) return null;
  const rate = ctx.sampleRate ?? 44100;
  const half = Math.floor(rate * 0.18);
  const buf = ctx.createBuffer(1, half * 2, rate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < half * 2; i++) {
    const f = i < half ? 880 : 1175;
    const env = 1 - ((i % half) / half) * 0.6;
    data[i] = Math.sin((2 * Math.PI * f * i) / rate) * 0.5 * env;
  }
  return buf;
}

export function createSoundEngine(deps: SoundEngineDeps): SoundEngine {
  let ctx: ContextLike | null = null;
  let buffer: unknown = null;
  let serviceBuffer: unknown = null;
  const lastPlayed = new Map<unknown, number>();
  const now = deps.now ?? Date.now;
  let gain: { gain: { value: number }; connect: (d: unknown) => void } | null = null;
  let volume = 1;
  let muted = false;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());

  const playBuffer = (kind: SoundKind = "order", throttle = false) => {
    if (muted || !ctx || !buffer || ctx.state !== "running") return false;
    // Poziv i plaćanje sviraju svoj zvuk; ako nije učitan, čuje se zvuk porudžbine (nikad tišina).
    const chosen = kind !== "order" && serviceBuffer ? serviceBuffer : buffer;
    if (throttle) {
      const t = now();
      const last = lastPlayed.get(chosen);
      if (last !== undefined && t - last >= 0 && t - last < SOUND_MIN_GAP_MS) return false;
      lastPlayed.set(chosen, t);
    }
    if (!gain && ctx.createGain) {
      gain = ctx.createGain();
      gain.connect(ctx.destination);
    }
    if (gain) gain.gain.value = volume;
    const src = ctx.createBufferSource();
    src.buffer = chosen;
    src.connect(gain ?? ctx.destination);
    src.start();
    return true;
  };

  return {
    isActive: () => ctx?.state === "running" && buffer !== null,
    setVolume(v) {
      volume = Math.min(1, Math.max(0, Number.isFinite(v) ? v : 1));
      if (gain) gain.gain.value = volume;
    },
    setMuted(m) {
      muted = m;
    },
    preview: () => playBuffer("order"),
    async activate() {
      try {
        if (!ctx) {
          ctx = deps.createContext();
          if (!ctx) return false;
          ctx.onstatechange = emit;
        }
        await ctx.resume();
        if (!buffer) buffer = await ctx.decodeAudioData(await deps.loadSound(NEW_ORDER_SOUND_URL));
        if (!serviceBuffer) {
          try {
            serviceBuffer = await ctx.decodeAudioData(await deps.loadSound(SERVICE_REQUEST_SOUND_URL));
          } catch (e) {
            // Prijavi kvar, a pozivi sviraju ugrađeni dvotonski signal (nikad zvuk porudžbine); bez buffer-a context-a: zvuk porudžbine.
            Sentry.captureException(e);
            serviceBuffer = makeFallbackServiceBuffer(ctx);
          }
        }
        playBuffer();
      } catch (e) {
        // zvuk je dodatak; kvar ne smije rušiti panel, ali se prijavljuje (F167)
        Sentry.captureException(e);
      }
      emit();
      return ctx?.state === "running" && buffer !== null;
    },
    play: (kind) => playBuffer(kind, true),
    hasServiceSound: () => serviceBuffer !== null,
    subscribe(cb) {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    dispose() {
      if (ctx) {
        ctx.onstatechange = null;
        void ctx.close?.();
      }
      ctx = null;
      buffer = null;
      serviceBuffer = null;
      lastPlayed.clear();
      gain = null;
    },
  };
}

/** Pravi engine nad stvarnim browser API-jem (AudioContext + fetch). */
export function createBrowserSoundEngine(): SoundEngine {
  return createSoundEngine({
    createContext: () => {
      const Ctor = (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) as
        | (new () => ContextLike)
        | undefined;
      return Ctor ? new Ctor() : null;
    },
    loadSound: async (url) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error("zvuk nije učitan");
      return res.arrayBuffer();
    },
  });
}
