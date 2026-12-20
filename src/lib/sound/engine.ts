// F054: Web Audio zvuk za panel osoblja (AS-125, AS-128). Browser dozvoljava zvuk tek poslije klika,
// pa se AudioContext pravi i pokreće u activate(). „Aktivan“ je samo dok je context u stanju running.
export const NEW_ORDER_SOUND_URL = "/zvuk/nova-porudzbina.wav";

type ContextLike = {
  state: string;
  destination: unknown;
  resume: () => Promise<void>;
  close?: () => Promise<void>;
  decodeAudioData: (data: ArrayBuffer) => Promise<unknown>;
  createBufferSource: () => { buffer: unknown; connect: (d: unknown) => void; start: (when?: number) => void };
  onstatechange: (() => void) | null;
};

export type SoundEngineDeps = {
  createContext: () => ContextLike | null;
  loadSound: (url: string) => Promise<ArrayBuffer>;
};

export type SoundEngine = {
  isActive: () => boolean;
  /** Poziva se iz klika: pokreće context, učitava zvuk i pušta kratak probni signal. Vraća da li je zvuk aktivan. */
  activate: () => Promise<boolean>;
  /** Pušta signal nove porudžbine; ne radi ništa dok zvuk nije aktivan. Vraća da li je pušten. */
  play: () => boolean;
  subscribe: (cb: () => void) => () => void;
  dispose: () => void;
};

export function createSoundEngine(deps: SoundEngineDeps): SoundEngine {
  let ctx: ContextLike | null = null;
  let buffer: unknown = null;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());

  const playBuffer = () => {
    if (!ctx || !buffer || ctx.state !== "running") return false;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start();
    return true;
  };

  return {
    isActive: () => ctx?.state === "running",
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
      return ctx?.state === "running";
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
