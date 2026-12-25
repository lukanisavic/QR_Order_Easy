/**
 * Upit statusa porudžbina iz browsera gosta (AS-111).
 * F204 (M9 scrutiny FU-C): običan GET, ne Server Action — Next izvršava akcije jednu po jednu, pa je upit koji ne
 * odgovori držao iza sebe sve kasnije upite, porudžbine i pozive konobara. Ovaj se stvarno prekida preko `signal`.
 */
import { DEVICE_TOKEN_HEADER, type DeviceOrdersResult } from "@/lib/guest/device";

export async function fetchDeviceOrders(
  { token, deviceToken }: { token: string; deviceToken: string },
  signal: AbortSignal,
): Promise<DeviceOrdersResult> {
  // Token uređaja ide u zaglavlju, nikad u adresi (logovi servera, istorija, Sentry).
  const res = await fetch(`/m/${encodeURIComponent(token)}/orders`, {
    headers: { [DEVICE_TOKEN_HEADER]: deviceToken },
    cache: "no-store",
    signal,
  });
  if (!res.ok) return { ok: false, error: "unknown" };
  const body = (await res.json()) as DeviceOrdersResult;
  return body.ok && Array.isArray(body.orders) ? body : { ok: false, error: "unknown" };
}
