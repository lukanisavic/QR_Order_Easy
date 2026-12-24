import type { Database } from "@/lib/supabase/database.types";

export type VenueRow = Pick<
  Database["public"]["Tables"]["venues"]["Row"],
  "id" | "name" | "status" | "trial_ends_at" | "paid_until" | "created_at"
>;

export const VENUE_COLUMNS = "id, name, status, trial_ends_at, paid_until, created_at";

/**
 * Mala slova bez dijakritika, da „kafe“ nađe „Kafé“ i „sasa“ nađe „Saša“.
 * „đ“, „dj“ i „d“ se svode na isto „d“ (pa „durda“, „djurdja“ i „Đurđa“ međusobno se nalaze),
 * a višestruki razmaci (i tabovi, nbsp) postaju jedan.
 */
export function normalizeSearch(input: string): string {
  return input
    .toLocaleLowerCase("sr-Latn")
    .replace(/đ/g, "d")
    .replace(/dj/g, "d")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export const PAGE_SIZE = 24;
const FETCH_BATCH = 1000;

type RangeQuery = {
  order: (column: string, opts?: { ascending: boolean }) => RangeQuery;
  range: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: unknown }>;
};
type VenueSource = { from: (table: "venues") => { select: (columns: string) => unknown } };

/** Čita sve lokale u paketima (PostgREST ograničava jedan odgovor na 1000 redova); stabilan redoslijed. */
export async function fetchAllVenues(
  supabase: VenueSource,
  build?: (q: unknown) => unknown,
): Promise<{ data: VenueRow[]; error: unknown }> {
  const out: VenueRow[] = [];
  for (let from = 0; ; from += FETCH_BATCH) {
    let q: unknown = supabase.from("venues").select(VENUE_COLUMNS);
    if (build) q = build(q);
    const { data, error } = await (q as RangeQuery).order("created_at").order("id").range(from, from + FETCH_BATCH - 1);
    if (error) return { data: [], error };
    const rows = (data ?? []) as VenueRow[];
    out.push(...rows);
    if (rows.length < FETCH_BATCH) break;
  }
  return { data: out, error: null };
}

/** Stranica (1-bazirana) iz liste; nevažeći broj daje prvu, prevelik daje zadnju. */
export function paginate<T>(items: T[], page: number, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Number.isInteger(page) && page >= 1 ? Math.min(page, pages) : 1;
  return { items: items.slice((current - 1) * size, current * size), page: current, pages };
}

export function parsePageParam(value: string | string[] | undefined): number {
  const v = Array.isArray(value) ? value[0] : value;
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 100000 ? n : 1;
}

export function filterVenuesByName<T extends { name: string }>(venues: T[], query: string | undefined): T[] {
  const q = normalizeSearch(query ?? "");
  if (!q) return venues;
  return venues.filter((v) => normalizeSearch(v.name).includes(q));
}

/** Lokali koji čekaju odobrenje idu zasebno (najstariji prvi), ostali po nazivu. */
export function splitVenues<T extends Pick<VenueRow, "name" | "status" | "created_at">>(venues: T[]) {
  const pending = venues
    .filter((v) => v.status === "pending")
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const others = venues
    .filter((v) => v.status !== "pending")
    .sort((a, b) => a.name.localeCompare(b.name, "sr-Latn"));
  return { pending, others };
}

export function parseSearchParam(value: string | string[] | undefined): string {
  const v = Array.isArray(value) ? value[0] : value;
  return (v ?? "").slice(0, 100);
}
