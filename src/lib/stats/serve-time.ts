import type { VenueTotals } from "./aggregate";

// F070: prosječno vrijeme od slanja porudžbine do statusa Posluženo. Računa se iz dnevnih redova (F067);
// odbijene porudžbine nisu u zbiru sekundi ni u broju posluženih, pa ne utiču na prosjek.

/** Prosjek u sekundama preko više razdoblja (ponderisan brojem posluženih); null kad nema posluženih. */
export function avgServeSecondsOf(totals: readonly VenueTotals[]): number | null {
  let served = 0;
  let sum = 0;
  for (const t of totals) {
    served += t.served;
    sum += t.serveSecondsSum;
  }
  return served > 0 ? sum / served : null;
}

/** Sekunde u minute sa jednom decimalom (npr. 300 -> 5, 330 -> 5.5); null ostaje null. */
export function toServeMinutes(seconds: number | null): number | null {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return null;
  return Math.round(seconds / 6) / 10;
}
