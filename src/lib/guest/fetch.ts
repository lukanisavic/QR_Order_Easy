import "server-only";
import * as Sentry from "@sentry/nextjs";
import { createClient } from "@supabase/supabase-js";
import { getPublicSupabaseEnv } from "@/lib/supabase/env";
import { cache } from "react";
import { dropMissingFirstImages } from "./first-image";
import { resolveRpcResult, type GuestMenuState } from "./resolve";
import { startGuestTiming } from "./timing";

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
  const timing = startGuestTiming();
  const started = Date.now();
  const result = await supabase.rpc("get_guest_menu", { p_token: token });
  const state = resolveRpcResult(result, (error) =>
    Sentry.captureException(error, { extra: { rpc: "get_guest_menu" } }),
  );
  if (state.kind !== "menu") return state;
  const rpcDone = Date.now();
  // F203 (AS-119): obrisan fajl prve slike ne smije odgoditi prvi ekran
  const categories = await dropMissingFirstImages(state.data.categories, state.data.products, state.data.venue_first_menu_group);
  // F209 (AS-119): u Vercel logovima se vidi gdje je otišlo vrijeme sporog odgovora (bez tokena i naziva)
  console.info(`guest-menu rpc=${rpcDone - started}ms imageCheck=${Date.now() - rpcDone}ms ${timing()}`);
  return { kind: "menu", data: { ...state.data, categories } };
});
