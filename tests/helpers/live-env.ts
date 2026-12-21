// F167: koje varijable su obavezne za žive testove i kada njihov izostanak mora srušiti pokretanje (a ne tiho preskočiti testove).
export const LIVE_ENV_VARS = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY"] as const;

export function missingLiveEnv(env: Record<string, string | undefined>): string[] {
  return LIVE_ENV_VARS.filter((n) => !env[n] || env[n]!.trim() === "");
}

/** Živa baza je obavezna u CI-ju sa pravom bazom (CI + CI_REAL_DB=1) ili kad je izričito traženo (REQUIRE_LIVE=1). */
export function liveRequired(env: Record<string, string | undefined>): boolean {
  return env.REQUIRE_LIVE === "1" || (Boolean(env.CI) && env.CI_REAL_DB === "1");
}

/** Vraća poruku greške ako je živa baza obavezna a varijable nedostaju; inače null. */
export function liveEnvProblem(env: Record<string, string | undefined>): string | null {
  const missing = missingLiveEnv(env);
  return liveRequired(env) && missing.length > 0 ? `Živa baza je obavezna, nedostaju varijable: ${missing.join(", ")}` : null;
}
