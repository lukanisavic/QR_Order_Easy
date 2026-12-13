import type { RegisterResult } from "@/lib/auth/register-schema";
import { trialEndsFrom } from "./venue-decision";

export type CreateVenueResult = RegisterResult | { ok: false; error: "forbidden"; field?: undefined };

export type CreateVenueDeps = {
  isSuperadmin: () => Promise<boolean>;
  /** Kreira vlasnika + lokal; `approvedTrialEndsAt` znači da je lokal odmah odobren. */
  register: (raw: unknown, opts: { approvedTrialEndsAt: string }) => Promise<RegisterResult>;
  now: () => Date;
};

/** Superadmin kreira lokal sa vlasnikom; lokal je odmah odobren (proba 30 dana). Validaciju radi dijeljena register šema. */
export async function createVenueByAdmin(deps: CreateVenueDeps, raw: unknown): Promise<CreateVenueResult> {
  if (!(await deps.isSuperadmin())) return { ok: false, error: "forbidden" };
  return deps.register(raw, { approvedTrialEndsAt: trialEndsFrom(deps.now()) });
}
