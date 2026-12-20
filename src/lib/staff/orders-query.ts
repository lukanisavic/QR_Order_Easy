// F052: upiti za aktivne porudžbine (isti kod na serveru i u browseru; RLS ograničava na lokal korisnika).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { ACTIVE_STATUSES, normalizeOrders, toStaffOrder, type StaffOrder } from "./orders";

const COLUMNS =
  "id, venue_id, table_id, table_name, daily_number, status, note, created_at, accepted_by_name, order_items(id, name_snapshot, quantity, price_snapshot, note, created_at)";

type Client = SupabaseClient<Database>;

// Tipovi ugniježdenog izbora su širi nego što nam treba; red se sužava u toStaffOrder.
function mapRow(row: unknown): StaffOrder {
  return toStaffOrder(row as Parameters<typeof toStaffOrder>[0]);
}

export async function fetchActiveOrders(client: Client, venueId: string): Promise<StaffOrder[]> {
  const { data, error } = await client
    .from("orders")
    .select(COLUMNS)
    .eq("venue_id", venueId)
    .in("status", [...ACTIVE_STATUSES])
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return normalizeOrders((data ?? []).map(mapRow));
}

/** Jedna porudžbina sa svim stavkama; null ako ne postoji (ili je izvan lokala korisnika). */
export async function fetchOrderById(client: Client, venueId: string, id: string): Promise<StaffOrder | null> {
  const { data, error } = await client.from("orders").select(COLUMNS).eq("id", id).eq("venue_id", venueId).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapRow(data) : null;
}
