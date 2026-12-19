"use client";
/**
 * GuestMenuCart — meni sa korpom gosta (stanje po stolu u localStorage).
 *
 * AS-102: „Dodaj“ stavlja proizvod u korpu, brojač na dugmetu se odmah ažurira.
 * AS-103: količina stavke se mijenja (+/−).
 * AS-104: stavka se uklanja dugmetom „Ukloni“.
 * AS-107: korpa se učitava iz localStorage nakon osvježavanja.
 */
import { useEffect, useRef, useState, useTransition } from "react";
import { MyOrders } from "@/components/guest/my-orders";
import { CategoryGrid } from "@/components/guest/category-grid";
import { formatPrice } from "@/lib/format/price";
import { gt } from "@/lib/guest/t";
import { submitOrderAction } from "@/app/m/[token]/actions";
import { getDeviceToken, toExpectedPrices, toOrderItems, MAX_ORDER_NOTE_LENGTH, type SubmitOrderError } from "@/lib/guest/order";
import {
  addToCart,
  cartCount,
  cartStorageKey,
  lineStatus,
  loadCart,
  orderableTotal,
  parseCart,
  refreshFromMenu,
  removeSent,
  removeFromCart,
  saveCart,
  setNote,
  MAX_NOTE_LENGTH,
  MAX_QUANTITY,
  setQuantity,
  type CartItem,
} from "@/lib/guest/cart";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";

type Props = {
  token?: string;
  tableId: string;
  categories: GuestCategory[];
  products: GuestProduct[];
};

export function GuestMenuCart({ token, tableId, categories, products }: Props) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [orderNote, setOrderNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  // Ključ idempotencije po pokušaju slanja; isti sadržaj => isti ključ (ponavljanje poslije izgubljenog odgovora).
  // Cijene koje je server prijavio (price_changed) i koje meni na stranici još ne zna.
  const [serverPrices, setServerPrices] = useState<Record<string, number>>({});
  const attempt = useRef<{ key: string; fingerprint: string } | null>(null);

  // Učitavanje nakon montiranja (izbjegava hydration mismatch).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setItems(loadCart(tableId));
    setLoaded(true);
  }, [tableId]);

  useEffect(() => {
    if (loaded) saveCart(tableId, items);
  }, [items, loaded, tableId]);

  // AS-106: naziv i cijena stavki uvijek iz trenutnog menija (pri učitavanju i promjeni `products`).
  useEffect(() => {
    if (!loaded) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setItems((cur) =>
      refreshFromMenu(cur, products.map((p) => (p.id in serverPrices ? { ...p, price: serverPrices[p.id] } : p))),
    );
  }, [products, loaded, items, serverPrices]);

  // Sinhronizacija tabova: promjena korpe u drugom tabu.
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== cartStorageKey(tableId)) return;
      setItems(parseCart(e.newValue));
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [tableId]);

  function closeCart() {
    setConfirmed(null);
    setOpen(false);
  }

  const count = cartCount(items);

  function errorText(code: SubmitOrderError, productName?: string, productId?: string): string {
    if (code === "product_unavailable") {
      productName ??= productId ? items.find((i) => i.productId === productId)?.name : undefined;
      return productName ? gt("orderErrProductNamed").replace("{name}", productName) : gt("orderErrProductUnknown");
    }
    const map: Partial<Record<SubmitOrderError, Parameters<typeof gt>[0]>> = {
      empty_cart: "orderErrEmpty",
      table_inactive: "orderErrTableInactive",
      venue_disabled: "orderErrVenueDisabled",
      table_not_found: "orderErrTableInactive",
      invalid_quantity: "orderErrQuantity",
      network: "orderErrNetwork",
    };
    return gt(map[code] ?? "orderErrGeneric");
  }

  function submit() {
    setError(null);
    if (items.length === 0) {
      setError(gt("orderErrEmpty"));
      return;
    }
    const bad = items.find((i) => lineStatus(i, products) !== "ok");
    if (bad) {
      setError(errorText("product_unavailable", bad.name));
      return;
    }
    const sent = items;
    const fingerprint = JSON.stringify([toOrderItems(items), orderNote.trim()]);
    if (attempt.current?.fingerprint !== fingerprint) {
      attempt.current = { key: `k-${crypto.randomUUID()}`, fingerprint };
    }
    const idempotencyKey = attempt.current.key;
    startTransition(async () => {
      let res;
      try {
        res = await submitOrderAction({
          token: token ?? "",
          deviceToken: getDeviceToken(),
          items: toOrderItems(items),
          note: orderNote.trim() || undefined,
          idempotencyKey,
          expectedPrices: toExpectedPrices(items),
        });
      } catch {
        setError(gt("orderErrNetwork"));
        return;
      }
      if (res.ok) {
        attempt.current = null;
        setConfirmed(res.data.dailyNumber);
        setItems((cur) => removeSent(cur, sent));
        setOrderNote("");
      } else if (res.error === "price_changed" && res.changes?.length) {
        // Server nije upisao ništa: prikaži nove cijene, gost potvrđuje ponovo.
        attempt.current = null;
        const changed = res.changes;
        setServerPrices((cur) => ({ ...cur, ...Object.fromEntries(changed.map((c) => [c.productId, c.price])) }));
        setItems((cur) =>
          cur.map((c) => {
            const ch = changed.find((x) => x.productId === c.productId);
            return ch ? { ...c, price: ch.price } : c;
          }),
        );
        setError(
          gt("orderErrPriceChanged").replace(
            "{changes}",
            changed.map((c) => `${c.name} — ${formatPrice(c.price)}`).join(", "),
          ),
        );
      } else {
        if (res.error !== "network" && res.error !== "unknown") attempt.current = null;
        setError(errorText(res.error, res.productName, res.productId));
      }
    });
  }

  return (
    <>
      <div className="mb-3 flex justify-end">
        <button
          type="button"
          className="rounded-full border bg-background px-4 py-2 text-sm font-medium"
          data-testid="my-orders-button"
          onClick={() => setOrdersOpen(true)}
        >
          {gt("myOrders")}
        </button>
      </div>

      <CategoryGrid
        categories={categories}
        products={products}
        onAdd={(p) => {
          setConfirmed(null);
          setItems((cur) => addToCart(cur, p));
        }}
      />

      <button
        type="button"
        className="fixed inset-x-4 bottom-4 mx-auto max-w-2xl rounded-full bg-primary px-5 py-3 font-medium text-primary-foreground shadow-lg"
        data-testid="cart-button"
        onClick={() => setOpen(true)}
      >
        {gt("basket")} (<span data-testid="cart-count">{count}</span>)
      </button>

      {ordersOpen && token && (
        <MyOrders
          token={token}
          onClose={() => setOrdersOpen(false)}
          onOrderMore={() => setOrdersOpen(false)}
        />
      )}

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
                onClick={closeCart}
              >
                {gt("cartClose")}
              </button>
            </div>

            {confirmed !== null ? (
              <div data-testid="order-confirmation">
                <p className="mb-1 text-lg font-semibold">{gt("orderSent")}</p>
                <p className="mb-3" data-testid="order-number">
                  {gt("orderNumber")} #{confirmed}
                </p>
                <button
                  type="button"
                  className="rounded-md border px-3 py-2 text-sm"
                  data-testid="order-done"
                  onClick={closeCart}
                >
                  {gt("cartBackToMenu")}
                </button>
              </div>
            ) : items.length === 0 ? (
              <div data-testid="cart-empty">
                <p className="mb-3 text-muted-foreground">{gt("cartEmpty")}</p>
                <button
                  type="button"
                  className="rounded-md border px-3 py-2 text-sm"
                  data-testid="cart-back-to-menu"
                  onClick={closeCart}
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
                        {lineStatus(item, products) !== "ok" && (
                          <p className="text-sm font-medium text-destructive" data-testid="cart-item-unavailable">
                            {gt("cartLineUnavailable")}
                          </p>
                        )}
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
                          className="h-8 w-8 rounded-md border disabled:opacity-40"
                          aria-label={gt("cartIncrease")}
                          disabled={item.quantity >= MAX_QUANTITY}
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
                  {gt("cartTotal")}: {formatPrice(orderableTotal(items, products))}
                </p>
                <div className="mt-4">
                  <label className="text-sm text-muted-foreground" htmlFor="order-note">
                    {gt("orderNoteLabel")}
                  </label>
                  <input
                    id="order-note"
                    type="text"
                    maxLength={MAX_ORDER_NOTE_LENGTH}
                    className="mt-1 w-full rounded-md border px-2 py-1 text-sm focus-visible:outline focus-visible:outline-2"
                    data-testid="order-note-input"
                    value={orderNote}
                    onChange={(e) => setOrderNote(e.target.value)}
                  />
                </div>
                {error && (
                  <p role="alert" className="mt-3 text-sm text-destructive" data-testid="order-error">
                    {error}
                  </p>
                )}
                <button
                  type="button"
                  className="mt-4 w-full rounded-full bg-primary px-5 py-3 font-medium text-primary-foreground disabled:opacity-60"
                  data-testid="order-submit"
                  disabled={pending}
                  onClick={submit}
                >
                  {gt("orderSubmit")}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
