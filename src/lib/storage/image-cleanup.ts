/**
 * F207 (AS-067, AS-156): slika koju baza možda pokazuje se nikad ne briše.
 * Zajedničko za logo i slike kategorija; koristi ga i browser i server, pa ne uvozi ništa serversko.
 */

/** Objekat mlađi od ovoga može biti tuđa otprema koja još čeka potvrdu (druga kartica) — ne dira se. */
export const SWEEP_MIN_AGE_MS = 10 * 60_000;

/**
 * Browser briše otpremljeni objekat samo kad server sigurno nije ništa upisao jer je odbio sam sadržaj ili ulaz.
 * Svaki drugi (opšti ili izgubljen) odgovor ostavlja objekat serverskom čišćenju.
 */
export function isDefiniteRefusal(error: string): boolean {
  return error === "imageTooLarge" || error === "imageBadType" || error === "invalidInput";
}

export type StoredObject = { path: string; createdAt: string | null };

export type CleanupDeps = {
  removeObject: (path: string) => Promise<void>;
  now?: () => number;
  /** Greške čišćenja ne mijenjaju ishod, ali se prijavljuju. */
  reportError?: (e: unknown) => void;
};

/** Briše objekat samo ako ga baza ne referencira; ako se to ne može provjeriti, ne briše ništa. */
export async function removeUnlessInUse(deps: CleanupDeps, storedPath: () => Promise<string | null>, path: string): Promise<void> {
  let used: string | null;
  try {
    used = await storedPath();
  } catch (e) {
    deps.reportError?.(e);
    return;
  }
  if (used !== path) await deps.removeObject(path);
}

/**
 * Najbolji pokušaj: briše stare objekte jednog foldera koje baza ne referencira (npr. potvrda je pukla pa klijent nije
 * smio brisati). `inUse` se čita poslije listanja; greška ili `null` (stanje nepouzdano) prekida čišćenje.
 */
export async function sweepOrphans(
  deps: CleanupDeps,
  opts: { list: () => Promise<StoredObject[]>; inUse: () => Promise<ReadonlySet<string> | null>; pattern: RegExp; keepPath: string },
): Promise<void> {
  try {
    const now = (deps.now ?? Date.now)();
    const objects = await opts.list();
    const inUse = await opts.inUse();
    if (!inUse) return;
    for (const o of objects) {
      if (o.path === opts.keepPath || inUse.has(o.path) || !opts.pattern.test(o.path)) continue;
      const created = o.createdAt ? Date.parse(o.createdAt) : Number.NaN;
      if (!Number.isFinite(created) || now - created < SWEEP_MIN_AGE_MS) continue;
      try {
        await deps.removeObject(o.path);
      } catch (e) {
        deps.reportError?.(e); // sljedeće potvrđivanje pokušava ponovo
      }
    }
  } catch (e) {
    deps.reportError?.(e); // čišćenje nikad ne mijenja ishod uspješnog upisa
  }
}
