"use client";
/**
 * CategoryGrid — prvi ekran menija (zaglavlje, dugmad Piće/Hrana, okrugle kategorije) i spisak jedne kategorije.
 *
 * AS-199/AS-200: dugmad samo kad obje grupe imaju vidljive kategorije; otvara se `firstGroup` (ili ona koja nije prazna).
 * AS-201: okrugle slike, tri u redu, natpis u boji lokala; bez slike ikonica.
 * AS-202: povratak (i dugmetom Back u pregledniku) vraća istu grupu i isti položaj na stranici.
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
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type Ref,
} from "react";
import { CategoryCardImage } from "@/components/guest/category-card-image";
import { CategoryIcon } from "@/components/guest/category-icon";
import { ProductList } from "@/components/guest/product-list";
import { getVisibleCategories, getCategoryProducts } from "@/lib/guest/categories";
import { gt } from "@/lib/guest/t";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";
import { DEFAULT_MENU_GROUP, MENU_GROUPS, toMenuGroup, type MenuGroup } from "@/lib/menu/groups";

type CategoryGridProps = {
  categories: GuestCategory[];
  products: GuestProduct[];
  onAdd?: (product: GuestProduct) => void;
  /** Zaglavlje prvog ekrana (logo, MENI, lokal, sto); u spisku kategorije se ne prikazuje. */
  header?: ReactNode;
  /** AS-200: grupa na kojoj se meni otvara (venue_first_menu_group). */
  firstGroup?: MenuGroup;
  ref?: Ref<CategoryGridHandle>;
};

/** Stavka „Meni“ u donjoj traci: iz spiska nazad na kategorije. */
export type CategoryGridHandle = { showCategories: () => void };

/** Ono što se čuva u istoriji preglednika (preživljava Back i osvježavanje). */
type GuestHistory = { guestCategory?: string; guestGroup?: MenuGroup; guestScroll?: number };
const historyState = () => (window.history.state ?? {}) as GuestHistory & Record<string, unknown>;

const GROUP_LABEL = { pice: "groupPice", hrana: "groupHrana" } as const;

/**
 * F216 (AS-119): tri reda po tri, koliko stane na ekran telefona. Te male slike (oko 10 KB) idu odmah: da čekaju
 * učitavanje stranice, gost bi gledao prazne krugove i posljednja bi stigla tek oko 5 s na sporoj mobilnoj vezi.
 */
const FIRST_SCREEN = 9;

/** Duga riječ („Bezalkoholna“) dobija sitnija slova, da se u uskom natpisu ne lomi usred riječi. */
const plaqueText = (name: string) => (name.split(/\s+/).some((w) => w.length > 10) ? "text-[10.5px]" : "text-[12.5px] tracking-[0.03em]");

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

export function CategoryGrid({ categories, products, onAdd, header, firstGroup = DEFAULT_MENU_GROUP, ref }: CategoryGridProps) {
  const visibleCategories = getVisibleCategories(categories, products);
  const groups = MENU_GROUPS.filter((g) => visibleCategories.some((c) => toMenuGroup(c.menu_group) === g));
  const [chosenGroup, setChosenGroup] = useState<MenuGroup | null>(null);
  const wanted = chosenGroup ?? firstGroup;
  const group = groups.includes(wanted) ? wanted : (groups[0] ?? wanted);
  const shown = visibleCategories.filter((c) => toMenuGroup(c.menu_group) === group);
  const pageLoaded = usePageLoaded();
  // F203 (AS-119): prioritet ima prva kartica sa slikom koja radi, a ne prva po redu (ona može biti bez slike ili pokvarena)
  const [brokenImages, setBrokenImages] = useState<ReadonlySet<string>>(new Set());
  const [loadedImages, setLoadedImages] = useState<ReadonlySet<string>>(new Set());
  const imageOf = (cat: GuestCategory) => (cat.image_url && !brokenImages.has(cat.image_url) ? cat.image_url : null);
  const priorityCategory = shown.find((c) => imageOf(c));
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
  // AS-202: položaj na kom su bile kategorije; `restoreScroll` se primjenjuje poslije sljedećeg prikaza kategorija
  const savedScroll = useRef(0);
  const restoreScroll = useRef<number | null>(null);

  const select = useCallback((id: string | null) => {
    selectedRef.current = id;
    setSelectedId(id);
  }, []);

  useEffect(() => {
    const initial = historyState();
    const stored = initial.guestCategory;
    // istorija postoji tek u pregledniku: izbor grupe se vraća poslije prvog prikaza
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (initial.guestGroup) setChosenGroup(toMenuGroup(initial.guestGroup));
    const onPop = () => {
      const state = historyState();
      const id = state.guestCategory;
      if (state.guestGroup) setChosenGroup(toMenuGroup(state.guestGroup));
      if (id && visibleRef.current.some((c) => c.id === id)) {
        pushed.current = true;
        lastCardId.current = id;
        focusNext.current = "heading";
        select(id);
      } else {
        pushed.current = false;
        lastCardId.current = selectedRef.current ?? lastCardId.current;
        focusNext.current = selectedRef.current ? "card" : null;
        if (selectedRef.current) restoreScroll.current = state.guestScroll ?? savedScroll.current;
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

  useLayoutEffect(() => {
    if (selectedId !== null || restoreScroll.current === null) return;
    const top = restoreScroll.current;
    restoreScroll.current = null;
    window.scrollTo?.({ top });
  }, [selectedId]);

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
        ?.focus({ preventScroll: true });
    }
  }, [selectedId]);

  const open = useCallback(
    (id: string, fromGroup: MenuGroup) => {
      lastCardId.current = id;
      focusNext.current = "heading";
      select(id);
      if (!pushed.current) {
        savedScroll.current = window.scrollY;
        // položaj vraćamo sami: preglednik bi to uradio prije nego što se kategorije ponovo prikažu
        window.history.scrollRestoration = "manual";
        window.history.replaceState({ ...historyState(), guestGroup: fromGroup, guestScroll: savedScroll.current }, "");
        window.history.pushState({ ...historyState(), guestCategory: id }, "");
        pushed.current = true;
      }
      window.scrollTo?.({ top: 0 });
    },
    [select],
  );

  const chooseGroup = (g: MenuGroup) => {
    setChosenGroup(g);
    window.history.replaceState({ ...historyState(), guestGroup: g }, "");
  };

  const back = useCallback(() => {
    if (pushed.current) {
      // popstate handler resets the selection and moves focus to the card
      window.history.back();
    } else {
      lastCardId.current = selectedRef.current;
      focusNext.current = "card";
      restoreScroll.current = savedScroll.current;
      select(null);
    }
  }, [select]);

  useImperativeHandle(
    ref,
    () => ({
      showCategories: () => {
        if (selectedRef.current) back();
      },
    }),
    [back],
  );

  if (visibleCategories.length === 0) {
    return (
      <>
        {header}
        <p className="mt-6 rounded-2xl border-[1.5px] border-foreground bg-card px-6 py-10 text-center text-[17px]" data-testid="guest-empty-menu">
          {gt("emptyMenu")}
        </p>
      </>
    );
  }

  const selected = selectedId ? visibleCategories.find((c) => c.id === selectedId) : undefined;

  if (selected) {
    return (
      <div ref={rootRef} data-testid="category-products" data-category-id={selected.id}>
        <div className="grid grid-cols-[48px_minmax(0,1fr)_48px] items-center gap-2">
          <button
            type="button"
            onClick={back}
            aria-label={gt("backToCategories")}
            className="flex size-12 cursor-pointer items-center justify-center rounded-full border-[1.5px] border-foreground bg-white"
            data-testid="category-back"
          >
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 5L8 12L15 19" />
            </svg>
          </button>
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="text-center text-[clamp(1.5rem,8vw,2rem)] font-extrabold uppercase leading-tight tracking-[0.02em] [overflow-wrap:anywhere]"
            data-testid="selected-category-name"
          >
            {selected.name}
          </h1>
        </div>
        <ProductList products={getCategoryProducts(selected.id, products)} onAdd={onAdd} />
      </div>
    );
  }

  return (
    <>
      {header}
      {groups.length > 1 && (
        <div
          role="group"
          aria-label={gt("groupLabel")}
          className="mt-[18px] grid grid-cols-2 gap-1 rounded-[14px] border-[1.5px] border-foreground bg-white p-1"
          data-testid="group-switch"
        >
          {groups.map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={g === group}
              onClick={() => chooseGroup(g)}
              className={`h-[46px] cursor-pointer rounded-[10px] text-[17px] font-bold ${g === group ? "guest-accent" : ""}`}
              data-testid={`group-${g}`}
            >
              {gt(GROUP_LABEL[g])}
            </button>
          ))}
        </div>
      )}
      <div ref={rootRef} data-testid="category-grid" className="mt-[22px] grid grid-cols-3 items-start gap-x-2.5 gap-y-5">
        {shown.map((cat, index) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => open(cat.id, group)}
            className="flex min-w-0 cursor-pointer flex-col items-center rounded-xl"
            data-testid="guest-category"
            data-category-id={cat.id}
          >
            <span className="block aspect-square w-full max-w-[98px] rounded-full border-2 border-foreground bg-white p-[3px] sm:max-w-32">
              <CategoryCardImage
                src={imageOf(cat)}
                priority={cat === priorityCategory}
                firstScreen={index < FIRST_SCREEN}
                // slike ispod prvog ekrana tek poslije učitavanja stranice; već učitana se ne vraća u prazno mjesto
                deferred={index >= FIRST_SCREEN && cat !== priorityCategory && (!pageLoaded || replacementPending) && !loadedImages.has(cat.image_url ?? "")}
                fallback={<CategoryIcon name={cat.name} group={group} />}
                onBroken={markBroken}
                onLoaded={markLoaded}
              />
            </span>
            <span
              className={`guest-plaque relative -mt-[15px] flex min-h-[30px] w-full max-w-[120px] items-center justify-center rounded-[9px] border-[1.5px] border-foreground px-0.5 py-[5px] text-center font-bold uppercase leading-tight [overflow-wrap:anywhere] sm:max-w-36 ${plaqueText(cat.name)}`}
              data-testid="category-name"
            >
              {cat.name}
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
