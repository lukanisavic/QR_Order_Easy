import type { VenueRow } from "@/lib/admin/venues";

export const EXPIRING_DAYS = 7;
const DAY_MS = 86_400_000;

export type ExpiringVenue = { id: string; name: string; kind: "trial" | "paid"; expiresOn: string };

/** Datum (YYYY-MM-DD) u Europe/Podgorica za dati trenutak. */
export function podgoricaDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Podgorica", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

function addDays(ymd: string, days: number): string {
  return new Date(Date.parse(`${ymd}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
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
  const to = addDays(from, EXPIRING_DAYS);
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
