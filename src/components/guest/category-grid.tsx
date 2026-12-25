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
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CategoryCardImage } from "@/components/guest/category-card-image";
import { ProductList } from "@/components/guest/product-list";
import { getVisibleCategories, getCategoryProducts } from "@/lib/guest/categories";
import { gt } from "@/lib/guest/t";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";

type CategoryGridProps = {
  categories: GuestCategory[];
  products: GuestProduct[];
  onAdd?: (product: GuestProduct) => void;
};

/**
 * F198 (AS-119): true tek kad se stranica učita (a to čeka i sliku prve kartice). Do tada ostale slike nisu ni u HTML-u:
 * na HTTP/2 i `loading="lazy"` slike idu istovremeno s prvom i dijele s njom propusnost spore mobilne veze.
 */
function usePageLoaded(): boolean {
  return useSyncExternalStore(
    (notify) => {
      window.addEventListener("load", notify);
      return () => window.removeEventListener("load", notify);
    },
    () => document.readyState === "complete",
    () => false,
  );
}

export function CategoryGrid({ categories, products, onAdd }: CategoryGridProps) {
  const visibleCategories = getVisibleCategories(categories, products);
  const pageLoaded = usePageLoaded();
  // F203 (AS-119): prioritet ima prva kartica sa slikom koja radi, a ne prva po redu (ona može biti bez slike ili pokvarena)
  const [brokenImages, setBrokenImages] = useState<ReadonlySet<string>>(new Set());
  const [loadedImages, setLoadedImages] = useState<ReadonlySet<string>>(new Set());
  const imageOf = (cat: GuestCategory) => (cat.image_url && !brokenImages.has(cat.image_url) ? cat.image_url : null);
  const priorityCategory = visibleCategories.find((c) => imageOf(c));
  const priorityImage = priorityCategory ? imageOf(priorityCategory) : null;
  // poslije pokvarene slike stranica može već biti "učitana": ostale tada čekaju da stigne zamjenska prva slika
  const replacementPending = brokenImages.size > 0 && priorityImage !== null && !loadedImages.has(priorityImage);
  const markBroken = useCallback((src: string) => setBrokenImages((s) => (s.has(src) ? s : new Set(s).add(src))), [setBrokenImages]);
  const markLoaded = useCallback((src: string) => setLoadedImages((s) => (s.has(src) ? s : new Set(s).add(src))), [setLoadedImages]);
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
      {visibleCategories.map((cat) => (
        <button
          key={cat.id}
          type="button"
          onClick={() => open(cat.id)}
          className="overflow-hidden rounded-xl border bg-card text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          data-testid="guest-category"
          data-category-id={cat.id}
        >
          <CategoryCardImage
            src={imageOf(cat)}
            priority={cat === priorityCategory}
            // već učitana slika se ne vraća u prazno mjesto
            deferred={cat !== priorityCategory && (!pageLoaded || replacementPending) && !loadedImages.has(cat.image_url ?? "")}
            onBroken={markBroken}
            onLoaded={markLoaded}
          />
          <span className="block p-4 text-lg font-semibold" data-testid="category-name">
            {cat.name}
          </span>
        </button>
      ))}
    </div>
  );
}
