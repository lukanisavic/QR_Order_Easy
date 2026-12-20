// F058: upiti za otvorene pozive i zahtjeve za plaćanje (isti kod na serveru i u browseru; RLS ograničava na lokal korisnika).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { normalizeRequests, toStaffRequest, type StaffRequest } from "./requests";

const COLUMNS = "id, venue_id, table_id, kind, created_at, resolved_at, tables!service_requests_table_fk(name, number)";

type Client = SupabaseClient<Database>;

function mapRow(row: unknown): StaffRequest {
  return toStaffRequest(row as Parameters<typeof toStaffRequest>[0]);
}

export async function fetchOpenRequests(client: Client, venueId: string): Promise<StaffRequest[]> {
  const { data, error } = await client
    .from("service_requests")
    .select(COLUMNS)
    .eq("venue_id", venueId)
    .is("resolved_at", null)
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return normalizeRequests((data ?? []).map(mapRow));
}

/** Jedan zahtjev (i riješen); null ako ne postoji (ili je izvan lokala korisnika). */
export async function fetchRequestById(client: Client, venueId: string, id: string): Promise<StaffRequest | null> {
  const { data, error } = await client.from("service_requests").select(COLUMNS).eq("id", id).eq("venue_id", venueId).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapRow(data) : null;
}
