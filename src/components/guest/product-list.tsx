/**
 * ProductList — proizvodi jedne kategorije (naziv, opis, cijena).
 *
 * AS-100: prikazuje naziv, opis i cijenu proizvoda kategorije.
 * AS-079: proizvod „trenutno nema“ je prikazan kao nedostupan, bez dugmeta za dodavanje.
 * AS-076: cijene isključivo preko formatPrice („3,50 €“).
 *
 * Dugme „Dodaj“ se prikazuje samo kada je zadat onAdd i proizvod je dostupan.
 */
import { formatPrice } from "@/lib/format/price";
import { gt } from "@/lib/guest/t";
import type { GuestProduct } from "@/lib/guest/resolve";

type ProductListProps = {
  products: GuestProduct[];
  onAdd?: (product: GuestProduct) => void;
};

export function ProductList({ products, onAdd }: ProductListProps) {
  return (
    <ul className="space-y-3">
      {products.map((product) => (
        <li
          key={product.id}
          className={`flex items-start justify-between gap-4 ${product.is_unavailable ? "opacity-60" : ""}`}
          data-testid="guest-product"
          data-product-id={product.id}
        >
          <div className="flex-1">
            <p className="font-medium" data-testid="product-name">
              {product.name}
            </p>
            {product.description && (
              <p className="mt-0.5 text-sm text-muted-foreground" data-testid="product-description">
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
          <div className="flex shrink-0 flex-col items-end gap-2">
            <span className="font-semibold" data-testid="product-price">
              {formatPrice(product.price)}
            </span>
            {onAdd && !product.is_unavailable && (
              <button
                type="button"
                className="rounded-md border px-3 py-1 text-sm"
                data-testid="product-add"
                onClick={() => onAdd(product)}
              >
                {gt("add")}
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
