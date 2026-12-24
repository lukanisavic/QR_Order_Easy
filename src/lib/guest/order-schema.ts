/**
 * Zod šema porudžbine gosta (server i testovi). Klijentske komponente uvoze samo iz order.ts (F198: bez zod-a u pregledaču).
 */
import { z } from "zod";
import { MAX_ITEM_QUANTITY, MAX_ORDER_ITEMS, MAX_ORDER_NOTE_LENGTH, stripUnstorable, trimNote, type SubmitOrderError } from "@/lib/guest/order";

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
