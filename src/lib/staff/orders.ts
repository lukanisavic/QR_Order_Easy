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
  /** F059: veza za pregled stolova (naziv je samo snimak); null ako je sto obrisan. */
  table_id: string | null;
  table_name: string | null;
  daily_number: number;
  status: OrderStatus;
  note: string | null;
  created_at: string;
  /** F062: snimljeno ime zaposlenog koji je prihvatio (ostaje tačno i kad je zaposleni preimenovan/obrisan); pokazuje se samo vlasniku. */
  accepted_by_name?: string | null;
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
export type RawOrderRow = Omit<StaffOrder, "items" | "accepted_by_name"> & { accepted_by_name?: string | null; order_items?: RawItem[] | null };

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
    table_id: row.table_id ?? null,
    table_name: row.table_name,
    daily_number: row.daily_number,
    status: row.status,
    note: row.note,
    created_at: row.created_at,
    ...(row.accepted_by_name !== undefined ? { accepted_by_name: row.accepted_by_name } : {}),
    items,
  };
}

// F057: redosljed statusa; stariji podatak nikad ne prepisuje noviji (Realtime, reload i odgovor akcije mogu stići obrnutim redom).
const STATUS_RANK: Record<OrderStatus, number> = { pending: 0, accepted: 1, preparing: 2, ready: 3, served: 4, rejected: 4 };

export function statusRank(status: OrderStatus): number {
  return STATUS_RANK[status] ?? 0;
}

export type SeenRanks = Map<string, number>;

/** Je li podatak stariji od najnovijeg viđenog za tu porudžbinu. */
export function isStaleOrder(seen: ReadonlyMap<string, number>, o: Pick<StaffOrder, "id" | "status">): boolean {
  return (seen.get(o.id) ?? -1) > statusRank(o.status);
}

/** Pamti najviši viđeni rang; vraća false ako je podatak zastario (tada ga treba odbaciti). */
export function noteOrder(seen: SeenRanks, o: Pick<StaffOrder, "id" | "status">): boolean {
  if (isStaleOrder(seen, o)) return false;
  seen.set(o.id, statusRank(o.status));
  return true;
}

/** Porudžbina nestala sa servera (obrisano): svaki raniji podatak je zastario, trajno. */
export function noteGone(seen: SeenRanks, id: string): void {
  seen.set(id, Number.MAX_SAFE_INTEGER);
}

/**
 * Privremeno nestala: pojedinačno čitanje je vratilo null (RLS vraća 0 redova bez greške i kad je sesija
 * trenutno neispravna ili lokal privremeno nije aktivan). Odgovori učitavanja liste koja je počela ranije
 * je ne smiju oživjeti, ali lista koja je POČELA poslije mora (vidi mergeFetched).
 */
export type SoftGone = Map<string, number>;

export function noteMissing(seen: SeenRanks, soft: SoftGone, id: string, loadsStarted: number): void {
  seen.set(id, Number.MAX_SAFE_INTEGER);
  soft.set(id, loadsStarted);
}

/** Je li lista čije je učitavanje počelo kao startedSeq-to (redni broj) smije vratiti privremeno nestali red. */
export function reviveIfNewer(seen: SeenRanks, soft: SoftGone | undefined, id: string, startedSeq: number | undefined): boolean {
  const at = soft?.get(id);
  if (at === undefined || startedSeq === undefined || startedSeq <= at) return false;
  soft!.delete(id);
  seen.delete(id);
  return true;
}

/** Redovi dodani događajem ili odgovorom akcije: id -> redni broj zadnjeg učitavanja liste pokrenutog do tada. */
export type FreshRows = Map<string, number>;

/**
 * Redovi iz tekuće liste kojih nema u odgovoru zato što su stigli dok je to učitavanje trajalo (odgovor ih još nije mogao
 * vidjeti). Učitavanje pokrenuto poslije njih je mjerodavno i smije ih ukloniti.
 */
export function arrivedDuringLoad<T extends { id: string }>(current: readonly T[], fetched: readonly T[], fresh: FreshRows | undefined, startedSeq: number | undefined): T[] {
  if (!fresh || startedSeq === undefined) return [];
  const ids = new Set(fetched.map((x) => x.id));
  return current.filter((x) => !ids.has(x.id) && (fresh.get(x.id) ?? -1) >= startedSeq);
}

export type MergeOpts = { soft?: SoftGone; startedSeq?: number; fresh?: FreshRows };

/** Lista sa servera spojena sa tekućom: zastarjeli redovi zadržavaju tekuću (noviju) verziju. */
export function mergeFetched(current: readonly StaffOrder[], fetched: readonly StaffOrder[], seen: SeenRanks, opts: MergeOpts = {}): StaffOrder[] {
  const byId = new Map(current.map((o) => [o.id, o]));
  const out: StaffOrder[] = [];
  for (const o of fetched) {
    reviveIfNewer(seen, opts.soft, o.id, opts.startedSeq);
    if (noteOrder(seen, o)) out.push(o);
    else {
      const keep = byId.get(o.id);
      if (keep) out.push(keep);
    }
  }
  out.push(...arrivedDuringLoad(current, fetched, opts.fresh, opts.startedSeq));
  return normalizeOrders(out);
}
