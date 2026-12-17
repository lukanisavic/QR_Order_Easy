/**
 * Čiste funkcije korpe gosta + čuvanje u localStorage (po stolu).
 *
 * AS-102: dodavanje proizvoda; AS-103: promjena količine; AS-104: uklanjanje;
 * AS-107: sadržaj korpe preživljava osvježavanje stranice.
 */
import type { GuestProduct } from "@/lib/guest/resolve";

export type CartItem = {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  /** AS-105: napomena (npr. „bez salate“), najviše MAX_NOTE_LENGTH znakova. */
  note?: string;
};

export const MAX_QUANTITY = 99;
export const MAX_NOTE_LENGTH = 200;

/** Skraćuje napomenu na MAX_NOTE_LENGTH znakova. */
export function normalizeNote(note: string): string {
  return Array.from(note).slice(0, MAX_NOTE_LENGTH).join("");
}

export function setNote(items: CartItem[], productId: string, note: string): CartItem[] {
  const n = normalizeNote(note);
  return items.map((i) => {
    if (i.productId !== productId) return i;
    const { note: _old, ...rest } = i;
    void _old;
    return n.trim() === "" ? rest : { ...rest, note: n };
  });
}

export function cartStorageKey(tableId: string): string {
  return `qr-cart:${tableId}`;
}

export function addToCart(items: CartItem[], product: GuestProduct): CartItem[] {
  if (product.is_unavailable) return items;
  const existing = items.find((i) => i.productId === product.id);
  if (existing) {
    return items.map((i) =>
      i.productId === product.id ? { ...i, quantity: Math.min(MAX_QUANTITY, i.quantity + 1) } : i,
    );
  }
  return [...items, { productId: product.id, name: product.name, price: product.price, quantity: 1 }];
}

/** Količina <= 0 uklanja stavku; gornja granica je MAX_QUANTITY. */
export function setQuantity(items: CartItem[], productId: string, quantity: number): CartItem[] {
  if (!Number.isFinite(quantity) || quantity <= 0) return removeFromCart(items, productId);
  const q = Math.min(MAX_QUANTITY, Math.floor(quantity));
  return items.map((i) => (i.productId === productId ? { ...i, quantity: q } : i));
}

export function removeFromCart(items: CartItem[], productId: string): CartItem[] {
  return items.filter((i) => i.productId !== productId);
}

export function cartCount(items: CartItem[]): number {
  return items.reduce((n, i) => n + i.quantity, 0);
}

export function cartTotal(items: CartItem[]): number {
  return items.reduce((n, i) => n + i.price * i.quantity, 0);
}

/** Tolerantno parsiranje: neispravan sadržaj daje praznu korpu. */
export function parseCart(raw: string | null): CartItem[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(
      (i): i is CartItem =>
        !!i &&
        typeof i.productId === "string" &&
        typeof i.name === "string" &&
        typeof i.price === "number" &&
        Number.isInteger(i.quantity) &&
        i.quantity > 0 &&
        i.quantity <= MAX_QUANTITY &&
        (i.note === undefined || typeof i.note === "string"),
    ).map((i) => (i.note === undefined ? i : { ...i, note: normalizeNote(i.note) }));
  } catch {
    return [];
  }
}

export function loadCart(tableId: string): CartItem[] {
  try {
    return parseCart(window.localStorage.getItem(cartStorageKey(tableId)));
  } catch {
    return [];
  }
}

export function saveCart(tableId: string, items: CartItem[]): void {
  try {
    window.localStorage.setItem(cartStorageKey(tableId), JSON.stringify(items));
  } catch {
    // localStorage nedostupan (privatni mod/pun): korpa ostaje samo u memoriji
  }
}
