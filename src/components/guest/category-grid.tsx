/**
 * CategoryGrid — displays guest menu categories as image cards.
 *
 * AS-099: Kategorije se gostu prikazuju kao kartice sa slikom.
 * AS-101: Kategorija bez vidljivih proizvoda se ne prikazuje gostu.
 * AS-066 (gostova polovina): Kategorije se prikazuju u redosljedu koji je
 *         vlasnik postavio (order preserved from get_guest_menu RPC).
 *
 * Notes:
 * - image_url supports both Supabase Storage URLs (https://...) and
 *   built-in gallery relative paths (/galerija/...).
 * - Products are listed inline under each category card.
 */
import { formatPrice } from "@/lib/format/price";
import { getVisibleCategories, getCategoryProducts } from "@/lib/guest/categories";
import { gt } from "@/lib/guest/t";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";

type CategoryGridProps = {
  categories: GuestCategory[];
  products: GuestProduct[];
};

export function CategoryGrid({ categories, products }: CategoryGridProps) {
  const visibleCategories = getVisibleCategories(categories, products);

  if (visibleCategories.length === 0) {
    return (
      <p className="text-muted-foreground" data-testid="guest-empty-menu">
        {gt("emptyMenu")}
      </p>
    );
  }

  return (
    <div data-testid="category-grid">
      {visibleCategories.map((cat) => {
        const catProducts = getCategoryProducts(cat.id, products);
        return (
          <section
            key={cat.id}
            className="mb-8 overflow-hidden rounded-xl border bg-card"
            data-testid="guest-category"
            data-category-id={cat.id}
          >
            {/* Category image card header — supports Supabase Storage URLs and /galerija/ paths */}
            {cat.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={cat.image_url}
                alt={cat.name}
                className="h-36 w-full object-cover"
                data-testid="category-image"
              />
            ) : (
              <div
                className="h-10 w-full bg-muted"
                data-testid="category-image-placeholder"
                aria-hidden="true"
              />
            )}

            <div className="p-4">
              <h2 className="mb-3 text-lg font-semibold" data-testid="category-name">
                {cat.name}
              </h2>

              <ul className="space-y-3">
                {catProducts.map((product) => (
                  <li
                    key={product.id}
                    className="flex items-start justify-between gap-4"
                    data-testid="guest-product"
                    data-product-id={product.id}
                  >
                    <div className="flex-1">
                      <p className="font-medium" data-testid="product-name">
                        {product.name}
                      </p>
                      {product.description && (
                        <p
                          className="mt-0.5 text-sm text-muted-foreground"
                          data-testid="product-description"
                        >
                          {product.description}
                        </p>
                      )}
                      {product.is_unavailable && (
                        <span
                          className="mt-1 inline-block rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                          data-testid="product-unavailable"
                        >
                          {gt("unavailable")}
                        </span>
                      )}
                    </div>
                    <span
                      className="shrink-0 font-semibold"
                      data-testid="product-price"
                    >
                      {formatPrice(product.price)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        );
      })}
    </div>
  );
}
