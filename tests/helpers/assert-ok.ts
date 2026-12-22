import { expect } from "vitest";

/** Tvrdi da je rezultat `{ ok: true }` (tvrdi i tip); neuspjeh obara test umjesto da preskoči provjere. */
export function assertOk<T extends { ok: boolean }>(r: T): asserts r is Extract<T, { ok: true }> {
  expect(r.ok, JSON.stringify(r)).toBe(true);
}
