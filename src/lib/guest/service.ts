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
  | "network"
  | "unknown";

export type ServiceRequestResult = { ok: true } | { ok: false; error: ServiceRequestError };

const KNOWN: readonly ServiceRequestError[] = [
  "invalid_device",
  "invalid_kind",
  "table_not_found",
  "table_inactive",
  "venue_disabled",
];

/** Mapira odgovor RPC-a `create_service_request`. */
export function mapServiceRpcResult(raw: unknown): ServiceRequestResult {
  if (!raw || typeof raw !== "object") return { ok: false, error: "unknown" };
  const r = raw as Record<string, unknown>;
  if (r.ok === true) return { ok: true };
  const err = KNOWN.find((e) => e === r.error);
  return { ok: false, error: err ?? "unknown" };
}
