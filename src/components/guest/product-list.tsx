/**
 * ProductList — proizvodi jedne kategorije (naziv, opis, cijena).
 *
 * AS-100: prikazuje naziv, opis i cijenu proizvoda kategorije.
 * AS-079: proizvod „trenutno nema“ je prikazan kao nedostupan, bez dugmeta za dodavanje.
 * AS-076: cijene isključivo preko formatPrice („3,50 €“).
 *
 * Dugme „Dodaj“ se prikazuje samo kada je zadat onAdd i proizvod je dostupan.
 * F217: kad je proizvod u korpi, umjesto „Dodaj“ stoji izbor količine (design/Main.dc.html). Kolona dugmeta je iste
 * širine u oba slučaja, pa se red ne pomjera pod prstom; „+“ nosi isti data-testid kao „Dodaj“ (ista radnja).
 */
import { formatPrice } from "@/lib/format/price";
import { gt } from "@/lib/guest/t";
import { QuantityStepper } from "@/components/guest/stepper";
import type { GuestProduct } from "@/lib/guest/resolve";

type ProductListProps = {
  products: GuestProduct[];
  onAdd?: (product: GuestProduct) => void;
  /** Količine u korpi po proizvodu. */
  quantities?: Readonly<Record<string, number>>;
  onSetQuantity?: (product: GuestProduct, quantity: number) => void;
};

export function ProductList({ products, onAdd, quantities, onSetQuantity }: ProductListProps) {
  return (
    <ul className="divide-y divide-border rounded-2xl border-[1.5px] border-foreground bg-card px-3 py-1 sm:px-4">
      {products.map((product) => {
        const quantity = quantities?.[product.id] ?? 0;
        const gone = product.is_unavailable;
        return (
          <li
            key={product.id}
            // vrlo uzak ekran (< 360 px): cijena ide ispod naziva, da naziv ima mjesta
            className="grid grid-cols-[minmax(0,1fr)_auto_104px] items-center gap-x-2 py-3.5 max-[359px]:grid-cols-[minmax(0,1fr)_104px]"
            data-testid="guest-product"
            data-product-id={product.id}
          >
            <div className="min-w-0 [overflow-wrap:anywhere] max-[359px]:col-start-1">
              <p className={`text-[17px] font-semibold leading-tight ${gone ? "text-muted-foreground" : ""}`} data-testid="product-name">
                {product.name}
              </p>
              {product.description && (
                <p className="mt-[3px] text-sm leading-[1.35] text-muted-foreground" data-testid="product-description">
                  {product.description}
                </p>
              )}
            </div>
            <span
              className={`justify-self-end whitespace-nowrap text-base font-semibold tabular-nums max-[359px]:col-start-1 max-[359px]:mt-1 max-[359px]:justify-self-start ${gone ? "text-muted-foreground" : ""}`}
              data-testid="product-price"
            >
              {formatPrice(product.price)}
            </span>
            <div className="flex min-h-12 items-center justify-end max-[359px]:col-start-2 max-[359px]:row-span-2 max-[359px]:row-start-1">
              {gone ? (
                <span
                  className="flex min-h-11 w-full items-center justify-center rounded-xl border-[1.5px] border-dashed border-muted-foreground bg-secondary px-1 text-center text-[13px] font-semibold leading-tight"
                  data-testid="product-unavailable"
                >
                  {gt("unavailable")}
                </span>
              ) : onAdd && quantity > 0 && onSetQuantity ? (
                <QuantityStepper
                  className="w-full"
                  quantity={quantity}
                  name={product.name}
                  onChange={(q) => (q > quantity ? onAdd(product) : onSetQuantity(product, q))}
                  testIds={{ decrease: "product-decrease", quantity: "product-qty", increase: "product-add" }}
                />
              ) : (
                onAdd && (
                  <button
                    type="button"
                    className="guest-accent h-12 w-full cursor-pointer rounded-xl text-base font-bold"
                    data-testid="product-add"
                    aria-label={`${gt("add")}: ${product.name}`}
                    onClick={() => onAdd(product)}
                  >
                    {gt("add")}
                  </button>
                )
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
