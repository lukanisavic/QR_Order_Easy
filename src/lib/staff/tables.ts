// F059: čista logika pregleda stolova (AS-135, AS-136). Bez servera; sigurno za klijent i testove.
import type { StaffOrder } from "@/lib/staff/orders";
import type { RequestKind, StaffRequest } from "@/lib/staff/requests";

export type OverviewTable = { id: string; name: string; number: number; is_active: boolean };

export type TableTile = {
  id: string;
  name: string;
  number: number;
  is_active: boolean;
  /** Broj neposluženih (aktivnih) porudžbina. */
  orderCount: number;
  /** Vrste otvorenih poziva (bez duplikata, redom pojavljivanja). */
  requestKinds: RequestKind[];
  /** Slobodan = nema aktivnih porudžbina ni otvorenih poziva. */
  free: boolean;
};

/**
 * Stolovi po broju. Aktivnost se veže preko table_id (naziv je snimak). Porudžbina/poziv bez poznatog stola
 * (obrisan) se preskače. Neaktivan sto bez aktivnosti se ne prikazuje; sa aktivnošću da.
 * Očekuje samo aktivne porudžbine i otvorene pozive (kako ih drži provider), ali ih i sam filtrira.
 */
export function buildTableTiles(
  tables: readonly OverviewTable[],
  orders: readonly Pick<StaffOrder, "table_id" | "status">[],
  requests: readonly Pick<StaffRequest, "table_id" | "kind" | "resolved_at">[],
): TableTile[] {
  const orderCount = new Map<string, number>();
  for (const o of orders) {
    if (!o.table_id || o.status === "served" || o.status === "rejected") continue;
    orderCount.set(o.table_id, (orderCount.get(o.table_id) ?? 0) + 1);
  }
  const kinds = new Map<string, RequestKind[]>();
  for (const r of requests) {
    if (!r.table_id || r.resolved_at !== null) continue;
    const list = kinds.get(r.table_id) ?? [];
    if (!list.includes(r.kind)) list.push(r.kind);
    kinds.set(r.table_id, list);
  }
  return tables
    .map((t) => {
      const count = orderCount.get(t.id) ?? 0;
      const requestKinds = kinds.get(t.id) ?? [];
      return { ...t, orderCount: count, requestKinds, free: count === 0 && requestKinds.length === 0 };
    })
    .filter((t) => t.is_active || !t.free)
    .sort((a, b) => a.number - b.number || (a.id < b.id ? -1 : 1));
}
