import { EXPIRING_DAYS, podgoricaDate } from "@/lib/admin/trial-expiring";

export type TrialState =
  | { kind: "none" }
  | { kind: "running"; daysLeft: number; warn: boolean }
  | { kind: "expired"; daysAgo: number };

const DAY_MS = 86_400_000;
const dayNumber = (ymd: string) => Math.round(Date.parse(`${ymd}T00:00:00Z`) / DAY_MS);

/**
 * Preostali dani probe po kalendarskim danima u Europe/Podgorica (isto vrijeme kao Belgrade):
 * dan isteka = 0 preostalih (još važi tog dana), upozorenje od 7 dana prije isteka.
 * Istek ne mijenja pristup — samo se prikazuje poruka (AS-160).
 */
export function trialState(status: string | null | undefined, trialEndsAt: string | null | undefined, now: Date = new Date()): TrialState {
  if (status !== "trial" || !trialEndsAt) return { kind: "none" };
  const end = new Date(trialEndsAt);
  if (Number.isNaN(end.getTime())) return { kind: "none" };
  const diff = dayNumber(podgoricaDate(end)) - dayNumber(podgoricaDate(now));
  if (diff < 0) return { kind: "expired", daysAgo: -diff };
  return { kind: "running", daysLeft: diff, warn: diff <= EXPIRING_DAYS };
}
