/**
 * Pure types and functions for the guest menu feature.
 * No server-only imports — safe to use in unit tests.
 */

export type GuestCategory = {
  id: string;
  name: string;
  position: number;
  image_url: string | null;
};

export type GuestProduct = {
  id: string;
  category_id: string;
  name: string;
  description: string | null;
  price: number;
  is_unavailable: boolean;
  position: number;
};

export type GuestMenuData = {
  table_id: string;
  table_name: string;
  table_is_active: boolean;
  venue_id: string;
  venue_name: string;
  venue_status: string;
  venue_logo_url: string | null;
  venue_brand_color: string | null;
  categories: GuestCategory[];
  products: GuestProduct[];
};

export type GuestMenuState =
  | { kind: "not_found" }
  | { kind: "inactive" }
  | { kind: "disabled"; venue_name: string }
  | { kind: "menu"; data: GuestMenuData };

/**
 * Pure function: interprets raw RPC result into a typed state.
 * No I/O — testable without mocking.
 */
export function resolveState(raw: unknown): GuestMenuState {
  if (raw === null || raw === undefined) return { kind: "not_found" };
  const d = raw as GuestMenuData;
  if (!d.table_is_active) return { kind: "inactive" };
  if (d.venue_status !== "trial" && d.venue_status !== "active") {
    return { kind: "disabled", venue_name: d.venue_name };
  }
  return { kind: "menu", data: d };
}
