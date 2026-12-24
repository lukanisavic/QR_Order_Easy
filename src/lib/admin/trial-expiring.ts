import type { VenueRow } from "@/lib/admin/venues";

export const EXPIRING_DAYS = 7;
const DAY_MS = 86_400_000;

export type ExpiringVenue = { id: string; name: string; kind: "trial" | "paid"; expiresOn: string };

/** Datum (YYYY-MM-DD) u Europe/Podgorica za dati trenutak. */
export function podgoricaDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Podgorica", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export function addDaysYmd(ymd: string, days: number): string {
  return new Date(Date.parse(`${ymd}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Posljednja milisekunda datuma (YYYY-MM-DD) u Europe/Podgorica (uzima u obzir ljetnje računanje vremena). */
export function endOfPodgoricaDay(ymd: string): Date {
  const guess = Date.parse(`${ymd}T23:59:59.999Z`);
  let ts = guess;
  for (let i = 0; i < 2; i++) {
    const wall = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Podgorica", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(new Date(ts));
    const g = (t: string) => Number(wall.find((p) => p.type === t)!.value);
    const asUtc = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second"), 999);
    ts += guess - asUtc;
  }
  return new Date(ts);
}

/**
 * Lokali čija proba (status trial) ili plaćeni period (status active, paid_until) ističe
 * od danas do +7 dana (uključivo, po datumu u Europe/Podgorica); sortirano po datumu isteka.
 */
export function expiringVenues(
  venues: Pick<VenueRow, "id" | "name" | "status" | "trial_ends_at" | "paid_until">[],
  now: Date = new Date(),
): ExpiringVenue[] {
  const from = podgoricaDate(now);
  const to = addDaysYmd(from, EXPIRING_DAYS);
  const out: ExpiringVenue[] = [];
  for (const v of venues) {
    if (v.status === "trial" && v.trial_ends_at) {
      const t = Date.parse(v.trial_ends_at);
      if (Number.isNaN(t) || t < now.getTime()) continue;
      const day = podgoricaDate(new Date(t));
      if (day <= to) out.push({ id: v.id, name: v.name, kind: "trial", expiresOn: day });
    } else if (v.status === "active" && v.paid_until) {
      const day = v.paid_until.slice(0, 10);
      if (day >= from && day <= to) out.push({ id: v.id, name: v.name, kind: "paid", expiresOn: day });
    }
  }
  return out.sort((a, b) => a.expiresOn.localeCompare(b.expiresOn) || a.name.localeCompare(b.name, "sr-Latn"));
}

/** PostgREST `or` filter koji na bazi sužava izbor na kandidate za istek (isti prozor kao expiringVenues). */
export function expiringDbFilter(now: Date = new Date()): string {
  const to = addDaysYmd(podgoricaDate(now), EXPIRING_DAYS);
  return `and(status.eq.trial,trial_ends_at.lte.${endOfPodgoricaDay(to).toISOString()}),and(status.eq.active,paid_until.lte.${to})`;
}
