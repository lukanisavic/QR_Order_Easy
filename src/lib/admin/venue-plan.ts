import { z } from "zod";
import { trialEndsFrom } from "./venue-decision";

export const venuePlanSchema = z.discriminatedUnion("change", [
  z.object({ venueId: z.string().uuid("invalidInput"), change: z.literal("disable") }),
  z.object({ venueId: z.string().uuid("invalidInput"), change: z.literal("enable") }),
  z.object({
    venueId: z.string().uuid("invalidInput"),
    change: z.literal("markPaid"),
    paidUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "invalidDate"),
  }),
]);
export type VenuePlanInput = z.infer<typeof venuePlanSchema>;

export type VenuePlanErrorKey = "invalidInput" | "invalidDate" | "forbidden" | "notChangeable" | "generic";
export type VenuePlanResult = { ok: true; change: VenuePlanInput["change"] } | { ok: false; error: VenuePlanErrorKey };

/** Samo status (i datum "plaćeno do") se mijenja; podaci lokala se nikad ne diraju. */
export type VenuePlanPatch =
  | { status: "disabled" }
  | { status: "active" }
  | { status: "trial"; trial_ends_at?: string }
  | { status: "active"; paid_until: string };

export function isRealDate(s: string): boolean {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Datum (YYYY-MM-DD) u Europe/Podgorica za dati trenutak. */
export function podgoricaToday(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Podgorica", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Najviše koliko godina unaprijed superadmin može upisati "plaćeno do" (F177/AS-187: štiti od tipfelera tipa 2999). */
export const MAX_PAID_YEARS = 10;

/** Najkasniji dozvoljen datum "plaćeno do" za dati današnji datum (YYYY-MM-DD, 29. 2. se svodi na 28. 2.). */
export function maxPaidUntil(today: string): string {
  const [y, m, d] = today.split("-").map(Number);
  const ty = y + MAX_PAID_YEARS;
  const day = m === 2 && d === 29 ? 28 : d;
  return `${String(ty).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Ponovno uključivanje vraća "Aktivan" samo ako plaćeni period nije istekao (paid_until >= danas), inače "Proba". */
export function enableStatus(paidUntil: string | null, today: string): "active" | "trial" {
  return paidUntil && paidUntil.slice(0, 10) >= today ? "active" : "trial";
}

/**
 * Ponovno uključivanje na probu: ako je stari trial_ends_at prazan ili već istekao (po danu u Europe/Podgorica),
 * lokal dobija novu probu (30 dana od danas); ako proba još traje, ostaje stari datum.
 */
export function enableTrialEnds(trialEndsAt: string | null, today: string, now: Date): string | undefined {
  if (trialEndsAt) {
    const end = new Date(trialEndsAt);
    if (!Number.isNaN(end.getTime()) && podgoricaToday(end) >= today) return undefined;
  }
  return trialEndsFrom(now);
}

function enablePatch(v: VenueSnapshot, today: string, now: Date): VenuePlanPatch {
  const status = enableStatus(v.paid_until, today);
  if (status === "active") return { status };
  const ends = enableTrialEnds(v.trial_ends_at ?? null, today, now);
  return ends ? { status, trial_ends_at: ends } : { status };
}

/** Iz kojih statusa je koja promjena dozvoljena. */
export const ALLOWED_FROM: Record<VenuePlanInput["change"], string[]> = {
  disable: ["trial", "active"],
  enable: ["disabled"],
  markPaid: ["trial", "active"],
};

type VenueSnapshot = { status: string; paid_until: string | null; trial_ends_at?: string | null };
type UpdateResult = { data: { id: string }[] | null; error: unknown };
export type PlanDeps = {
  isSuperadmin: () => Promise<boolean>;
  now?: () => Date;
  getVenue: (venueId: string) => Promise<{ data: VenueSnapshot | null; error: unknown }>;
  /** Mijenja samo lokal koji je i dalje u jednom od `fromStatuses` (zaštita od trke). */
  update: (venueId: string, patch: VenuePlanPatch, fromStatuses: string[]) => Promise<UpdateResult>;
};

export async function changeVenuePlan(deps: PlanDeps, raw: unknown): Promise<VenuePlanResult> {
  // Uloga se provjerava prije ikakve validacije (i datuma): ne-superadmin uvijek dobija "forbidden".
  if (!(await deps.isSuperadmin())) return { ok: false, error: "forbidden" };
  const p = venuePlanSchema.safeParse(raw);
  if (!p.success) {
    const dateIssue = p.error.issues.some((i) => i.message === "invalidDate");
    return { ok: false, error: dateIssue ? "invalidDate" : "invalidInput" };
  }
  const input = p.data;
  if (input.change === "markPaid" && !isRealDate(input.paidUntil)) return { ok: false, error: "invalidDate" };
  const now = deps.now ? deps.now() : new Date();
  const today = podgoricaToday(now);
  if (input.change === "markPaid" && (input.paidUntil < today || input.paidUntil > maxPaidUntil(today))) return { ok: false, error: "invalidDate" };
  const cur = await deps.getVenue(input.venueId);
  if (cur.error) return { ok: false, error: "generic" };
  if (!cur.data || !ALLOWED_FROM[input.change].includes(cur.data.status)) return { ok: false, error: "notChangeable" };
  const patch: VenuePlanPatch =
    input.change === "disable"
      ? { status: "disabled" }
      : input.change === "enable"
        ? enablePatch(cur.data, today, now)
        : { status: "active", paid_until: input.paidUntil };
  const r = await deps.update(input.venueId, patch, ALLOWED_FROM[input.change]);
  if (r.error) return { ok: false, error: "generic" };
  if (!r.data || r.data.length === 0) return { ok: false, error: "notChangeable" };
  return { ok: true, change: input.change };
}
