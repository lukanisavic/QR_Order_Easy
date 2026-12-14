import "server-only";
import * as Sentry from "@sentry/nextjs";
import { createClient } from "@supabase/supabase-js";
import { getPublicSupabaseEnv } from "@/lib/supabase/env";
import { resolveState, type GuestMenuState } from "./resolve";

/**
 * Fetches guest menu state from Supabase via SECURITY DEFINER RPC.
 * Uses publishable (anon) key — no authenticated session needed.
 * Server-only: must not be imported in client components.
 */
export async function fetchGuestMenu(token: string): Promise<GuestMenuState> {
  const { url, publishableKey } = getPublicSupabaseEnv();
  const supabase = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.rpc("get_guest_menu", { p_token: token });
  if (error) {
    Sentry.captureException(error, { extra: { rpc: "get_guest_menu" } });
    return { kind: "not_found" };
  }
  return resolveState(data);
}
