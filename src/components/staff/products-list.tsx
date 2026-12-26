"use client";
/**
 * F061: lista proizvoda sa prekidačem „trenutno nema“ (AS-079, AS-080). Grupisano po kategorijama kao na meniju,
 * pretraga po nazivu. Izmjena šalje izričitu vrijednost; prikaz se vraća na staro ako ne uspije.
 * Ruter čuva stanje ekrana pri povratku (Activity), pa se pri ponovnom prikazivanju lista učitava iznova.
 */
import * as Sentry from "@sentry/nextjs";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { setProductUnavailableAction } from "@/app/osoblje/actions";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { applyAvailability, groupProducts, type StaffCategory, type StaffProduct } from "@/lib/staff/products";
import { fetchStaffMenu, type StaffMenu } from "@/lib/staff/products-query";
import { createClient } from "@/lib/supabase/client";
import { BTN_OUTLINE, BTN_PRIMARY, EMPTY, ERROR_BOX, PAGE, PAGE_TITLE } from "@/components/staff/ui";

export function ProductsList({ venueId, initial }: { venueId: string; initial: StaffMenu | null }) {
  const t = useTranslations("StaffProducts");
  const [categories, setCategories] = useState<StaffCategory[]>(initial?.categories ?? []);
  const [products, setProducts] = useState<StaffProduct[]>(initial?.products ?? []);
  const [loaded, setLoaded] = useState(initial !== null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const locks = useRef(new Set<string>());
  const clientRef = useRef<ReturnType<typeof createClient> | null>(null);
  const seenRef = useRef(false);
  // Redni broj događaja: učitavanje koje je počelo PRIJE izmjene ne smije prepisati novijom vrijednošću staru.
  const seqRef = useRef(0);
  const changedRef = useRef(new Map<string, { seq: number; value: boolean }>());
  const groups = useMemo(() => groupProducts(categories, products, query), [categories, products, query]);

  async function load(): Promise<boolean> {
    const started = ++seqRef.current;
    try {
      clientRef.current ??= createClient();
      const menu = await fetchStaffMenu(clientRef.current, venueId);
      setCategories(menu.categories);
      setProducts(
        menu.products.map((p) => {
          const c = changedRef.current.get(p.id);
          return c && c.seq > started ? { ...p, is_unavailable: c.value } : p;
        }),
      );
      setLoaded(true);
      return true;
    } catch (e) {
      Sentry.captureException(e);
      return false;
    }
  }

  useEffect(() => {
    if (!seenRef.current) {
      seenRef.current = true;
      return;
    }
    // ponovni prikaz ekrana: svježe stanje (neuspjeh ostavlja prikazano)
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [venueId]);

  async function retry() {
    setLoading(true);
    await load();
    setLoading(false);
  }

  async function toggle(product: StaffProduct) {
    if (locks.current.has(product.id)) return;
    locks.current.add(product.id);
    const next = !product.is_unavailable;
    changedRef.current.set(product.id, { seq: ++seqRef.current, value: next });
    setPending(new Set(locks.current));
    setProducts((cur) => applyAvailability(cur, product.id, next));
    const revert = () => {
      changedRef.current.set(product.id, { seq: ++seqRef.current, value: !next });
      setProducts((cur) => applyAvailability(cur, product.id, !next));
    };
    try {
      const r = await setProductUnavailableAction(product.id, next);
      if (r.ok) {
        changedRef.current.set(product.id, { seq: ++seqRef.current, value: next });
        toast.success(t(next ? "savedUnavailable" : "savedAvailable"));
      } else {
        revert();
        toast.error(t(`errors.${r.error}`));
        // Proizvod je u međuvremenu sakriven ili obrisan: osvježi listu da nestane, inače bi svaki klik ponavljao grešku.
        if (r.error === "not_found") void load();
      }
    } catch (e) {
      Sentry.captureException(e);
      revert();
      toast.error(t("errors.network"));
    } finally {
      locks.current.delete(product.id);
      setPending(new Set(locks.current));
    }
  }

  return (
    <section className={`${PAGE} max-w-3xl`} data-testid="staff-products" aria-label={t("title")}>
      <h1 className={`${PAGE_TITLE} mb-1`}>{t("title")}</h1>
      <p className="mb-4 text-base text-muted-foreground">{t("subtitle")}</p>
      {loading && (
        <div className="space-y-2" data-testid="products-loading" aria-busy="true">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      )}
      {!loaded && !loading && (
        <div role="alert" className={ERROR_BOX} data-testid="products-error">
          <p>{t("loadError")}</p>
          <Button type="button" className={BTN_PRIMARY} onClick={() => void retry()}>
            {t("retry")}
          </Button>
        </div>
      )}
      {loaded && (
        <>
          {products.length > 0 && (
            <div className="mb-5">
              <label htmlFor="products-search" className="mb-1 block text-base font-semibold">
                {t("search")}
              </label>
              <input
                id="products-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="min-h-12 w-full rounded-xl border-[1.5px] border-input bg-card px-3.5 text-base text-card-foreground focus-visible:outline-2"
                data-testid="products-search"
              />
            </div>
          )}
          {products.length === 0 && (
            <p className={EMPTY} data-testid="products-empty">
              {t("empty")}
            </p>
          )}
          {products.length > 0 && groups.length === 0 && (
            <p className={EMPTY} data-testid="products-no-match">
              {t("noMatch")}
            </p>
          )}
          {groups.map((g) => (
            <div key={g.category.id} className="mb-6" data-testid="products-group">
              <h2 className="mb-2.5 text-lg font-bold [overflow-wrap:anywhere]" data-testid="products-category">
                {g.category.name}
              </h2>
              <ul className="space-y-2.5">
                {g.products.map((p) => (
                  <li
                    key={p.id}
                    className={`flex items-center justify-between gap-3 rounded-2xl border bg-card p-3.5 text-card-foreground ${p.is_unavailable ? "border-2 border-destructive" : ""}`}
                    data-testid="staff-product"
                    data-product-id={p.id}
                    data-unavailable={p.is_unavailable ? "true" : "false"}
                  >
                    <div className="min-w-0">
                      <p className="text-[17px] leading-snug font-semibold [overflow-wrap:anywhere]" data-testid="staff-product-name">
                        {p.name}
                      </p>
                      <p className={`text-[15px] ${p.is_unavailable ? "font-bold text-destructive" : "text-muted-foreground"}`} data-testid="staff-product-state">
                        {p.is_unavailable ? t("unavailable") : t("available")}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant={p.is_unavailable ? "default" : "outline"}
                      className={`${p.is_unavailable ? BTN_PRIMARY : BTN_OUTLINE} max-w-[45%] shrink-0 whitespace-normal`}
                      disabled={pending.has(p.id)}
                      aria-pressed={p.is_unavailable}
                      aria-label={`${p.is_unavailable ? t("markAvailable") : t("markUnavailable")}: ${p.name}`}
                      onClick={() => void toggle(p)}
                      data-testid="staff-product-toggle"
                    >
                      {p.is_unavailable ? t("markAvailable") : t("markUnavailable")}
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
