// F225: zaštita testova koji diraju opasne putanje baze (čišćenje svih lokala, brisanje "siročadi", katalog).
// .env na ovom računaru pokazuje na PRODUKCIJU, pa se takvi testovi puštaju samo na lokalnom steku.
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

export function isLocalSupabaseUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    return LOCAL_HOSTS.includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

/**
 * Da li opasan test smije da se pokrene. Udaljena baza samo uz izričitu dozvolu (permitVar=1).
 * U CI-ju test je obavezan: umjesto tihog preskakanja baca grešku.
 */
export function dangerousTestAllowed(env: Record<string, string | undefined>, permitVar?: string): boolean {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const allowed = isLocalSupabaseUrl(url) || Boolean(url && permitVar && env[permitVar] === "1");
  if (!allowed && env.CI) throw new Error("U CI-ju ovaj test mora da se izvrši na lokalnom Supabase steku (NEXT_PUBLIC_SUPABASE_URL nije lokalan).");
  return allowed;
}

/**
 * Direktna veza na bazu (psql) postoji samo za lokalni stek; udaljena adresa se nikad ne prihvata.
 * libpq parametri u upitu i više od jednog "@" mogu preusmjeriti vezu, pa se i to odbija.
 */
export function localDbUrl(env: Record<string, string | undefined>): string | null {
  const s = env.SUPABASE_DB_URL;
  const ok = Boolean(s) && !s!.includes("?") && !s!.includes("#") && s!.split("@").length <= 2 && isLocalSupabaseUrl(s);
  if (!ok && env.CI) throw new Error("U CI-ju SUPABASE_DB_URL mora pokazivati na lokalni stek (vidi scripts/ci-supabase-env.sh).");
  return ok ? s! : null;
}
