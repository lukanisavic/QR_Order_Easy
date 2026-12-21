// F098 (AS-180): ukupan iznos stola uz zahtjev za plaćanje. Računa baza (jedan RPC, RLS), ovdje je samo čitanje i oblik za prikaz.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { StaffRequest } from "./requests";

export type TableTotal = {
  /** Zbir posluženih porudžbina od posljednjeg oslobađanja stola, u centima (price_snapshot × quantity). */
  totalCents: number;
  /** Koliko porudžbina tog stola još nije poslužena (ne ulaze u iznos). */
  unservedCount: number;
};

/** Samo zahtjevi za plaćanje sa poznatim stolom pokazuju iznos (poziv konobara ga nema). */
export function showsTableTotal(r: Pick<StaffRequest, "kind" | "table_id">): boolean {
  return (r.kind === "pay_card" || r.kind === "pay_cash") && r.table_id !== null;
}

export function toTableTotal(rows: unknown): TableTotal {
  const row = Array.isArray(rows) ? rows[0] : rows;
  const r = (row ?? {}) as { total_cents?: unknown; unserved_count?: unknown };
  const cents = Number(r.total_cents ?? 0);
  const count = Number(r.unserved_count ?? 0);
  return { totalCents: Number.isFinite(cents) ? cents : 0, unservedCount: Number.isFinite(count) ? count : 0 };
}

export async function fetchTableTotal(client: SupabaseClient<Database>, tableId: string): Promise<TableTotal> {
  const { data, error } = await client.rpc("table_payment_total", { p_table_id: tableId });
  if (error) throw new Error(error.message);
  return toTableTotal(data);
}
