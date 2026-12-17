"use client";
/**
 * GuestMenuCart — meni sa korpom gosta (stanje po stolu u localStorage).
 *
 * AS-102: „Dodaj“ stavlja proizvod u korpu, brojač na dugmetu se odmah ažurira.
 * AS-103: količina stavke se mijenja (+/−).
 * AS-104: stavka se uklanja dugmetom „Ukloni“.
 * AS-107: korpa se učitava iz localStorage nakon osvježavanja.
 */
import { useEffect, useState } from "react";
import { CategoryGrid } from "@/components/guest/category-grid";
import { formatPrice } from "@/lib/format/price";
import { gt } from "@/lib/guest/t";
import {
  addToCart,
  cartCount,
  cartTotal,
  loadCart,
  removeFromCart,
  saveCart,
  setNote,
  MAX_NOTE_LENGTH,
  setQuantity,
  type CartItem,
} from "@/lib/guest/cart";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";

type Props = {
  tableId: string;
  categories: GuestCategory[];
  products: GuestProduct[];
};

export function GuestMenuCart({ tableId, categories, products }: Props) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);

  // Učitavanje nakon montiranja (izbjegava hydration mismatch).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setItems(loadCart(tableId));
    setLoaded(true);
  }, [tableId]);

  useEffect(() => {
    if (loaded) saveCart(tableId, items);
  }, [items, loaded, tableId]);

  const count = cartCount(items);

  return (
    <>
      <CategoryGrid
        categories={categories}
        products={products}
        onAdd={(p) => setItems((cur) => addToCart(cur, p))}
      />

      <button
        type="button"
        className="fixed inset-x-4 bottom-4 mx-auto max-w-2xl rounded-full bg-primary px-5 py-3 font-medium text-primary-foreground shadow-lg"
        data-testid="cart-button"
        onClick={() => setOpen(true)}
      >
        {gt("basket")} (<span data-testid="cart-count">{count}</span>)
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-background p-4"
          role="dialog"
          aria-label={gt("basket")}
          data-testid="cart-panel"
        >
          <div className="mx-auto max-w-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-bold">{gt("basket")}</h2>
              <button
                type="button"
                className="rounded-md border px-3 py-1 text-sm"
                data-testid="cart-close"
                onClick={() => setOpen(false)}
              >
                {gt("cartClose")}
              </button>
            </div>

            {items.length === 0 ? (
              <div data-testid="cart-empty">
                <p className="mb-3 text-muted-foreground">{gt("cartEmpty")}</p>
                <button
                  type="button"
                  className="rounded-md border px-3 py-2 text-sm"
                  data-testid="cart-back-to-menu"
                  onClick={() => setOpen(false)}
                >
                  {gt("cartBackToMenu")}
                </button>
              </div>
            ) : (
              <>
                <ul className="space-y-3">
                  {items.map((item) => (
                    <li
                      key={item.productId}
                      className="flex flex-wrap items-center justify-between gap-3"
                      data-testid="cart-item"
                      data-product-id={item.productId}
                    >
                      <div className="flex-1">
                        <p className="font-medium" data-testid="cart-item-name">
                          {item.name}
                        </p>
                        <p className="text-sm text-muted-foreground" data-testid="cart-item-price">
                          {formatPrice(item.price * item.quantity)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className="h-8 w-8 rounded-md border"
                          aria-label={gt("cartDecrease")}
                          data-testid="cart-decrease"
                          onClick={() => setItems((cur) => setQuantity(cur, item.productId, item.quantity - 1))}
                        >
                          −
                        </button>
                        <span className="w-6 text-center" data-testid="cart-item-qty">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          className="h-8 w-8 rounded-md border"
                          aria-label={gt("cartIncrease")}
                          data-testid="cart-increase"
                          onClick={() => setItems((cur) => setQuantity(cur, item.productId, item.quantity + 1))}
                        >
                          +
                        </button>
                        <button
                          type="button"
                          className="rounded-md border px-2 py-1 text-sm"
                          data-testid="cart-remove"
                          onClick={() => setItems((cur) => removeFromCart(cur, item.productId))}
                        >
                          {gt("cartRemove")}
                        </button>
                      </div>
                      <div className="w-full">
                        <label className="text-sm text-muted-foreground" htmlFor={`note-${item.productId}`}>
                          {gt("cartNoteLabel")}
                        </label>
                        <input
                          id={`note-${item.productId}`}
                          type="text"
                          maxLength={MAX_NOTE_LENGTH}
                          placeholder={gt("cartNotePlaceholder")}
                          className="mt-1 w-full rounded-md border px-2 py-1 text-sm focus-visible:outline focus-visible:outline-2"
                          data-testid="cart-item-note-input"
                          value={item.note ?? ""}
                          onChange={(e) => setItems((cur) => setNote(cur, item.productId, e.target.value))}
                        />
                        <p className="text-right text-xs text-muted-foreground" data-testid="cart-item-note-counter">
                          {(item.note ?? "").length}/{MAX_NOTE_LENGTH}
                        </p>
                        {item.note && (
                          <p className="text-sm italic" data-testid="cart-item-note">
                            {item.note}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-right font-semibold" data-testid="cart-total">
                  {gt("cartTotal")}: {formatPrice(cartTotal(items))}
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
