// F059: spisak stolova lokala za pregled (isti kod na serveru i u browseru; RLS ograničava na lokal korisnika).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { OverviewTable } from "./tables";

/** Svi stolovi lokala (i neaktivni: mogu imati aktivnost). */
export async function fetchOverviewTables(client: SupabaseClient<Database>, venueId: string): Promise<OverviewTable[]> {
  const { data, error } = await client.from("tables").select("id, name, number, is_active").eq("venue_id", venueId).order("number", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((t) => ({ id: t.id, name: t.name, number: t.number, is_active: t.is_active }));
}
