// F055: podešavanje zvuka (AS-126, AS-127). Čiste funkcije + sigurno čitanje/pisanje u localStorage uređaja.
export const SOUND_SETTINGS_KEY = "staff-sound-settings";

export type SoundSettings = { muted: boolean; volume: number };

/** Podrazumijevano: uključen, puna jačina. */
export const DEFAULT_SOUND_SETTINGS: SoundSettings = { muted: false, volume: 1 };

export function clampVolume(v: unknown): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return DEFAULT_SOUND_SETTINGS.volume;
  return Math.min(1, Math.max(0, v));
}

/** Neispravan sadržaj (kvar, ručna izmjena) daje podrazumijevane vrijednosti, nikad grešku. */
export function parseSoundSettings(raw: string | null | undefined): SoundSettings {
  if (!raw) return { ...DEFAULT_SOUND_SETTINGS };
  try {
    const o = JSON.parse(raw) as unknown;
    if (!o || typeof o !== "object") return { ...DEFAULT_SOUND_SETTINGS };
    const r = o as Record<string, unknown>;
    return {
      muted: typeof r.muted === "boolean" ? r.muted : DEFAULT_SOUND_SETTINGS.muted,
      volume: clampVolume(r.volume),
    };
  } catch {
    return { ...DEFAULT_SOUND_SETTINGS };
  }
}

export function loadSoundSettings(storage?: Pick<Storage, "getItem"> | null): SoundSettings {
  try {
    const s = storage === undefined ? window.localStorage : storage;
    return parseSoundSettings(s?.getItem(SOUND_SETTINGS_KEY));
  } catch {
    return { ...DEFAULT_SOUND_SETTINGS };
  }
}

/** Vraća da li je upis uspio (blokirano skladište ne smije srušiti panel). */
export function saveSoundSettings(s: SoundSettings, storage?: Pick<Storage, "setItem"> | null): boolean {
  try {
    const st = storage === undefined ? window.localStorage : storage;
    if (!st) return false;
    st.setItem(SOUND_SETTINGS_KEY, JSON.stringify({ muted: s.muted, volume: clampVolume(s.volume) }));
    return true;
  } catch {
    return false;
  }
}
