// F061: čitanje kategorija i vidljivih proizvoda lokala (isti kod na serveru i u browseru; RLS + filter po lokalu).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { StaffCategory, StaffProduct } from "./products";

export type StaffMenu = { categories: StaffCategory[]; products: StaffProduct[] };

export async function fetchStaffMenu(client: SupabaseClient<Database>, venueId: string): Promise<StaffMenu> {
  const [c, p] = await Promise.all([
    client.from("categories").select("id, name, position, created_at").eq("venue_id", venueId),
    client.from("products").select("id, category_id, name, position, is_unavailable, created_at").eq("venue_id", venueId).eq("is_hidden", false),
  ]);
  if (c.error) throw new Error(c.error.message);
  if (p.error) throw new Error(p.error.message);
  return { categories: c.data ?? [], products: p.data ?? [] };
}
