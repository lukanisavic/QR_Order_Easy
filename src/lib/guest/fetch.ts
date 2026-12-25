import "server-only";
import * as Sentry from "@sentry/nextjs";
import { createClient } from "@supabase/supabase-js";
import { getPublicSupabaseEnv } from "@/lib/supabase/env";
import { cache } from "react";
import { dropMissingFirstImages } from "./first-image";
import { resolveRpcResult, type GuestMenuState } from "./resolve";

/**
 * Fetches guest menu state from Supabase via SECURITY DEFINER RPC.
 * Uses publishable (anon) key — no authenticated session needed.
 * Server-only: must not be imported in client components.
 */
export const fetchGuestMenu = cache(async (token: string): Promise<GuestMenuState> => {
  const { url, publishableKey } = getPublicSupabaseEnv();
  const supabase = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const result = await supabase.rpc("get_guest_menu", { p_token: token });
  const state = resolveRpcResult(result, (error) =>
    Sentry.captureException(error, { extra: { rpc: "get_guest_menu" } }),
  );
  if (state.kind !== "menu") return state;
  // F203 (AS-119): obrisan fajl prve slike ne smije odgoditi prvi ekran
  const categories = await dropMissingFirstImages(state.data.categories, state.data.products);
  return { kind: "menu", data: { ...state.data, categories } };
});
