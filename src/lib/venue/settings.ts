import { z } from "zod";
import { IMAGE_EXT, IMAGE_MAX_BYTES, sniffImageType } from "@/lib/menu/category-image";

/** AS-155/AS-157: dijeljena šema forme i servera (naziv lokala + glavna boja). */
export const VENUE_NAME_MAX = 120;
export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

/** Ponuđena paleta; vlasnik može upisati i bilo koju drugu boju (#rrggbb). */
export const BRAND_PALETTE = ["#f97316", "#dc2626", "#db2777", "#7c3aed", "#2563eb", "#0891b2", "#16a34a", "#ca8a04", "#78350f", "#111827"] as const;

export const venueSettingsSchema = z.object({
  name: z.string().transform((s) => s.trim()).pipe(z.string().min(1, "nameRequired").max(VENUE_NAME_MAX, "nameTooLong")),
  /** Prazan unos = bez posebne boje (meni koristi podrazumijevanu). */
  brandColor: z
    .string()
    .nullish()
    .transform((s) => (s ?? "").trim())
    .pipe(z.string().refine((s) => s === "" || HEX_COLOR.test(s), "colorInvalid"))
    .transform((s) => (s === "" ? null : s.toLowerCase())),
});

export type VenueSettingsErrorKey = "nameRequired" | "nameTooLong" | "colorInvalid" | "invalidInput" | "forbidden" | "notFound" | "generic";
export type VenueSettingsField = "name" | "brandColor";
export type VenueSettingsResult = { ok: true } | { ok: false; error: VenueSettingsErrorKey; field?: VenueSettingsField };

/** Čitljiva boja teksta na pozadini zadate boje (WCAG relativna luminansa); null/neispravno = null. */
export function readableTextColor(hex: string | null | undefined): "#ffffff" | "#111111" | null {
  if (!hex || !HEX_COLOR.test(hex)) return null;
  const lin = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const lum = 0.2126 * lin(1) + 0.7152 * lin(3) + 0.0722 * lin(5);
  // kontrast sa bijelim (1.05/(L+0.05)) naspram tamnim (L+0.05)/0.0575 (#111111)
  return 1.05 / (lum + 0.05) >= (lum + 0.05) / 0.0575 ? "#ffffff" : "#111111";
}

export type VenueSettingsDeps = {
  actor: () => Promise<{ venueId: string } | null>;
  update: (venueId: string, row: { name: string; brand_color: string | null }) => Promise<{ data: { id: string }[] | null; error: unknown }>;
};

export async function updateVenueSettings(deps: VenueSettingsDeps, raw: unknown): Promise<VenueSettingsResult> {
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const p = venueSettingsSchema.safeParse(raw);
  if (!p.success) {
    const m = p.error.issues[0]?.message;
    if (m === "nameRequired" || m === "nameTooLong") return { ok: false, error: m, field: "name" };
    if (m === "colorInvalid") return { ok: false, error: m, field: "brandColor" };
    return { ok: false, error: "invalidInput" };
  }
  const r = await deps.update(actor.venueId, { name: p.data.name, brand_color: p.data.brandColor });
  if (r.error) return { ok: false, error: "generic" };
  if (!r.data || r.data.length === 0) return { ok: false, error: "notFound" };
  return { ok: true };
}

// ── Logo (AS-156) ───────────────────────────────────────────────────────────

export type LogoErrorKey = "imageTooLarge" | "imageBadType" | "imageRequired" | "forbidden" | "notFound" | "generic";
export type LogoResult = { ok: true; url: string | null } | { ok: false; error: LogoErrorKey };

/** Putanja koju klijent smije poslati: samo folder tog lokala, `logo/<uuid>.<ext>`. */
export function logoPathRegex(venueId: string): RegExp {
  return new RegExp(`^${venueId}/logo/[0-9a-f-]{36}\\.(jpg|png|webp)$`);
}

export type LogoDeps = {
  actor: () => Promise<{ venueId: string } | null>;
  download: (path: string) => Promise<Uint8Array | null>;
  publicUrl: (path: string) => string;
  currentUrl: (venueId: string) => Promise<string | null>;
  setLogoUrl: (venueId: string, url: string | null) => Promise<{ data: { id: string }[] | null; error: unknown }>;
  removeObject: (path: string) => Promise<void>;
  pathFromUrl: (url: string) => string | null;
  /** Objekti u `<venue>/logo/` (putanja + vrijeme nastanka) — za čišćenje otpremljenih a nikad potvrđenih logoa. */
  listLogoObjects?: (venueId: string) => Promise<Array<{ path: string; createdAt: string | null }>>;
  now?: () => number;
  /** F200: greške čišćenja (listanje, ponovno čitanje) ne mijenjaju ishod, ali se prijavljuju. */
  reportError?: (e: unknown) => void;
};

/** Objekat mlađi od ovoga može biti tuđa otprema koja još čeka potvrdu (druga kartica) — ne dira se. */
export const LOGO_SWEEP_MIN_AGE_MS = 10 * 60_000;

/** Server: slika je već u Storage-u; provjerava putanju, stvarni tip (magic bytes) i veličinu pa upisuje URL. */
export async function confirmVenueLogo(deps: LogoDeps, path: unknown): Promise<LogoResult> {
  if (typeof path !== "string") return { ok: false, error: "imageRequired" };
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  if (!logoPathRegex(actor.venueId).test(path)) return { ok: false, error: "forbidden" };
  const bytes = await deps.download(path);
  if (!bytes) return { ok: false, error: "imageRequired" };
  const sniffed = sniffImageType(bytes);
  const bad: LogoErrorKey | null = bytes.length > IMAGE_MAX_BYTES ? "imageTooLarge" : !sniffed || !path.endsWith(`.${IMAGE_EXT[sniffed]}`) ? "imageBadType" : null;
  if (bad) {
    await removeUnlessInUse(deps, actor.venueId, path);
    return { ok: false, error: bad };
  }
  const old = await deps.currentUrl(actor.venueId).catch(() => null);
  const url = deps.publicUrl(path);
  const upd = await deps.setLogoUrl(actor.venueId, path);
  if (upd.error || !upd.data || upd.data.length === 0) {
    await removeUnlessInUse(deps, actor.venueId, path); // upis je možda ipak prošao (izgubljen odgovor)
    return { ok: false, error: upd.error ? "generic" : "notFound" };
  }
  // Upis je uspio: ništa odavde ne smije pretvoriti rezultat u grešku (čišćenje starog objekta je najbolji pokušaj).
  try {
    const oldPath = old ? deps.pathFromUrl(old) : null;
    if (oldPath && oldPath !== path) await removeUnlessInUse(deps, actor.venueId, oldPath);
  } catch {
    // zaostali stari objekat je bezopasan
  }
  await sweepUnreferencedLogos(deps, actor.venueId, path);
  return { ok: true, url };
}

/** Putanja koju baza trenutno referencira; čita se neposredno prije brisanja (druga potvrda je mogla upisati novu). */
async function storedLogoPath(deps: LogoDeps, venueId: string): Promise<string | null> {
  const url = await deps.currentUrl(venueId);
  return url ? deps.pathFromUrl(url) : null;
}

/** Briše objekat samo ako ga baza ne referencira; ako se to ne može provjeriti, ne briše ništa. */
async function removeUnlessInUse(deps: LogoDeps, venueId: string, path: string): Promise<void> {
  let used: string | null;
  try {
    used = await storedLogoPath(deps, venueId);
  } catch (e) {
    deps.reportError?.(e);
    return;
  }
  if (used !== path) await deps.removeObject(path);
}

/** Najbolji pokušaj: briše stare `<venue>/logo/*` objekte koje baza ne referencira (npr. potvrda je pukla pa klijent nije smio brisati). */
async function sweepUnreferencedLogos(deps: LogoDeps, venueId: string, keepPath: string): Promise<void> {
  try {
    if (!deps.listLogoObjects) return;
    const now = (deps.now ?? Date.now)();
    const objects = await deps.listLogoObjects(venueId);
    const inUse = await storedLogoPath(deps, venueId); // poslije listanja: pad čitanja prekida čišćenje
    for (const o of objects) {
      if (o.path === keepPath || o.path === inUse || !logoPathRegex(venueId).test(o.path)) continue;
      const created = o.createdAt ? Date.parse(o.createdAt) : Number.NaN;
      if (!Number.isFinite(created) || now - created < LOGO_SWEEP_MIN_AGE_MS) continue;
      try {
        await deps.removeObject(o.path);
      } catch {
        // sljedeće potvrđivanje pokušava ponovo
      }
    }
  } catch (e) {
    deps.reportError?.(e); // čišćenje nikad ne mijenja ishod uspješnog upisa
  }
}

/** Uklanja logo (URL u bazi + objekat u Storage-u). */
export async function removeVenueLogo(deps: LogoDeps): Promise<LogoResult> {
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const old = await deps.currentUrl(actor.venueId).catch(() => null);
  const upd = await deps.setLogoUrl(actor.venueId, null);
  if (upd.error) return { ok: false, error: "generic" };
  if (!upd.data || upd.data.length === 0) return { ok: false, error: "notFound" };
  try {
    const oldPath = old ? deps.pathFromUrl(old) : null;
    if (oldPath) await removeUnlessInUse(deps, actor.venueId, oldPath);
  } catch {
    // zaostali objekat je bezopasan
  }
  return { ok: true, url: null };
}
