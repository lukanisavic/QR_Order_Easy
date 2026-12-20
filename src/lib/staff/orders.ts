// F052: čista logika liste aktivnih porudžbina osoblja (bez importa servera, sigurno za klijent i testove).
import type { OrderStatus } from "@/lib/orders/status";

export type StaffOrderItem = {
  id: string;
  name_snapshot: string;
  quantity: number;
  price_snapshot: number;
  note: string | null;
};

export type StaffOrder = {
  id: string;
  venue_id: string;
  table_name: string | null;
  daily_number: number;
  status: OrderStatus;
  note: string | null;
  created_at: string;
  items: StaffOrderItem[];
};

/** Aktivne = još nisu posluzene ni odbijene. */
export const ACTIVE_STATUSES: readonly OrderStatus[] = ["pending", "accepted", "preparing", "ready"];

export function isActiveStatus(status: string): boolean {
  return (ACTIVE_STATUSES as readonly string[]).includes(status);
}

/** Ukupno u centima (izbjegava greške zaokruživanja decimalnih brojeva). */
export function orderTotalCents(items: readonly Pick<StaffOrderItem, "quantity" | "price_snapshot">[]): number {
  return items.reduce((sum, i) => sum + Math.round(Number(i.price_snapshot) * 100) * i.quantity, 0);
}

export function orderTotal(items: readonly Pick<StaffOrderItem, "quantity" | "price_snapshot">[]): number {
  return orderTotalCents(items) / 100;
}

/** Najstarija prva; pri istom trenutku po rednom broju dana pa po id-u (stabilan redoslijed). */
export function compareOrders(a: StaffOrder, b: StaffOrder): number {
  const t = Date.parse(a.created_at) - Date.parse(b.created_at);
  if (t !== 0) return t;
  if (a.daily_number !== b.daily_number) return a.daily_number - b.daily_number;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Dodaje ili zamjenjuje porudžbinu (po id-u, bez duplikata); neaktivna se uklanja. Vraća novu sortiranu listu. */
export function upsertOrder(list: readonly StaffOrder[], order: StaffOrder): StaffOrder[] {
  const rest = list.filter((o) => o.id !== order.id);
  if (!isActiveStatus(order.status)) return rest;
  return [...rest, order].sort(compareOrders);
}

export function removeOrder(list: readonly StaffOrder[], id: string): StaffOrder[] {
  return list.filter((o) => o.id !== id);
}

/** Priprema potpunu listu sa servera: samo aktivne, bez duplikata, sortirano. */
export function normalizeOrders(rows: readonly StaffOrder[]): StaffOrder[] {
  return rows.reduce<StaffOrder[]>((acc, o) => upsertOrder(acc, o), []);
}

type RawItem = Partial<StaffOrderItem> & { id: string };
export type RawOrderRow = Omit<StaffOrder, "items"> & { order_items?: RawItem[] | null };

/** Red iz baze (sa ugniježdenim stavkama) u oblik za prikaz; stavke po vremenu unosa. */
export function toStaffOrder(row: RawOrderRow & { order_items?: (RawItem & { created_at?: string })[] | null }): StaffOrder {
  const items = [...(row.order_items ?? [])]
    .sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? "") || a.id.localeCompare(b.id))
    .map((i) => ({
      id: i.id,
      name_snapshot: i.name_snapshot ?? "",
      quantity: Number(i.quantity ?? 0),
      price_snapshot: Number(i.price_snapshot ?? 0),
      note: i.note ?? null,
    }));
  return {
    id: row.id,
    venue_id: row.venue_id,
    table_name: row.table_name,
    daily_number: row.daily_number,
    status: row.status,
    note: row.note,
    created_at: row.created_at,
    items,
  };
}
