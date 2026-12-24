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

/** F192 (AS-130): dužina u znakovima (code points) kao char_length u bazi, ne u UTF-16 jedinicama. */
export function reasonLength(input: string): number {
  return Array.from(input).length;
}

/** Skrati na najviše `max` znakova (code points) bez cijepanja surogat-para. */
export function clampReason(input: string, max: number = REJECT_REASON_MAX): string {
  const chars = Array.from(input);
  return chars.length <= max ? input : chars.slice(0, max).join("");
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export function nextStatuses(from: OrderStatus): readonly OrderStatus[] {
  return ORDER_TRANSITIONS[from];
}

export type RejectReasonResult = { ok: true; reason: string } | { ok: false; error: "reason_required" | "reason_too_long" };

/**
 * F155 (AS-130): znakovi koji se ne vide (razmaci, kontrolni, nulte širine, usmjeravanje, soft hyphen,
 * braille prazno U+2800, hangul filler U+3164 itd.). Ogledalo funkcije private.has_visible_char u bazi.
 */
const INVISIBLE_CHARS = /[\s\u0000-\u001f\u007f-\u009f\u00a0\u00ad\u034f\u061c\u115f\u1160\u1680\u17b4\u17b5\u180b-\u180f\u2000-\u200f\u2028-\u202f\u205f-\u206f\u2800\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0]/g;

/** Razlog mora imati bar jedan vidljiv znak. */
export function hasVisibleChar(input: string | null | undefined): boolean {
  return (input ?? "").replace(INVISIBLE_CHARS, "") !== "";
}

export function validateRejectReason(input: string | null | undefined): RejectReasonResult {
  const reason = (input ?? "").trim();
  if (!hasVisibleChar(reason)) return { ok: false, error: "reason_required" };
  if (reasonLength(reason) > REJECT_REASON_MAX) return { ok: false, error: "reason_too_long" };
  return { ok: true, reason };
}

export type SetOrderStatusError = "not_found" | "invalid_transition" | "reason_required" | "reason_too_long";
