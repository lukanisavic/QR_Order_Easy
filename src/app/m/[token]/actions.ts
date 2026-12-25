"use server";
import * as Sentry from "@sentry/nextjs";
import { createClient } from "@supabase/supabase-js";
import { getPublicSupabaseEnv } from "@/lib/supabase/env";
import { z } from "zod";
import { mapDeviceOrders, type DeviceOrdersResult } from "@/lib/guest/device";
import { mapRpcResult, type SubmitOrderResult } from "@/lib/guest/order";
import { validateSubmitInput } from "@/lib/guest/order-schema";
import { mapServiceRpcResult, type ServiceRequestResult } from "@/lib/guest/service";
import { serviceRequestSchema } from "@/lib/guest/service-schema";

const deviceOrdersSchema = z.object({ token: z.string().min(22).max(200), deviceToken: z.string().min(8).max(200) });

/**
 * Slanje porudžbine gosta (anon). Server prima samo id proizvoda, količine i napomene;
 * cijene i nazive RPC `submit_order` uzima iz baze (AS-121). Bez plaćanja (AS-118).
 *
 * F200, ponovljeno slanje: `submit_order` prvo traži porudžbinu sa istim ključem (sto + uređaj + ključ), pa tek onda provjerava
 * da li je sto aktivan i lokal uključen. Zato ponavljanje već primljenog slanja (izgubljen odgovor) vraća istu porudžbinu i kad su
 * sto ili lokal u međuvremenu isključeni: gost mora saznati da je porudžbina primljena. Novi ključ se tada odbija; ništa novo se ne upisuje.
 */
export async function submitOrderAction(input: unknown): Promise<SubmitOrderResult> {
  const v = validateSubmitInput(input);
  if (!v.ok) return { ok: false, error: v.error };
  const { token, deviceToken, items, note, idempotencyKey, expectedPrices } = v.data;
  try {
    const { url, publishableKey } = getPublicSupabaseEnv();
    const supabase = createClient(url, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase.rpc("submit_order", {
      p_table_token: token,
      p_device_token: deviceToken,
      p_items: items.map((i) => ({ product_id: i.productId, quantity: i.quantity, ...(i.note ? { note: i.note } : {}) })),
      p_note: note ? note : undefined,
      ...(idempotencyKey ? { p_idempotency_key: idempotencyKey } : {}),
      ...(expectedPrices ? { p_expected_prices: expectedPrices } : {}),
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

/**
 * Porudžbine ovog uređaja (posljednja 4 sata) preko RPC `get_device_orders`.
 * Baza filtrira po tokenu uređaja i lokalu stola (AS-113, AS-060).
 */
export async function getDeviceOrdersAction(input: unknown): Promise<DeviceOrdersResult> {
  const parsed = deviceOrdersSchema.safeParse(input);
  if (!parsed.success) return { ok: true, orders: [] };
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
      return { ok: false, error: "unknown" };
    }
    return { ok: true, orders: mapDeviceOrders(data) };
  } catch (e) {
    Sentry.captureException(e, { extra: { rpc: "get_device_orders" } });
    return { ok: false, error: "network" };
  }
}

/**
 * Zahtjev gosta osoblju („Pozovi konobara“, „Želim da platim“) preko RPC `create_service_request`.
 * Baza validira token stola i lokal; anon nema direktan pristup tabeli (AS-114, AS-115).
 */
export async function createServiceRequestAction(input: unknown): Promise<ServiceRequestResult> {
  const parsed = serviceRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };
  try {
    const { url, publishableKey } = getPublicSupabaseEnv();
    const supabase = createClient(url, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase.rpc("create_service_request", {
      p_table_token: parsed.data.token,
      p_device_token: parsed.data.deviceToken,
      p_kind: parsed.data.kind,
    });
    if (error) {
      Sentry.captureException(error, { extra: { rpc: "create_service_request" } });
      return { ok: false, error: "unknown" };
    }
    return mapServiceRpcResult(data);
  } catch (e) {
    Sentry.captureException(e, { extra: { rpc: "create_service_request" } });
    return { ok: false, error: "network" };
  }
}
