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

/** F167: NUL i usamljeni surogati se ne mogu upisati u bazu (jsonb/text) pa se uklanjaju prije slanja. */
export function stripUnstorable(s: string): string {
  return s.split("\u0000").join("").replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "");
}

/**
 * F155 (FU-A): isti trim kao u bazi (private.trim_note): razmaci, tab, novi red, NBSP i znakovi nulte širine na krajevima.
 * Dužina se mjeri po tačkama koda poslije trim-a, a baza prima već skraćen tekst.
 */
export function trimNote(s: string): string {
  return s.replace(/^[\s\u00a0\u1680\u2000-\u200d\u2028\u2029\u202f\u205f\u2060\u3000\ufeff]+|[\s\u00a0\u1680\u2000-\u200d\u2028\u2029\u202f\u205f\u2060\u3000\ufeff]+$/g, "");
}

/** Napomena (stavka ili opšta) ≤200 znakova (po tačkama koda, kao u cart.ts); trim kao u bazi, pa mjerenje dužine. */
export const noteSchema = z
  .string()
  .transform((s) => trimNote(stripUnstorable(s)))
  .refine((s) => Array.from(s).length <= MAX_ORDER_NOTE_LENGTH, { message: "note_too_long" });

export const orderItemSchema = z
  .object({
    productId: z.string().uuid(),
    quantity: z.number().int().min(1).max(MAX_ITEM_QUANTITY),
    note: noteSchema.optional(),
  })
  .strict();

export const submitOrderSchema = z
  .object({
    token: z.string().min(22).max(200),
    deviceToken: z.string().min(8).max(200),
    items: z.array(orderItemSchema).min(1, "empty_cart").max(MAX_ORDER_ITEMS, "too_many_items"),
    note: noteSchema.optional(),
    /** Ključ idempotencije po pokušaju slanja: ponavljanje istog zahtjeva vraća istu porudžbinu. */
    idempotencyKey: z.string().min(8).max(100).optional(),
    /** Cijene koje gost vidi (samo za poređenje; server ih nikad ne upisuje). */
    expectedPrices: z.record(z.string().uuid(), z.number().min(0)).optional(),
  })
  .superRefine((v, ctx) => {
    // AS-176: isti proizvod u više redova — zbir količina ne smije preći limit.
    const sums = new Map<string, number>();
    v.items.forEach((i, idx) => {
      // UUID velikim i malim slovima je isti proizvod (kao ::uuid u bazi).
      const id = i.productId.toLowerCase();
      const total = (sums.get(id) ?? 0) + i.quantity;
      sums.set(id, total);
      if (total > MAX_ITEM_QUANTITY) ctx.addIssue({ code: "custom", path: ["items", idx, "quantity"], message: "invalid_quantity" });
    });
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
  | "price_changed"
  | "network"
  | "unknown";

export type SubmitOrderResult =
  | { ok: true; data: { id: string; dailyNumber: number } }
  | {
      ok: false;
      error: SubmitOrderError;
      productName?: string;
      productId?: string;
      /** Samo uz price_changed: nove cijene iz baze. */
      changes?: { productId: string; name: string; price: number }[];
    };

const KNOWN: readonly SubmitOrderError[] = [
  "empty_cart", "too_many_items", "invalid_items", "invalid_quantity", "note_too_long",
  "invalid_device", "table_not_found", "table_inactive", "venue_disabled", "product_unavailable",
  "price_changed",
];

/** Cijene koje gost vidi, po proizvodu (za poređenje na serveru). */
export function toExpectedPrices(items: CartItem[]): Record<string, number> {
  return Object.fromEntries(items.map((i) => [i.productId, i.price]));
}

/** Stavke korpe → samo ono što server smije primiti (bez cijene i naziva). */
export function toOrderItems(items: CartItem[]): { productId: string; quantity: number; note?: string }[] {
  return items.map((i) => {
    const note = i.note ? trimNote(i.note) : undefined;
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
  let changes: { productId: string; name: string; price: number }[] | undefined;
  if (err === "price_changed") {
    changes = (Array.isArray(r.changes) ? r.changes : []).flatMap((c: unknown) => {
      const o = c as Record<string, unknown>;
      const price = typeof o?.price === "number" ? o.price : Number(o?.price);
      return typeof o?.product_id === "string" && Number.isFinite(price)
        ? [{ productId: o.product_id, name: typeof o.name === "string" ? o.name : "", price }]
        : [];
    });
  }
  return {
    ok: false,
    error: err,
    ...(productName ? { productName } : {}),
    ...(productId ? { productId } : {}),
    ...(changes ? { changes } : {}),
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

/** Nasumični UUID v4; crypto.randomUUID postoji samo na https/localhost, pa rezerva ide na getRandomValues. */
export function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") crypto.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const ATTEMPT_TTL_MS = 10 * 60 * 1000;
const attemptKey = (tableId: string) => `qr-order-attempt:${tableId}`;
/** Rezerva u memoriji samo kad je skladište blokirano. */
const memoryAttempts = new Map<string, { key: string; fingerprint: string; at: number }>();

function readAttempt(tableId: string): { key: string; fingerprint: string; at: number } | null {
  try {
    const raw = window.localStorage.getItem(attemptKey(tableId));
    if (raw) {
      const v = JSON.parse(raw) as Record<string, unknown>;
      if (typeof v?.key === "string" && typeof v.fingerprint === "string" && typeof v.at === "number") {
        return { key: v.key, fingerprint: v.fingerprint, at: v.at };
      }
    }
  } catch {
    /* storage nečitljiv: koristi memoriju */
  }
  // Skladište se može čitati a ne i pisati: ključ iz memorije i dalje važi.
  return memoryAttempts.get(tableId) ?? null;
}

/**
 * Ključ idempotencije za slanje: ista korpa (otisak) na istom stolu koristi isti ključ do potvrđenog
 * odgovora (i poslije osvježavanja stranice), najduže 10 minuta. Blokiran storage ne ruši slanje.
 */
export function getAttemptKey(tableId: string, fingerprint: string, now: number = Date.now()): string {
  const cur = readAttempt(tableId);
  if (cur && cur.fingerprint === fingerprint && now - cur.at >= 0 && now - cur.at < ATTEMPT_TTL_MS) return cur.key;
  const fresh = { key: `k-${newId()}`, fingerprint, at: now };
  memoryAttempts.set(tableId, fresh);
  try {
    window.localStorage.setItem(attemptKey(tableId), JSON.stringify(fresh));
  } catch {
    /* ostaje samo u memoriji */
  }
  return fresh.key;
}

/** Briše ključ poslije konačnog odgovora, da namjerno ista porudžbina dobije novi ključ. */
export function clearAttemptKey(tableId: string): void {
  memoryAttempts.delete(tableId);
  try {
    window.localStorage.removeItem(attemptKey(tableId));
  } catch {
    /* storage blokiran: memorija je već očišćena */
  }
}

/** Rezervni token u memoriji kad je skladište browsera blokirano — isti za cijelu sesiju (AS-113). */
let memoryDeviceToken: string | null = null;

/** Anonimni token uređaja (localStorage); stabilan između porudžbina. */
export function getDeviceToken(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_KEY);
    if (existing && existing.length >= 8) return existing;
    const fresh = memoryDeviceToken ?? `d-${newId()}`;
    window.localStorage.setItem(DEVICE_KEY, fresh);
    memoryDeviceToken = fresh;
    return fresh;
  } catch {
    memoryDeviceToken ??= `d-${newId()}`;
    return memoryDeviceToken;
  }
}
