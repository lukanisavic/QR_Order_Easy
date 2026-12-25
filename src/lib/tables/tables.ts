import { z } from "zod";
import { generateTableToken } from "@/lib/qr/token";

export const TABLE_NAME_MAX = 80;
export const TABLES_BULK_MAX = 50;

const idSchema = z.string().uuid("invalidInput");

/** Dijeljena zod šema naziva (forma i server). */
export const tableNameSchema = z
  .string()
  .transform((s) => s.trim())
  .pipe(z.string().min(1, "nameRequired").max(TABLE_NAME_MAX, "nameTooLong"));

export const addTablesSchema = z.object({
  count: z.unknown().transform((v, ctx) => {
    const n = typeof v === "number" ? v : typeof v === "string" && /^\s*\d+\s*$/.test(v) ? Number(v) : NaN;
    if (!Number.isInteger(n) || n < 1) {
      ctx.addIssue({ code: "custom", message: "countInvalid" });
      return z.NEVER;
    }
    if (n > TABLES_BULK_MAX) {
      ctx.addIssue({ code: "custom", message: "countTooMany" });
      return z.NEVER;
    }
    return n;
  }),
});
export const renameTableSchema = z.object({ id: idSchema, name: tableNameSchema });
export const deleteTableSchema = z.object({ id: idSchema });
export const setTableActiveSchema = z.object({ id: idSchema, active: z.boolean() });

export type TableErrorKey = "nameRequired" | "nameTooLong" | "countInvalid" | "countTooMany" | "invalidInput" | "forbidden" | "notFound" | "hasActiveOrders" | "generic";
export type TableResult = { ok: true } | { ok: false; error: TableErrorKey };

const KEYS: TableErrorKey[] = ["nameRequired", "nameTooLong", "countInvalid", "countTooMany"];
export function tableErrorKey(issues: { message: string }[]): TableErrorKey {
  const m = issues[0]?.message as TableErrorKey | undefined;
  return m && KEYS.includes(m) ? m : "invalidInput";
}

/** Prvih `count` slobodnih (najmanjih neiskorištenih) brojeva stolova. */
export function nextFreeNumbers(existing: number[], count: number): number[] {
  const used = new Set(existing);
  const out: number[] = [];
  for (let n = 1; out.length < count; n++) if (!used.has(n)) out.push(n);
  return out;
}

export const defaultTableName = (n: number) => `Sto ${n}`;

export type TableActor = { venueId: string } | null;
export type TableRow = { venue_id: string; number: number; name: string; token: string };
export type TableDeps = {
  actor: () => Promise<TableActor>;
  existingNumbers: (venueId: string) => Promise<number[] | null>;
  insert: (rows: TableRow[]) => Promise<{ error: unknown }>;
  rename: (venueId: string, id: string, name: string) => Promise<{ data: { id: string }[] | null; error: unknown }>;
  setActive: (venueId: string, id: string, active: boolean) => Promise<{ data: { id: string }[] | null; error: unknown }>;
  /** Broj neposluženih i neodbijenih porudžbina stola; null = greška čitanja. */
  activeOrderCount: (venueId: string, id: string) => Promise<number | null>;
  remove: (venueId: string, id: string) => Promise<{ data: { id: string }[] | null; error: unknown }>;
};

export async function addTables(deps: TableDeps, raw: unknown): Promise<TableResult> {
  const p = addTablesSchema.safeParse(raw);
  if (!p.success) return { ok: false, error: tableErrorKey(p.error.issues) };
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const existing = await deps.existingNumbers(actor.venueId);
  if (!existing) return { ok: false, error: "generic" };
  const rows = nextFreeNumbers(existing, p.data.count).map((number) => ({ venue_id: actor.venueId, number, name: defaultTableName(number), token: generateTableToken() }));
  const r = await deps.insert(rows);
  return r.error ? { ok: false, error: "generic" } : { ok: true };
}

export async function renameTable(deps: TableDeps, raw: unknown): Promise<TableResult> {
  const p = renameTableSchema.safeParse(raw);
  if (!p.success) return { ok: false, error: tableErrorKey(p.error.issues) };
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const r = await deps.rename(actor.venueId, p.data.id, p.data.name);
  if (r.error) return { ok: false, error: "generic" };
  if (!r.data || r.data.length === 0) return { ok: false, error: "notFound" };
  return { ok: true };
}

export async function deleteTable(deps: TableDeps, raw: unknown): Promise<TableResult> {
  const p = deleteTableSchema.safeParse(raw);
  if (!p.success) return { ok: false, error: "invalidInput" };
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const active = await deps.activeOrderCount(actor.venueId, p.data.id);
  if (active === null) return { ok: false, error: "generic" };
  if (active > 0) return { ok: false, error: "hasActiveOrders" };
  const r = await deps.remove(actor.venueId, p.data.id);
  // Trka: porudžbina stigne između provjere i brisanja; tada brisanje odbija DB trigger (AS-182).
  if (r.error) return { ok: false, error: isActiveOrdersTriggerError(r.error) ? "hasActiveOrders" : "generic" };
  if (!r.data || r.data.length === 0) return { ok: false, error: "notFound" };
  return { ok: true };
}

/** SQLSTATE koji trigger `tables_before_delete` diže za „Sto ima aktivne porudžbine“ (F200). */
export const ACTIVE_ORDERS_SQLSTATE = "QR182";
const ACTIVE_ORDERS_MESSAGE = "Sto ima aktivne porudžbine";

export function isActiveOrdersTriggerError(e: unknown): boolean {
  if (typeof e !== "object" || e === null) return false;
  const { code, message } = e as { code?: unknown; message?: unknown };
  // Stari trigger je dizao opšti P0001: priznaje se samo uz svoju poruku, da tuđi RAISE ne postane „aktivne porudžbine“.
  return code === ACTIVE_ORDERS_SQLSTATE || (code === "P0001" && message === ACTIVE_ORDERS_MESSAGE);
}

/** Uključuje/isključuje QR stola; token se ne dira (isti štampani kod ponovo radi). */
export async function setTableActive(deps: TableDeps, raw: unknown): Promise<TableResult> {
  const p = setTableActiveSchema.safeParse(raw);
  if (!p.success) return { ok: false, error: "invalidInput" };
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const r = await deps.setActive(actor.venueId, p.data.id, p.data.active);
  if (r.error) return { ok: false, error: "generic" };
  if (!r.data || r.data.length === 0) return { ok: false, error: "notFound" };
  return { ok: true };
}
