// F058: označavanje poziva/plaćanja kao riješenog (čista logika; zod šema dijeljena sa serverom).
import { z } from "zod";
import type { StaffRequest } from "@/lib/staff/requests";

export const resolveRequestSchema = z.object({ requestId: z.string().uuid() });

export type RequestActionError = "invalid_input" | "forbidden" | "not_found" | "already_resolved" | "generic";

export type RequestActionResult = { ok: true; request: StaffRequest | null } | { ok: false; error: RequestActionError };

export type RequestActionDeps = {
  actor: () => Promise<{ venueId: string } | null>;
  /** Uslovna izmjena (samo ako je još otvoren); vraća broj izmijenjenih redova. Baza upisuje ko je i kad riješio. */
  resolve: (venueId: string, requestId: string) => Promise<{ count: number; error: unknown }>;
  /** Ponovno čitanje zahtjeva (u lokalu aktera). */
  fetchRequest: (venueId: string, requestId: string) => Promise<StaffRequest | null>;
  reportError?: (e: unknown) => void;
};

export async function resolveRequest(deps: RequestActionDeps, raw: unknown): Promise<RequestActionResult> {
  const p = resolveRequestSchema.safeParse(raw);
  if (!p.success) return { ok: false, error: "invalid_input" };
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const res = await deps.resolve(actor.venueId, p.data.requestId);
  if (res.error) return { ok: false, error: "generic" };
  let current: StaffRequest | null = null;
  try {
    current = await deps.fetchRequest(actor.venueId, p.data.requestId);
  } catch (e) {
    deps.reportError?.(e);
    // F226: nepročitan zahtjev nije „nije pronađen“
    if (res.count === 0) return { ok: false, error: "generic" };
  }
  if (res.count > 0) return { ok: true, request: current };
  // Nijedan red izmijenjen: ili ga je neko već riješio, ili ne postoji (u ovom lokalu).
  if (!current) {
    return { ok: false, error: "not_found" };
  }
  return { ok: false, error: current.resolved_at ? "already_resolved" : "generic" };
}
