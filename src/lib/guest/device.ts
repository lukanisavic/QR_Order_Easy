/**
 * Porudžbine sa uređaja gosta — čista logika (bez servera).
 *
 * AS-113: gost vidi samo porudžbine svog uređaja (filtrira baza, RPC get_device_orders).
 * Ovdje se samo validira i oblikuje odgovor.
 */
export { getDeviceToken } from "@/lib/guest/order";

/** Zaglavlje kojim upit statusa nosi token uređaja (ruta /m/<token>/orders). */
export const DEVICE_TOKEN_HEADER = "x-device-token";

export type DeviceOrderStatus = "pending" | "accepted" | "preparing" | "ready" | "served" | "rejected";

export type DeviceOrderItem = { name: string; price: number; quantity: number; note: string | null };

export type DeviceOrder = {
  id: string;
  dailyNumber: number;
  status: DeviceOrderStatus;
  note: string | null;
  rejectReason: string | null;
  createdAt: string;
  tableName: string;
  items: DeviceOrderItem[];
  total: number;
};

export type DeviceOrdersResult = { ok: true; orders: DeviceOrder[] } | { ok: false; error: "network" | "unknown" };

const STATUSES: readonly DeviceOrderStatus[] = ["pending", "accepted", "preparing", "ready", "served", "rejected"];

/** Mapira odgovor RPC-a `get_device_orders`; nevažeći redovi se preskaču. */
export function mapDeviceOrders(raw: unknown): DeviceOrder[] {
  if (!Array.isArray(raw)) return [];
  const out: DeviceOrder[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    if (typeof o.id !== "string" || typeof o.daily_number !== "number") continue;
    const status = STATUSES.find((s) => s === o.status);
    if (!status) continue;
    const items: DeviceOrderItem[] = (Array.isArray(o.items) ? o.items : []).flatMap((i) => {
      if (!i || typeof i !== "object") return [];
      const it = i as Record<string, unknown>;
      const price = Number(it.price);
      if (typeof it.name !== "string" || !Number.isFinite(price) || typeof it.quantity !== "number") return [];
      return [{ name: it.name, price, quantity: it.quantity, note: typeof it.note === "string" ? it.note : null }];
    });
    out.push({
      id: o.id,
      dailyNumber: o.daily_number,
      status,
      note: typeof o.note === "string" ? o.note : null,
      rejectReason: typeof o.reject_reason === "string" ? o.reject_reason : null,
      createdAt: typeof o.created_at === "string" ? o.created_at : "",
      tableName: typeof o.table_name === "string" ? o.table_name : "",
      items,
      total: Math.round(items.reduce((s, i) => s + i.price * i.quantity, 0) * 100) / 100,
    });
  }
  return out;
}
