import { toMenuGroup, type MenuGroup } from "@/lib/menu/groups";
import { storedImageUrl } from "@/lib/storage/stored-image";

/**
 * Pure types and functions for the guest menu feature.
 * No server-only imports — safe to use in unit tests.
 */

export type GuestCategory = {
  id: string;
  name: string;
  position: number;
  image_url: string | null;
  /** F213: grupa kategorije; resolveState je uvijek popunjava. */
  menu_group?: MenuGroup;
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
  /** F213 (AS-200): grupa na kojoj se meni otvara; resolveState je uvijek popunjava. */
  venue_first_menu_group?: MenuGroup;
  categories: GuestCategory[];
  products: GuestProduct[];
};

export type GuestMenuState =
  | { kind: "not_found" }
  | { kind: "error" }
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
  return {
    kind: "menu",
    data: {
      ...d,
      venue_logo_url: storedImageUrl(d.venue_logo_url),
      venue_first_menu_group: toMenuGroup(d.venue_first_menu_group),
      categories: (d.categories ?? []).map((c) => ({
        ...c,
        image_url: storedImageUrl(c.image_url),
        menu_group: toMenuGroup(c.menu_group),
      })),
    },
  };
}

/**
 * Interprets the RPC outcome: a database/network error is a load error
 * (never "not found"); a null result is the real "not found".
 * `report` receives the error for monitoring (must not carry guest data).
 */
export function resolveRpcResult(
  result: { data: unknown; error: unknown },
  report: (error: unknown) => void,
): GuestMenuState {
  if (result.error) {
    report(result.error);
    return { kind: "error" };
  }
  return resolveState(result.data);
}
