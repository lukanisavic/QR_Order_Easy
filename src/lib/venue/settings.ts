import { z } from "zod";
import { MENU_GROUPS, type MenuGroup } from "@/lib/menu/groups";
import { IMAGE_EXT, IMAGE_MAX_BYTES, sniffImageType } from "@/lib/menu/category-image";
import { removeUnlessInUse, sweepOrphans, SWEEP_MIN_AGE_MS } from "@/lib/storage/image-cleanup";

/** AS-155/AS-157: dijeljena šema forme i servera (naziv lokala + glavna boja). */
export const VENUE_NAME_MAX = 120;
export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

/** Ponuđena paleta; vlasnik može upisati i bilo koju drugu boju (#rrggbb). */
export const BRAND_PALETTE = ["#f2a534", "#dc2626", "#db2777", "#7c3aed", "#2563eb", "#0891b2", "#16a34a", "#ca8a04", "#78350f", "#111827"] as const;

export const venueSettingsSchema = z.object({
  name: z.string().transform((s) => s.trim()).pipe(z.string().min(1, "nameRequired").max(VENUE_NAME_MAX, "nameTooLong")),
  /** Prazan unos = bez posebne boje (meni koristi podrazumijevanu). */
  brandColor: z
    .string()
    .nullish()
    .transform((s) => (s ?? "").trim())
    .pipe(z.string().refine((s) => s === "" || HEX_COLOR.test(s), "colorInvalid"))
    .transform((s) => (s === "" ? null : s.toLowerCase())),
  /** F214 (AS-200): grupa na kojoj se otvara meni gosta; izostavljeno = ne mijenja se. */
  firstMenuGroup: z.enum(MENU_GROUPS).optional(),
});

export type VenueSettingsErrorKey = "nameRequired" | "nameTooLong" | "colorInvalid" | "invalidInput" | "forbidden" | "notFound" | "generic";
export type VenueSettingsField = "name" | "brandColor";
export type VenueSettingsResult = { ok: true } | { ok: false; error: VenueSettingsErrorKey; field?: VenueSettingsField };

/** Tamnobraon tekst menija gosta (design/Main.dc.html). */
export const BRAND_TEXT_DARK = "#3b2015";

export type ReadableTextColor = "#ffffff" | typeof BRAND_TEXT_DARK | "#000000";

/** WCAG relativna luminansa; hex mora biti oblika #rrggbb. */
function luminance(hex: string): number {
  const lin = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(1) + 0.7152 * lin(3) + 0.0722 * lin(5);
}

/** WCAG kontrast dvije boje (#rrggbb), od 1 do 21. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * F216 (AS-204): boja teksta na pozadini zadate boje, sa kontrastom najmanje 4,5:1 za svaku boju; null/neispravno = null.
 * Bijela ili tamnobraon (koja je čitljivija). Za srednje tonove kod kojih nijedna ne stiže do 4,5 koristi se crna: tamo gdje
 * bijela pada ispod 4,5, crna uvijek ima više od 4,6, pa se boja lokala nikad ne mora mijenjati.
 */
export function readableTextColor(hex: string | null | undefined): ReadableTextColor | null {
  if (!hex || !HEX_COLOR.test(hex)) return null;
  const white = contrastRatio(hex, "#ffffff");
  const brown = contrastRatio(hex, BRAND_TEXT_DARK);
  if (Math.max(white, brown) < 4.5) return "#000000";
  return white >= brown ? "#ffffff" : BRAND_TEXT_DARK;
}

export type VenueSettingsDeps = {
  actor: () => Promise<{ venueId: string } | null>;
  update: (venueId: string, row: { name: string; brand_color: string | null; first_menu_group?: MenuGroup }) => Promise<{ data: { id: string }[] | null; error: unknown }>;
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
  const { name, brandColor, firstMenuGroup } = p.data;
  const r = await deps.update(actor.venueId, { name, brand_color: brandColor, ...(firstMenuGroup && { first_menu_group: firstMenuGroup }) });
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

export const LOGO_SWEEP_MIN_AGE_MS = SWEEP_MIN_AGE_MS;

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
  const storedPath = () => storedLogoPath(deps, actor.venueId);
  if (bad) {
    await removeUnlessInUse(deps, storedPath, path);
    return { ok: false, error: bad };
  }
  const old = await deps.currentUrl(actor.venueId).catch((e) => {
    deps.reportError?.(e);
    return null;
  });
  const url = deps.publicUrl(path);
  const upd = await deps.setLogoUrl(actor.venueId, path);
  // Greška upisa: odgovor je možda izgubljen, a upis prošao ili još traje. Objekat ostaje serverskom čišćenju.
  if (upd.error) return { ok: false, error: "generic" };
  if (!upd.data || upd.data.length === 0) {
    await removeUnlessInUse(deps, storedPath, path);
    return { ok: false, error: "notFound" };
  }
  // Upis je uspio: ništa odavde ne smije pretvoriti rezultat u grešku (čišćenje starog objekta je najbolji pokušaj).
  try {
    const oldPath = old ? deps.pathFromUrl(old) : null;
    if (oldPath && oldPath !== path) await removeUnlessInUse(deps, storedPath, oldPath);
  } catch (e) {
    deps.reportError?.(e); // zaostali stari objekat je bezopasan
  }
  await sweepUnreferencedLogos(deps, actor.venueId, path);
  return { ok: true, url };
}

/** Putanja koju baza trenutno referencira; čita se neposredno prije brisanja (druga potvrda je mogla upisati novu). */
async function storedLogoPath(deps: LogoDeps, venueId: string): Promise<string | null> {
  const url = await deps.currentUrl(venueId);
  return url ? deps.pathFromUrl(url) : null;
}

/** Stari `<venue>/logo/*` objekti koje baza ne referencira. */
async function sweepUnreferencedLogos(deps: LogoDeps, venueId: string, keepPath: string): Promise<void> {
  const { listLogoObjects } = deps;
  if (!listLogoObjects) return;
  await sweepOrphans(deps, {
    list: () => listLogoObjects(venueId),
    inUse: async () => {
      const used = await storedLogoPath(deps, venueId);
      return new Set(used ? [used] : []);
    },
    pattern: logoPathRegex(venueId),
    keepPath,
  });
}

/** Uklanja logo (URL u bazi + objekat u Storage-u). */
export async function removeVenueLogo(deps: LogoDeps): Promise<LogoResult> {
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const old = await deps.currentUrl(actor.venueId).catch((e) => {
    deps.reportError?.(e);
    return null;
  });
  const upd = await deps.setLogoUrl(actor.venueId, null);
  if (upd.error) return { ok: false, error: "generic" };
  if (!upd.data || upd.data.length === 0) return { ok: false, error: "notFound" };
  try {
    const oldPath = old ? deps.pathFromUrl(old) : null;
    if (oldPath) await removeUnlessInUse(deps, () => storedLogoPath(deps, actor.venueId), oldPath);
  } catch (e) {
    deps.reportError?.(e); // zaostali objekat je bezopasan
  }
  return { ok: true, url: null };
}
