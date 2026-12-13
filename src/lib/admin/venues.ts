import type { Database } from "@/lib/supabase/database.types";

export type VenueRow = Pick<
  Database["public"]["Tables"]["venues"]["Row"],
  "id" | "name" | "status" | "trial_ends_at" | "paid_until" | "created_at"
>;

export const VENUE_COLUMNS = "id, name, status, trial_ends_at, paid_until, created_at";

/** Mala slova bez dijakritika, da „kafe“ nađe „Kafé“ i „sasa“ nađe „Saša“ (đ se posebno mapira). */
export function normalizeSearch(input: string): string {
  return input
    .trim()
    .toLocaleLowerCase("sr-Latn")
    .replace(/đ/g, "dj")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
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
