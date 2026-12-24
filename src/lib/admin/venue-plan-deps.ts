import type { SupabaseClient } from "@supabase/supabase-js";
import type { PlanDeps } from "./venue-plan";

/**
 * Pravi stvarne DB zavisnosti za promjenu plana (isti kod koristi server action i test protiv prave baze).
 * UPDATE nosi `.in("status", from)`: zaštita od trke (stara kartica ne može pregaziti noviji status).
 */
export function makePlanDeps(supabase: SupabaseClient, isSuperadmin: () => Promise<boolean>): PlanDeps {
  return {
    isSuperadmin,
    getVenue: async (id) => {
      const r = await supabase.from("venues").select("status, paid_until, trial_ends_at").eq("id", id).maybeSingle();
      return { data: r.data, error: r.error };
    },
    update: async (id, patch, from) => {
      const r = await supabase.from("venues").update(patch).eq("id", id).in("status", from).select("id");
      return { data: r.data, error: r.error };
    },
  };
}
