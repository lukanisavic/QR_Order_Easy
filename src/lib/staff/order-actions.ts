// F056: prihvatanje i odbijanje porudžbine (čista logika; zod šema dijeljena između forme i servera).
import { z } from "zod";
import { REJECT_REASON_MAX, hasVisibleChar, reasonLength, validateRejectReason } from "@/lib/orders/status";
import type { StaffOrder } from "@/lib/staff/orders";

export const orderIdSchema = z.string().uuid();

export const rejectOrderSchema = z.object({
  orderId: orderIdSchema,
  reason: z
    .string()
    .transform((s) => s.trim())
    .pipe(
      z
        .string()
        .refine(hasVisibleChar, "reason_required")
        .refine((v) => reasonLength(v) <= REJECT_REASON_MAX, "reason_too_long"),
    ),
});

export type OrderActionError =
  | "invalid_input"
  | "forbidden"
  | "not_found"
  | "invalid_transition"
  | "reason_required"
  | "reason_too_long"
  | "generic";

export type OrderActionResult = { ok: true; order: StaffOrder | null } | { ok: false; error: OrderActionError };

const KNOWN: readonly OrderActionError[] = ["not_found", "invalid_transition", "reason_required", "reason_too_long"];

/** Ključ greške iz rpc odgovora (set_order_status) u poznati ključ; sve ostalo je generic. */
export function mapRpcError(code: unknown): OrderActionError {
  return typeof code === "string" && (KNOWN as readonly string[]).includes(code) ? (code as OrderActionError) : "generic";
}

/** Validacija razloga za formu (ista pravila kao na serveru). */
export function reasonError(input: string): "reason_required" | "reason_too_long" | null {
  const v = validateRejectReason(input);
  return v.ok ? null : v.error;
}

/** F057: koraci poslije prihvatanja (jedno dugme za sljedeći status). */
export const ADVANCE_STATUSES = ["preparing", "ready", "served"] as const;
export type AdvanceStatus = (typeof ADVANCE_STATUSES)[number];

export const advanceOrderSchema = z.object({ orderId: orderIdSchema, to: z.enum(ADVANCE_STATUSES) });

/** Sljedeći korak za dugme na kartici; null kad nema dugmeta (pending ima Prihvati/Odbij). */
export function nextAdvance(status: string): AdvanceStatus | null {
  return status === "accepted" ? "preparing" : status === "preparing" ? "ready" : status === "ready" ? "served" : null;
}

export type OrderActionDeps = {
  /** Uloga i lokal iz sesije; null ako korisnik nije zaposleni/vlasnik aktivnog lokala. */
  actor: () => Promise<{ venueId: string } | null>;
  /** rpc public.set_order_status; vraća odgovor funkcije ili grešku transporta. */
  setStatus: (orderId: string, status: "accepted" | "rejected" | AdvanceStatus, reason: string | null) => Promise<{ data: unknown; error: unknown }>;
  /** Ponovno čitanje porudžbine (u lokalu aktera) da kartica odmah bude tačna. */
  fetchOrder: (venueId: string, orderId: string) => Promise<StaffOrder | null>;
  reportError?: (e: unknown) => void;
};

async function run(deps: OrderActionDeps, orderId: string, status: "accepted" | "rejected" | AdvanceStatus, reason: string | null): Promise<OrderActionResult> {
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const res = await deps.setStatus(orderId, status, reason);
  if (res.error) return { ok: false, error: "generic" };
  const d = res.data as { ok?: boolean; error?: unknown } | null;
  if (!d || typeof d !== "object") return { ok: false, error: "generic" };
  if (d.ok !== true) return { ok: false, error: mapRpcError(d.error) };
  let order: StaffOrder | null = null;
  try {
    order = await deps.fetchOrder(actor.venueId, orderId);
  } catch (e) {
    deps.reportError?.(e);
    order = null; // promjena je uspjela; kartica će se osvježiti Realtime-om
  }
  return { ok: true, order };
}

export async function acceptOrder(deps: OrderActionDeps, rawId: unknown): Promise<OrderActionResult> {
  const id = orderIdSchema.safeParse(rawId);
  if (!id.success) return { ok: false, error: "invalid_input" };
  return run(deps, id.data, "accepted", null);
}

export async function rejectOrder(deps: OrderActionDeps, raw: unknown): Promise<OrderActionResult> {
  const p = rejectOrderSchema.safeParse(raw);
  if (!p.success) {
    const msg = p.error.issues[0]?.message;
    if (msg === "reason_required" || msg === "reason_too_long") return { ok: false, error: msg };
    return { ok: false, error: "invalid_input" };
  }
  return run(deps, p.data.orderId, "rejected", p.data.reason);
}

/** F057: pomjera porudžbinu na sljedeći status; baza odbija preskakanje i vraćanje (invalid_transition). */
export async function advanceOrder(deps: OrderActionDeps, raw: unknown): Promise<OrderActionResult> {
  const p = advanceOrderSchema.safeParse(raw);
  if (!p.success) return { ok: false, error: "invalid_input" };
  return run(deps, p.data.orderId, p.data.to, null);
}
