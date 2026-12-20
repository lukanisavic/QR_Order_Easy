/**
 * Zahtjevi gosta osoblju — dijeljena zod šema (forma + server) i čista logika.
 *
 * AS-114: „Pozovi konobara“ (kind waiter). AS-115: „Želim da platim“ karticom ili kešom
 * (kind pay_card / pay_cash). Bez importa servera — sigurno za klijentske komponente.
 */
import { z } from "zod";

export const SERVICE_KINDS = ["waiter", "pay_card", "pay_cash"] as const;
export type ServiceKind = (typeof SERVICE_KINDS)[number];

export const serviceRequestSchema = z.object({
  token: z.string().min(22).max(200),
  deviceToken: z.string().min(8).max(200),
  kind: z.enum(SERVICE_KINDS),
});

export type ServiceRequestError =
  | "invalid_input"
  | "invalid_device"
  | "invalid_kind"
  | "table_not_found"
  | "table_inactive"
  | "venue_disabled"
  | "cooldown"
  | "network"
  | "unknown";

export type ServiceRequestResult = { ok: true } | { ok: false; error: ServiceRequestError; retryAfter?: number };

/** F093: isti uređaj + sto + vrsta zahtjeva može ponovo tek nakon 60 s (AS-172, AS-173). */
export const SERVICE_COOLDOWN_SECONDS = 60;

/** Preostale sekunde odbrojavanja (0 = slobodno). */
export function cooldownRemaining(endsAtMs: number | undefined, nowMs: number): number {
  if (!endsAtMs) return 0;
  // nikad više od ograničenja: sačuvani kraj iz budućnosti (sat telefona skočio unazad) se svodi na 60 s
  return Math.min(SERVICE_COOLDOWN_SECONDS, Math.max(0, Math.ceil((endsAtMs - nowMs) / 1000)));
}

/** 45 -> "0:45". */
export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const KNOWN: readonly ServiceRequestError[] = [
  "invalid_device",
  "invalid_kind",
  "table_not_found",
  "table_inactive",
  "venue_disabled",
  "cooldown",
];

/** Mapira odgovor RPC-a `create_service_request`. */
export function mapServiceRpcResult(raw: unknown): ServiceRequestResult {
  if (!raw || typeof raw !== "object") return { ok: false, error: "unknown" };
  const r = raw as Record<string, unknown>;
  if (r.ok === true) return { ok: true };
  const err = KNOWN.find((e) => e === r.error);
  if (err === "cooldown") {
    const ra = Number(r.retry_after);
    const retryAfter = Number.isFinite(ra) && ra > 0 ? Math.min(ra, SERVICE_COOLDOWN_SECONDS) : SERVICE_COOLDOWN_SECONDS;
    return { ok: false, error: "cooldown", retryAfter };
  }
  return { ok: false, error: err ?? "unknown" };
}
