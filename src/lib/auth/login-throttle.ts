import type { SupabaseClient } from "@supabase/supabase-js";

// Zajednicko (Postgres) ograničenje pokušaja: drži se kroz više serverless instanci i ne može se isprazniti
// izbacivanjem ključeva. Brojači: (identifikator + IP), sam IP (širi), sam identifikator (najširi).
// Brojač po ključu blokira samo IP-ove koji su taj ključ već pokušavali: "čist" IP žrtve nije zaključan tuđim pokušajima.
// Provjera i upis su jedan atomski korak (auth_throttle_hit), pa paralelni zahtjevi ne mogu preći limit.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AdminClient = SupabaseClient<any, "public", any>;

export type ThrottleRule = { scope: string; maxPair: number; maxIp: number; maxKey: number; windowSeconds: number };

export const LOGIN_RULE: ThrottleRule = { scope: "login", maxPair: 10, maxIp: 50, maxKey: 100, windowSeconds: 15 * 60 };
// Registracija se broji po svakom pokušaju s validnom formom (ne samo neuspjelom).
export const REGISTER_RULE: ThrottleRule = { scope: "register", maxPair: 5, maxIp: 20, maxKey: 10, windowSeconds: 60 * 60 };

export const normalizeKey = (identifier: string) => identifier.trim().toLowerCase().slice(0, 254);

function check(error: { message: string } | null, what: string) {
  if (error) throw new Error(`auth throttle ${what}: ${error.message}`);
}

/** Baca grešku ako skladište nije dostupno; pozivalac odlučuje fail-open/closed. */
export async function isThrottled(admin: AdminClient, rule: ThrottleRule, identifier: string, ip: string): Promise<boolean> {
  const { data, error } = await admin.rpc("auth_throttle_blocked", {
    p_scope: rule.scope,
    p_key: normalizeKey(identifier),
    p_ip: ip,
    p_max_pair: rule.maxPair,
    p_max_ip: rule.maxIp,
    p_max_key: rule.maxKey,
    p_window_seconds: rule.windowSeconds,
  });
  check(error, "check");
  return data === true;
}

/** Atomski: provjeri i, ako nije blokirano, upiši pokušaj. true = blokirano (ništa nije upisano). Baca ako skladište nije dostupno. */
export async function hitThrottle(admin: AdminClient, rule: ThrottleRule, identifier: string, ip: string): Promise<boolean> {
  const { data, error } = await admin.rpc("auth_throttle_hit", {
    p_scope: rule.scope,
    p_key: normalizeKey(identifier),
    p_ip: ip,
    p_max_pair: rule.maxPair,
    p_max_ip: rule.maxIp,
    p_max_key: rule.maxKey,
    p_window_seconds: rule.windowSeconds,
  });
  check(error, "hit");
  return data === true;
}

export async function recordAttempt(admin: AdminClient, rule: ThrottleRule, identifier: string, ip: string): Promise<void> {
  const { error } = await admin.rpc("auth_throttle_record", { p_scope: rule.scope, p_key: normalizeKey(identifier), p_ip: ip });
  check(error, "record");
}

export async function clearAttempts(admin: AdminClient, rule: ThrottleRule, identifier: string, ip: string): Promise<void> {
  const { error } = await admin.rpc("auth_throttle_clear", { p_scope: rule.scope, p_key: normalizeKey(identifier), p_ip: ip });
  check(error, "clear");
}
