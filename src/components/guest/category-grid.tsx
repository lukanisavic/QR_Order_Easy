"use client";
/**
 * CategoryGrid — displays guest menu categories as image cards.
 *
 * AS-099: Kategorije se gostu prikazuju kao kartice sa slikom.
 * AS-100: Klik na kategoriju prikazuje njene proizvode sa nazivom, opisom i cijenom.
 * AS-101: Kategorija bez vidljivih proizvoda se ne prikazuje gostu.
 * AS-066 (gostova polovina): Kategorije se prikazuju u redosljedu koji je
 *         vlasnik postavio (order preserved from get_guest_menu RPC).
 *
 * Notes:
 * - image_url supports both Supabase Storage URLs (https://...) and
 *   built-in gallery relative paths (/galerija/...).
 * - Initial view: category cards. Clicking a card shows only that category's
 *   products plus a back button. Browser back also returns to the cards.
 *   Selection lives here; the cart lives in the parent and is untouched.
 */
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { ProductList } from "@/components/guest/product-list";
import { getVisibleCategories, getCategoryProducts } from "@/lib/guest/categories";
import { gt } from "@/lib/guest/t";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";

type CategoryGridProps = {
  categories: GuestCategory[];
  products: GuestProduct[];
  onAdd?: (product: GuestProduct) => void;
};

export function CategoryGrid({ categories, products, onAdd }: CategoryGridProps) {
  const visibleCategories = getVisibleCategories(categories, products);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const pushed = useRef(false);
  const selectedRef = useRef<string | null>(null);
  const visibleRef = useRef(visibleCategories);
  useEffect(() => {
    visibleRef.current = visibleCategories;
  });
  // F162: gdje treba vratiti fokus poslije sljedećeg prikaza (null = ne diraj, npr. prvo učitavanje)
  const focusNext = useRef<"heading" | "card" | null>(null);
  const lastCardId = useRef<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const select = useCallback((id: string | null) => {
    selectedRef.current = id;
    setSelectedId(id);
  }, []);

  useEffect(() => {
    const stored = (window.history.state as { guestCategory?: string } | null)?.guestCategory;
    const onPop = () => {
      const id = (window.history.state as { guestCategory?: string } | null)?.guestCategory;
      if (id && visibleRef.current.some((c) => c.id === id)) {
        pushed.current = true;
        lastCardId.current = id;
        focusNext.current = "heading";
        select(id);
      } else {
        pushed.current = false;
        lastCardId.current = selectedRef.current ?? lastCardId.current;
        focusNext.current = selectedRef.current ? "card" : null;
        select(null);
      }
    };
    if (stored) {
      if (visibleRef.current.some((c) => c.id === stored)) {
        // osvježavanje unutar kategorije: ista kategorija, stavka u istoriji je već tu, fokus se ne pomjera
        pushed.current = true;
        lastCardId.current = stored;
        select(stored);
      } else {
        // kategorija više ne postoji ili je prazna: kartice i čišćenje stavke
        const { guestCategory: _removed, ...rest } = window.history.state as Record<string, unknown>;
        void _removed;
        window.history.replaceState(rest, "");
      }
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [select]);

  useEffect(() => {
    const target = focusNext.current;
    if (!target) return;
    focusNext.current = null;
    if (target === "heading") {
      headingRef.current?.focus();
    } else if (lastCardId.current) {
      const cards = rootRef.current?.querySelectorAll<HTMLElement>("[data-testid='guest-category']");
      Array.from(cards ?? [])
        .find((el) => el.dataset.categoryId === lastCardId.current)
        ?.focus();
    }
  }, [selectedId]);

  const open = useCallback(
    (id: string) => {
      lastCardId.current = id;
      focusNext.current = "heading";
      select(id);
      if (!pushed.current) {
        window.history.pushState({ ...(window.history.state ?? {}), guestCategory: id }, "");
        pushed.current = true;
      }
      window.scrollTo?.({ top: 0 });
    },
    [select],
  );

  const back = useCallback(() => {
    if (pushed.current) {
      // popstate handler resets the selection and moves focus to the card
      window.history.back();
    } else {
      lastCardId.current = selectedRef.current;
      focusNext.current = "card";
      select(null);
    }
  }, [select]);

  if (visibleCategories.length === 0) {
    return (
      <p className="text-muted-foreground" data-testid="guest-empty-menu">
        {gt("emptyMenu")}
      </p>
    );
  }

  const selected = selectedId ? visibleCategories.find((c) => c.id === selectedId) : undefined;

  if (selected) {
    return (
      <div ref={rootRef} data-testid="category-products" data-category-id={selected.id}>
        <button
          type="button"
          onClick={back}
          className="mb-4 rounded-md border px-3 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          data-testid="category-back"
        >
          ← {gt("backToCategories")}
        </button>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="mb-3 text-lg font-semibold focus:outline-none"
          data-testid="selected-category-name"
        >
          {selected.name}
        </h2>
        <ProductList products={getCategoryProducts(selected.id, products)} onAdd={onAdd} />
      </div>
    );
  }

  return (
    <div ref={rootRef} data-testid="category-grid" className="grid gap-4 sm:grid-cols-2">
      {visibleCategories.map((cat, index) => (
        <button
          key={cat.id}
          type="button"
          onClick={() => open(cat.id)}
          className="overflow-hidden rounded-xl border bg-card text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          data-testid="guest-category"
          data-category-id={cat.id}
        >
          {/* Category image card header — supports Supabase Storage URLs and /galerija/ paths */}
          {cat.image_url ? (
            // F089: next/image (srcset + sizes, WebP); prve dvije kartice (iznad pregiba) se učitavaju odmah, ostale lijeno
            <Image
              src={cat.image_url}
              alt=""
              width={640}
              height={288}
              sizes="(min-width: 672px) 320px, 100vw"
              priority={index < 2}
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
          <span className="block p-4 text-lg font-semibold" data-testid="category-name">
            {cat.name}
          </span>
        </button>
      ))}
    </div>
  );
}
