"use server";
import * as Sentry from "@sentry/nextjs";
import { createClient } from "@supabase/supabase-js";
import { getPublicSupabaseEnv } from "@/lib/supabase/env";
import { mapRpcResult, validateSubmitInput, type SubmitOrderResult } from "@/lib/guest/order";

/**
 * Slanje porudžbine gosta (anon). Server prima samo id proizvoda, količine i napomene;
 * cijene i nazive RPC `submit_order` uzima iz baze (AS-121). Bez plaćanja (AS-118).
 */
export async function submitOrderAction(input: unknown): Promise<SubmitOrderResult> {
  const v = validateSubmitInput(input);
  if (!v.ok) return { ok: false, error: v.error };
  const { token, deviceToken, items, note } = v.data;
  try {
    const { url, publishableKey } = getPublicSupabaseEnv();
    const supabase = createClient(url, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase.rpc("submit_order", {
      p_table_token: token,
      p_device_token: deviceToken,
      p_items: items.map((i) => ({ product_id: i.productId, quantity: i.quantity, ...(i.note ? { note: i.note } : {}) })),
      p_note: note?.trim() ? note.trim() : undefined,
    });
    if (error) {
      Sentry.captureException(error, { extra: { rpc: "submit_order" } });
      return { ok: false, error: "unknown" };
    }
    return mapRpcResult(data);
  } catch (e) {
    Sentry.captureException(e, { extra: { rpc: "submit_order" } });
    return { ok: false, error: "network" };
  }
}
