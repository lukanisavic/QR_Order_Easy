import { z } from "zod";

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
  | { status: "trial" | "active" }
  | { status: "active"; paid_until: string };

export function isRealDate(s: string): boolean {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Ponovno uključivanje vraća "Aktivan" ako je lokal ranije plaćao, inače "Proba". */
export function enableStatus(paidUntil: string | null): "active" | "trial" {
  return paidUntil ? "active" : "trial";
}

type VenueSnapshot = { status: string; paid_until: string | null };
type UpdateResult = { data: { id: string }[] | null; error: unknown };
export type PlanDeps = {
  isSuperadmin: () => Promise<boolean>;
  getVenue: (venueId: string) => Promise<{ data: VenueSnapshot | null; error: unknown }>;
  /** Mijenja samo lokal koji je i dalje u jednom od `fromStatuses` (zaštita od trke). */
  update: (venueId: string, patch: VenuePlanPatch, fromStatuses: string[]) => Promise<UpdateResult>;
};

const CHANGEABLE = ["trial", "active", "disabled"];

export async function changeVenuePlan(deps: PlanDeps, raw: unknown): Promise<VenuePlanResult> {
  const p = venuePlanSchema.safeParse(raw);
  if (!p.success) {
    const dateIssue = p.error.issues.some((i) => i.message === "invalidDate");
    return { ok: false, error: dateIssue ? "invalidDate" : "invalidInput" };
  }
  const input = p.data;
  if (input.change === "markPaid" && !isRealDate(input.paidUntil)) return { ok: false, error: "invalidDate" };
  if (!(await deps.isSuperadmin())) return { ok: false, error: "forbidden" };
  const cur = await deps.getVenue(input.venueId);
  if (cur.error) return { ok: false, error: "generic" };
  if (!cur.data || !CHANGEABLE.includes(cur.data.status)) return { ok: false, error: "notChangeable" };
  const patch: VenuePlanPatch =
    input.change === "disable"
      ? { status: "disabled" }
      : input.change === "enable"
        ? { status: enableStatus(cur.data.paid_until) }
        : { status: "active", paid_until: input.paidUntil };
  const r = await deps.update(input.venueId, patch, CHANGEABLE);
  if (r.error) return { ok: false, error: "generic" };
  if (!r.data || r.data.length === 0) return { ok: false, error: "notChangeable" };
  return { ok: true, change: input.change };
}
