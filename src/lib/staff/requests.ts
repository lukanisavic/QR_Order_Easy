// F058: čista logika liste otvorenih poziva konobara i zahtjeva za plaćanje (bez servera, sigurno za klijent i testove).
import { arrivedDuringLoad, reviveIfNewer, type FreshRows, type SeenRanks, type SoftGone } from "@/lib/staff/orders";

export type RequestKind = "waiter" | "pay_card" | "pay_cash";
export const REQUEST_KINDS: readonly RequestKind[] = ["waiter", "pay_card", "pay_cash"];

export type StaffRequest = {
  id: string;
  venue_id: string;
  /** F059: veza za pregled stolova. */
  table_id: string | null;
  table_name: string | null;
  kind: RequestKind;
  created_at: string;
  resolved_at: string | null;
};

export function isOpenRequest(r: Pick<StaffRequest, "resolved_at">): boolean {
  return r.resolved_at === null;
}

/** Najstariji prvi; pri istom trenutku po id-u (stabilan redoslijed). */
export function compareRequests(a: StaffRequest, b: StaffRequest): number {
  const t = Date.parse(a.created_at) - Date.parse(b.created_at);
  if (t !== 0) return t;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Dodaje ili zamjenjuje zahtjev (po id-u); riješen se uklanja. */
export function upsertRequest(list: readonly StaffRequest[], r: StaffRequest): StaffRequest[] {
  const rest = list.filter((x) => x.id !== r.id);
  if (!isOpenRequest(r)) return rest;
  return [...rest, r].sort(compareRequests);
}

export function removeRequest(list: readonly StaffRequest[], id: string): StaffRequest[] {
  return list.filter((r) => r.id !== id);
}

export function normalizeRequests(rows: readonly StaffRequest[]): StaffRequest[] {
  return rows.reduce<StaffRequest[]>((acc, r) => upsertRequest(acc, r), []);
}

type RawRequestRow = {
  id: string;
  venue_id: string;
  table_id?: string | null;
  kind: RequestKind;
  created_at: string;
  resolved_at: string | null;
  tables?: { name?: string | null; number?: number | null } | { name?: string | null; number?: number | null }[] | null;
};

export function toStaffRequest(row: RawRequestRow): StaffRequest {
  const t = Array.isArray(row.tables) ? row.tables[0] : row.tables;
  return {
    id: row.id,
    venue_id: row.venue_id,
    table_id: row.table_id ?? null,
    table_name: t?.name?.trim() ? t.name : t?.number != null ? String(t.number) : null,
    kind: row.kind,
    created_at: row.created_at,
    resolved_at: row.resolved_at,
  };
}

// Riješen je kraj puta: stariji odgovor (otvoren zahtjev) ga ne smije oživjeti.
const OPEN_RANK = 0;
const RESOLVED_RANK = 1;
const rankOf = (r: Pick<StaffRequest, "resolved_at">) => (r.resolved_at === null ? OPEN_RANK : RESOLVED_RANK);

/** Pamti viđeno stanje; vraća false ako je podatak zastario (tada ga treba odbaciti). */
export function noteRequest(seen: SeenRanks, r: Pick<StaffRequest, "id" | "resolved_at">): boolean {
  if ((seen.get(r.id) ?? -1) > rankOf(r)) return false;
  seen.set(r.id, rankOf(r));
  return true;
}

/** Zahtjev je pouzdano riješen (izričit odgovor): svaki raniji "otvoren" odgovor je zastario. */
export function noteResolved(seen: SeenRanks, id: string): void {
  seen.set(id, RESOLVED_RANK);
}

export type MergeRequestOpts = { soft?: SoftGone; startedSeq?: number; fresh?: FreshRows };

export function mergeFetchedRequests(
  current: readonly StaffRequest[],
  fetched: readonly StaffRequest[],
  seen: SeenRanks,
  opts: MergeRequestOpts = {},
): StaffRequest[] {
  const byId = new Map(current.map((r) => [r.id, r]));
  const out: StaffRequest[] = [];
  for (const r of fetched) {
    reviveIfNewer(seen, opts.soft, r.id, opts.startedSeq);
    if (noteRequest(seen, r)) out.push(r);
    else {
      const keep = byId.get(r.id);
      if (keep) out.push(keep);
    }
  }
  out.push(...arrivedDuringLoad(current, fetched, opts.fresh, opts.startedSeq));
  return normalizeRequests(out);
}
