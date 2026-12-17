// F050: pravila toka statusa porudžbine (ogledalo pravila u bazi — baza je izvor istine).
export type OrderStatus = "pending" | "accepted" | "preparing" | "ready" | "served" | "rejected";

export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["accepted", "rejected"],
  accepted: ["preparing"],
  preparing: ["ready"],
  ready: ["served"],
  served: [],
  rejected: [],
};

export const REJECT_REASON_MAX = 300;

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export function nextStatuses(from: OrderStatus): readonly OrderStatus[] {
  return ORDER_TRANSITIONS[from];
}

export type RejectReasonResult = { ok: true; reason: string } | { ok: false; error: "reason_required" | "reason_too_long" };

export function validateRejectReason(input: string | null | undefined): RejectReasonResult {
  const reason = (input ?? "").trim();
  if (reason === "") return { ok: false, error: "reason_required" };
  if (reason.length > REJECT_REASON_MAX) return { ok: false, error: "reason_too_long" };
  return { ok: true, reason };
}

export type SetOrderStatusError = "not_found" | "invalid_transition" | "reason_required" | "reason_too_long";
