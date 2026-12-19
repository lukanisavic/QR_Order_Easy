/**
 * Slanje porudžbine gosta — dijeljena zod šema (forma + server) i čista logika.
 *
 * AS-108: prazna korpa se ne šalje; AS-120: nedostupan proizvod se odbija uz naziv;
 * AS-121: server prima samo id, količinu i napomenu (nikad cijenu/naziv).
 * Bez importa servera — sigurno za klijentske komponente i testove.
 */
import { z } from "zod";
import type { CartItem } from "@/lib/guest/cart";

export const MAX_ORDER_ITEMS = 50;
export const MAX_ITEM_QUANTITY = 20;
export const MAX_ORDER_NOTE_LENGTH = 200;

/** Napomena (stavka ili opšta) ≤200 znakova (po tačkama koda, kao u cart.ts). */
export const noteSchema = z
  .string()
  .refine((s) => Array.from(s).length <= MAX_ORDER_NOTE_LENGTH, { message: "note_too_long" });

export const orderItemSchema = z
  .object({
    productId: z.string().uuid(),
    quantity: z.number().int().min(1).max(MAX_ITEM_QUANTITY),
    note: noteSchema.optional(),
  })
  .strict();

export const submitOrderSchema = z.object({
  token: z.string().min(22).max(200),
  deviceToken: z.string().min(8).max(200),
  items: z.array(orderItemSchema).min(1, "empty_cart").max(MAX_ORDER_ITEMS, "too_many_items"),
  note: noteSchema.optional(),
});

export type SubmitOrderInput = z.input<typeof submitOrderSchema>;

export type SubmitOrderError =
  | "empty_cart"
  | "too_many_items"
  | "invalid_items"
  | "invalid_quantity"
  | "note_too_long"
  | "invalid_device"
  | "table_not_found"
  | "table_inactive"
  | "venue_disabled"
  | "product_unavailable"
  | "network"
  | "unknown";

export type SubmitOrderResult =
  | { ok: true; data: { id: string; dailyNumber: number } }
  | { ok: false; error: SubmitOrderError; productName?: string; productId?: string };

const KNOWN: readonly SubmitOrderError[] = [
  "empty_cart", "too_many_items", "invalid_items", "invalid_quantity", "note_too_long",
  "invalid_device", "table_not_found", "table_inactive", "venue_disabled", "product_unavailable",
];

/** Stavke korpe → samo ono što server smije primiti (bez cijene i naziva). */
export function toOrderItems(items: CartItem[]): { productId: string; quantity: number; note?: string }[] {
  return items.map((i) => {
    const note = i.note?.trim();
    return note ? { productId: i.productId, quantity: i.quantity, note } : { productId: i.productId, quantity: i.quantity };
  });
}

/** Mapira odgovor RPC-a `submit_order` na ugovor { ok, data | error }. */
export function mapRpcResult(raw: unknown): SubmitOrderResult {
  if (!raw || typeof raw !== "object") return { ok: false, error: "unknown" };
  const r = raw as Record<string, unknown>;
  if (r.ok === true && typeof r.id === "string" && typeof r.daily_number === "number") {
    return { ok: true, data: { id: r.id, dailyNumber: r.daily_number } };
  }
  const err = KNOWN.find((k) => k === r.error);
  if (!err) return { ok: false, error: "unknown" };
  const productName = typeof r.product_name === "string" ? r.product_name : undefined;
  const productId = typeof r.product_id === "string" ? r.product_id : undefined;
  return {
    ok: false,
    error: err,
    ...(productName ? { productName } : {}),
    ...(productId ? { productId } : {}),
  };
}

/** Validacija ulaza prije poziva baze; vraća prvu grešku kao ključ. */
export function validateSubmitInput(input: unknown): { ok: true; data: z.output<typeof submitOrderSchema> } | { ok: false; error: SubmitOrderError } {
  const parsed = submitOrderSchema.safeParse(input);
  if (parsed.success) return { ok: true, data: parsed.data };
  const issue = parsed.error.issues[0];
  const path = issue.path[0];
  if (path === "items") {
    if (issue.message === "empty_cart" || issue.message === "too_many_items") return { ok: false, error: issue.message };
    if (issue.path[2] === "quantity") return { ok: false, error: "invalid_quantity" };
    if (issue.message === "note_too_long") return { ok: false, error: "note_too_long" };
    return { ok: false, error: "invalid_items" };
  }
  if (path === "note") return { ok: false, error: "note_too_long" };
  if (path === "deviceToken") return { ok: false, error: "invalid_device" };
  return { ok: false, error: "table_not_found" };
}

const DEVICE_KEY = "qr-device-token";

/** Anonimni token uređaja (localStorage); stabilan između porudžbina. */
export function getDeviceToken(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_KEY);
    if (existing && existing.length >= 8) return existing;
    const fresh = `d-${crypto.randomUUID()}`;
    window.localStorage.setItem(DEVICE_KEY, fresh);
    return fresh;
  } catch {
    return `d-${crypto.randomUUID()}`;
  }
}
