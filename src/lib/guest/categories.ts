/**
 * Pure helper functions for guest category display.
 * No I/O — testable without mocking.
 *
 * AS-099: Kategorije se gostu prikazuju kao kartice sa slikom.
 * AS-101: Kategorija bez vidljivih proizvoda se ne prikazuje gostu.
 * AS-066: Kategorije se prikazuju u redosljedu koji je vlasnik postavio (position).
 */
import type { GuestCategory, GuestProduct } from "./resolve";

/**
 * Returns categories that have at least one visible product,
 * preserving the order received from the RPC (sorted by position, created_at, id).
 *
 * This satisfies AS-101: a category with no visible products is excluded.
 * Order preservation satisfies the guest half of AS-066.
 */
export function getVisibleCategories(
  categories: GuestCategory[],
  products: GuestProduct[],
): GuestCategory[] {
  return categories.filter((cat) =>
    products.some((p) => p.category_id === cat.id),
  );
}

/**
 * Returns products that belong to the given category, in the order
 * received from the RPC (sorted by position, created_at, id).
 */
export function getCategoryProducts(
  categoryId: string,
  products: GuestProduct[],
): GuestProduct[] {
  return products.filter((p) => p.category_id === categoryId);
}
