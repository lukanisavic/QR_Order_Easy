// F060: upit za posluženih porudžbina po stranicama (isti kod na serveru i u browseru; RLS ograničava na lokal korisnika).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { toStaffOrder } from "./orders";
import { cursorFilter, HISTORY_PAGE_SIZE, type HistoryCursor, type HistoryOrder } from "./history";

const COLUMNS =
  "id, venue_id, table_id, table_name, daily_number, status, note, created_at, accepted_by_name, served_at, served_by_name, order_items(id, name_snapshot, quantity, price_snapshot, note, created_at)";

export type HistoryPage = { orders: HistoryOrder[]; hasMore: boolean };

/**
 * Jedna stranica posluženih (samo status served, served_at >= cutoff), najnovije prvo, stabilno po (served_at, id).
 * Traži se jedan red više da bi se znalo ima li još; sljedeća stranica ide od kursora, pa nova poslužena porudžbina
 * ne pomjera već učitane redove (nema duplikata ni preskakanja).
 */
export async function fetchServedPage(
  client: SupabaseClient<Database>,
  venueId: string,
  opts: { cutoff: string; cursor: HistoryCursor | null; pageSize?: number },
): Promise<HistoryPage> {
  const size = opts.pageSize ?? HISTORY_PAGE_SIZE;
  let q = client.from("orders").select(COLUMNS).eq("venue_id", venueId).eq("status", "served").not("served_at", "is", null).gte("served_at", opts.cutoff);
  if (opts.cursor) q = q.or(cursorFilter(opts.cursor));
  const { data, error } = await q.order("served_at", { ascending: false }).order("id", { ascending: false }).limit(size + 1);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as (Parameters<typeof toStaffOrder>[0] & { served_at: string; served_by_name?: string | null })[];
  const orders = rows.slice(0, size).map((r) => ({ ...toStaffOrder(r), served_at: r.served_at, served_by_name: r.served_by_name ?? null }));
  return { orders, hasMore: rows.length > size };
}
