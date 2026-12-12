import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getPublicSupabaseEnv, getSecretKey } from "./env";

/** Samo na serveru; zaobilazi RLS. Nikad ne uvoziti u klijentski kod. */
export function createAdminClient() {
  const { url } = getPublicSupabaseEnv();
  return createSupabaseClient(url, getSecretKey(), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
