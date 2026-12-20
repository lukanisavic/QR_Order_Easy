// F054: Web Audio zvuk za panel osoblja (AS-125, AS-128). Browser dozvoljava zvuk tek poslije klika,
// pa se AudioContext pravi i pokreće u activate(). „Aktivan“ je samo dok je context u stanju running.
export const NEW_ORDER_SOUND_URL = "/zvuk/nova-porudzbina.wav";

/** F058: vrsta signala; zvuk se bira po vrsti (poseban zvuk poziva radi F097, plaćanja F098 — do tada isti signal). */
export type SoundKind = "order" | "waiter" | "pay_card" | "pay_cash";

type ContextLike = {
  state: string;
  destination: unknown;
  resume: () => Promise<void>;
  close?: () => Promise<void>;
  decodeAudioData: (data: ArrayBuffer) => Promise<unknown>;
  createBufferSource: () => { buffer: unknown; connect: (d: unknown) => void; start: (when?: number) => void };
  createGain?: () => { gain: { value: number }; connect: (d: unknown) => void };
  onstatechange: (() => void) | null;
};

export type SoundEngineDeps = {
  createContext: () => ContextLike | null;
  loadSound: (url: string) => Promise<ArrayBuffer>;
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
  subscribe: (cb: () => void) => () => void;
  dispose: () => void;
};

export function createSoundEngine(deps: SoundEngineDeps): SoundEngine {
  let ctx: ContextLike | null = null;
  let buffer: unknown = null;
  let gain: { gain: { value: number }; connect: (d: unknown) => void } | null = null;
  let volume = 1;
  let muted = false;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());

  const playBuffer = () => {
    if (muted || !ctx || !buffer || ctx.state !== "running") return false;
    if (!gain && ctx.createGain) {
      gain = ctx.createGain();
      gain.connect(ctx.destination);
    }
    if (gain) gain.gain.value = volume;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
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
    preview: playBuffer,
    async activate() {
      try {
        if (!ctx) {
          ctx = deps.createContext();
          if (!ctx) return false;
          ctx.onstatechange = emit;
        }
        await ctx.resume();
        if (!buffer) buffer = await ctx.decodeAudioData(await deps.loadSound(NEW_ORDER_SOUND_URL));
        playBuffer();
      } catch {
        // zvuk je dodatak; kvar ne smije rušiti panel
      }
      emit();
      return ctx?.state === "running" && buffer !== null;
    },
    play: playBuffer,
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
