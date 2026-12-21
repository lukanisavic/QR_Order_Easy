"use client";
/**
 * GuestMenuCart — meni sa korpom gosta (stanje po stolu u localStorage).
 *
 * AS-102: „Dodaj“ stavlja proizvod u korpu, brojač na dugmetu se odmah ažurira.
 * AS-103: količina stavke se mijenja (+/−).
 * AS-104: stavka se uklanja dugmetom „Ukloni“.
 * AS-107: korpa se učitava iz localStorage nakon osvježavanja.
 */
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { MyOrders } from "@/components/guest/my-orders";
import { CategoryGrid } from "@/components/guest/category-grid";
import { formatPrice } from "@/lib/format/price";
import { gt } from "@/lib/guest/t";
import { submitOrderAction } from "@/app/m/[token]/actions";
import { clearAttemptKey, getAttemptKey, getDeviceToken, toExpectedPrices, toOrderItems, MAX_ORDER_NOTE_LENGTH, type SubmitOrderError } from "@/lib/guest/order";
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
  loadOrderNote,
  saveOrderNote,
  setNote,
  MAX_NOTE_LENGTH,
  normalizeNote,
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
  // Mrežna greška nudi prečicu do „Moje porudžbine“ (ne znamo da li je porudžbina stigla).
  const [errorIsNetwork, setErrorIsNetwork] = useState(false);
  const [confirmed, setConfirmed] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  // Ključ idempotencije živi u localStorage po stolu (vidi getAttemptKey): isti sadržaj => isti ključ, i poslije osvježavanja.
  // Cijene koje je server prijavio (price_changed) i koje meni na stranici još ne zna.
  const [serverPrices, setServerPrices] = useState<Record<string, number>>({});

  // Učitavanje nakon montiranja (izbjegava hydration mismatch).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setItems(loadCart(tableId));
    setOrderNote(normalizeNote(loadOrderNote(tableId)));
    setLoaded(true);
  }, [tableId]);

  useEffect(() => {
    if (loaded) saveCart(tableId, items);
  }, [items, loaded, tableId]);

  useEffect(() => {
    if (loaded) saveOrderNote(tableId, orderNote);
  }, [orderNote, loaded, tableId]);

  // AS-106: naziv i cijena stavki iz trenutnog menija — samo izvedena vrijednost za prikaz i slanje;
  // ne upisuje se u stanje ni u localStorage (dva taba sa različitim menijem se ne prepisuju).
  const view = useMemo(
    () => refreshFromMenu(items, products.map((p) => (p.id in serverPrices ? { ...p, price: serverPrices[p.id] } : p))),
    [items, products, serverPrices],
  );

  // Kad gost sam isprazni korpu, ključ pokušaja se briše (isti proizvod ponovo dodat = nova porudžbina).
  const prevCount = useRef(0);
  useEffect(() => {
    if (!loaded) return;
    if (prevCount.current > 0 && items.length === 0) clearAttemptKey(tableId);
    prevCount.current = items.length;
  }, [items, loaded, tableId]);

  // Greška se briše kad gost promijeni korpu ili napomenu (i price_changed, jer je tada gost reagovao).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setError(null);
  }, [items, orderNote]);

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

  const count = cartCount(view);

  function errorText(code: SubmitOrderError, productName?: string, productId?: string): string {
    if (code === "product_unavailable") {
      productName ??= productId ? view.find((i) => i.productId === productId)?.name : undefined;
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
    setErrorIsNetwork(false);
    if (view.length === 0) {
      setError(gt("orderErrEmpty"));
      return;
    }
    const bad = view.find((i) => lineStatus(i, products) !== "ok");
    if (bad) {
      setError(errorText("product_unavailable", bad.name));
      return;
    }
    const sent = view;
    const fingerprint = JSON.stringify([toOrderItems(view), orderNote.trim()]);
    const idempotencyKey = getAttemptKey(tableId, fingerprint);
    startTransition(async () => {
      let res;
      try {
        res = await submitOrderAction({
          token: token ?? "",
          deviceToken: getDeviceToken(),
          items: toOrderItems(view),
          note: orderNote.trim() || undefined,
          idempotencyKey,
          expectedPrices: toExpectedPrices(view),
        });
      } catch {
        setErrorIsNetwork(true);
        setError(gt("orderErrNetwork"));
        return;
      }
      if (res.ok) {
        clearAttemptKey(tableId);
        setConfirmed(res.data.dailyNumber);
        setItems((cur) => removeSent(cur, sent));
        setOrderNote("");
        saveOrderNote(tableId, "");
      } else if (res.error === "price_changed" && res.changes?.length) {
        // Server nije upisao ništa: prikaži nove cijene, gost potvrđuje ponovo.
        clearAttemptKey(tableId);
        const changed = res.changes;
        setServerPrices((cur) => ({ ...cur, ...Object.fromEntries(changed.map((c) => [c.productId, c.price])) }));
        setError(
          gt("orderErrPriceChanged").replace(
            "{changes}",
            changed.map((c) => `${c.name} — ${formatPrice(c.price)}`).join(", "),
          ),
        );
      } else {
        if (res.error !== "network" && res.error !== "unknown") clearAttemptKey(tableId);
        setErrorIsNetwork(res.error === "network");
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
        className="fixed inset-x-4 bottom-4 mx-auto max-w-2xl rounded-full bg-[var(--brand-color,var(--primary))] px-5 py-3 font-medium text-[var(--brand-contrast,var(--primary-foreground))] shadow-lg"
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
            ) : view.length === 0 ? (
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
                  {view.map((item) => (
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
                  {gt("cartTotal")}: {formatPrice(orderableTotal(view, products))}
                </p>
                <div className="mt-4">
                  <label className="text-sm text-muted-foreground" htmlFor="order-note">
                    {gt("orderNoteLabel")}
                  </label>
                  <input
                    id="order-note"
                    type="text"
                    className="mt-1 w-full rounded-md border px-2 py-1 text-sm focus-visible:outline focus-visible:outline-2"
                    data-testid="order-note-input"
                    value={orderNote}
                    // Broji tačke koda (kao baza), pa emoji i slova sa kvačicama važe po jedan znak.
                    onChange={(e) => setOrderNote(normalizeNote(e.target.value))}
                  />
                  <p className="text-right text-xs text-muted-foreground" data-testid="order-note-counter">
                    {Array.from(orderNote).length}/{MAX_ORDER_NOTE_LENGTH}
                  </p>
                </div>
                {error && (
                  <p role="alert" className="mt-3 text-sm text-destructive" data-testid="order-error">
                    {error}
                  </p>
                )}
                {error && errorIsNetwork && (
                  <button
                    type="button"
                    className="mt-2 rounded-md border px-3 py-2 text-sm"
                    data-testid="order-error-open-orders"
                    onClick={() => {
                      setOpen(false);
                      setOrdersOpen(true);
                    }}
                  >
                    {gt("orderErrNetworkOpen")}
                  </button>
                )}
                <button
                  type="button"
                  className="mt-4 w-full rounded-full bg-[var(--brand-color,var(--primary))] px-5 py-3 font-medium text-[var(--brand-contrast,var(--primary-foreground))] disabled:opacity-60"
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
