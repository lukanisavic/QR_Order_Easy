import { z } from "zod";
import { endOfPodgoricaDay, podgoricaDate, addDaysYmd } from "@/lib/admin/trial-expiring";

export const TRIAL_DAYS = 30;

export const venueDecisionSchema = z.object({
  venueId: z.string().uuid("invalidInput"),
  decision: z.enum(["approve", "reject"], { message: "invalidInput" }),
});
export type VenueDecisionInput = z.infer<typeof venueDecisionSchema>;

export type VenueDecisionErrorKey = "invalidInput" | "forbidden" | "notPending" | "generic";
export type VenueDecisionResult =
  | { ok: true; decision: "approve" | "reject" }
  | { ok: false; error: VenueDecisionErrorKey };

/** Probni period traje 30 dana od dana odobrenja i ističe krajem tog dana po Europe/Podgorica (ne 30×24h UTC). */
export function trialEndsFrom(now: Date): string {
  return endOfPodgoricaDay(addDaysYmd(podgoricaDate(now), TRIAL_DAYS)).toISOString();
}

/** Polja koja se mijenjaju pri odluci; ništa drugo se ne dira. */
export function decisionPatch(decision: "approve" | "reject", now: Date) {
  return decision === "approve"
    ? { status: "trial" as const, trial_ends_at: trialEndsFrom(now) }
    : { status: "rejected" as const };
}

type UpdateResult = { data: { id: string }[] | null; error: unknown };
export type DecisionDeps = {
  isSuperadmin: () => Promise<boolean>;
  /** Mijenja samo lokal u statusu "pending"; vraća izmijenjene redove. */
  updatePending: (venueId: string, patch: ReturnType<typeof decisionPatch>) => Promise<UpdateResult>;
  now: () => Date;
};

export async function decideVenue(deps: DecisionDeps, raw: unknown): Promise<VenueDecisionResult> {
  const p = venueDecisionSchema.safeParse(raw);
  if (!p.success) return { ok: false, error: "invalidInput" };
  if (!(await deps.isSuperadmin())) return { ok: false, error: "forbidden" };
  const { data, error } = await deps.updatePending(p.data.venueId, decisionPatch(p.data.decision, deps.now()));
  if (error) return { ok: false, error: "generic" };
  if (!data || data.length === 0) return { ok: false, error: "notPending" };
  return { ok: true, decision: p.data.decision };
}
