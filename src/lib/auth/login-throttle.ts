// Jednostavno ograničenje neuspjelih prijava po identifikatoru (u memoriji procesa; best-effort).
// Supabase Auth na hosted projektu nema dokumentovan limit za prijavu lozinkom (samo email/OTP/verify/refresh/MFA/anonimno).
export const MAX_FAILURES = 10;
export const WINDOW_MS = 15 * 60 * 1000;
const MAX_KEYS = 5000;

const failures = new Map<string, number[]>();

const keyOf = (identifier: string) => identifier.trim().toLowerCase().slice(0, 254);

function recent(key: string, now: number): number[] {
  const list = (failures.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length) failures.set(key, list);
  else failures.delete(key);
  return list;
}

export function isThrottled(identifier: string, now = Date.now()): boolean {
  return recent(keyOf(identifier), now).length >= MAX_FAILURES;
}

export function recordFailure(identifier: string, now = Date.now()): void {
  const key = keyOf(identifier);
  if (!failures.has(key) && failures.size >= MAX_KEYS) failures.delete(failures.keys().next().value as string);
  failures.set(key, [...recent(key, now), now]);
}

export function clearFailures(identifier: string): void {
  failures.delete(keyOf(identifier));
}
