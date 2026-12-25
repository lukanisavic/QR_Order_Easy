import * as Sentry from "@sentry/nextjs";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { DEVICE_TOKEN_HEADER, mapDeviceOrders, type DeviceOrdersResult } from "@/lib/guest/device";
import { getPublicSupabaseEnv } from "@/lib/supabase/env";

const deviceOrdersSchema = z.object({ token: z.string().min(22).max(200), deviceToken: z.string().min(8).max(200) });

const answer = (result: DeviceOrdersResult) =>
  Response.json(result, { headers: { "cache-control": "private, no-store", "cdn-cache-control": "no-store" } });

/**
 * Porudžbine ovog uređaja (posljednja 4 sata) preko RPC `get_device_orders`.
 * Baza filtrira po tokenu uređaja i lokalu stola (AS-113, AS-060).
 * F204 (AS-111): GET ruta umjesto Server Action-a, da upit koji visi ne blokira porudžbine i pozive osoblja.
 */
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }): Promise<Response> {
  // Čitanje zaglavlja je izvan try: tako ruta ostaje dinamična (Cache Components).
  const deviceToken = request.headers.get(DEVICE_TOKEN_HEADER);
  const parsed = deviceOrdersSchema.safeParse({ ...(await params), deviceToken });
  if (!parsed.success) return answer({ ok: true, orders: [] });
  try {
    const { url, publishableKey } = getPublicSupabaseEnv();
    const supabase = createClient(url, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase.rpc("get_device_orders", {
      p_table_token: parsed.data.token,
      p_device_token: parsed.data.deviceToken,
    });
    if (error) {
      Sentry.captureException(error, { extra: { rpc: "get_device_orders" } });
      return answer({ ok: false, error: "unknown" });
    }
    return answer({ ok: true, orders: mapDeviceOrders(data) });
  } catch (e) {
    Sentry.captureException(e, { extra: { rpc: "get_device_orders" } });
    return answer({ ok: false, error: "network" });
  }
}
