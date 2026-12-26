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
    <ul className="mt-[22px] divide-y divide-border rounded-2xl border-[1.5px] border-foreground bg-card px-4 py-1">
      {products.map((product) => (
        <li
          key={product.id}
          className={`flex items-center justify-between gap-2.5 py-3.5 ${product.is_unavailable ? "opacity-60" : ""}`}
          data-testid="guest-product"
          data-product-id={product.id}
        >
          <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            <p className="text-[17px] font-semibold leading-tight" data-testid="product-name">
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
          <div className="flex shrink-0 items-center gap-2.5">
            <span className="whitespace-nowrap text-base font-semibold tabular-nums" data-testid="product-price">
              {formatPrice(product.price)}
            </span>
            {onAdd && !product.is_unavailable && (
              <button
                type="button"
                className="guest-accent h-11 w-[88px] cursor-pointer rounded-xl text-base font-bold"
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
