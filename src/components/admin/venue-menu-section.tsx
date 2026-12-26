import { storedImageUrl } from "@/lib/storage/stored-image";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import {
  adminCreateProductAction,
  adminDeleteProductAction,
  adminSetProductHiddenAction,
  adminUpdateProductAction,
  adminUpdateProductPriceAction,
} from "@/app/admin/lokali/[id]/meni/actions";
import { AdminCategoriesPanel } from "@/components/admin/admin-categories-panel";
import type { CategoryRow } from "@/components/panel/categories-manager";
import { ERROR_BOX, PAGE_TITLE, TEXT_LINK } from "@/components/panel/ui";
import { ProductsManager, type ProductCategory, type ProductItem } from "@/components/panel/products-manager";
import { requireRole } from "@/lib/auth/venue-access.server";
import { toMenuGroup } from "@/lib/menu/groups";
import { createClient } from "@/lib/supabase/server";
import { reportFailure } from "@/lib/report-failure";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Server komponenta: čita meni samo izabranog lokala (RLS dozvoljava čitanje superadminu). */
export async function VenueMenuSection({ venueId }: { venueId: string }) {
  await requireRole("admin");
  if (!UUID.test(venueId)) notFound();
  const t = await getTranslations("AdminMenu");
  const supabase = await createClient();
  const venue = await supabase.from("venues").select("id, name, first_menu_group").eq("id", venueId).maybeSingle();
  if (venue.error) {
    reportFailure("admin menu: venue lookup failed", venue.error);
    return (
      <p role="alert" className={`${ERROR_BOX} text-destructive`} data-testid="admin-menu-error">
        {t("loadError")}
      </p>
    );
  }
  if (!venue.data) notFound();
  const [cats, prods] = await Promise.all([
    supabase.from("categories").select("id, name, position, image_url, menu_group, products(count)").eq("venue_id", venueId).order("position", { ascending: true }).order("created_at", { ascending: true }).order("id", { ascending: true }),
    supabase.from("products").select("id, category_id, name, description, price, is_hidden").eq("venue_id", venueId).order("position", { ascending: true }).order("created_at", { ascending: true }).order("id", { ascending: true }),
  ]);
  if (cats.error || prods.error) {
    reportFailure("admin menu: load failed", cats.error ?? prods.error);
    return (
      <p role="alert" className={`${ERROR_BOX} text-destructive`} data-testid="admin-menu-error">
        {t("loadError")}
      </p>
    );
  }
  const rows: CategoryRow[] = (cats.data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    imageUrl: storedImageUrl(c.image_url),
    productCount: Array.isArray(c.products) ? (c.products[0]?.count ?? 0) : 0,
    menuGroup: toMenuGroup(c.menu_group),
  }));
  const categories: ProductCategory[] = (cats.data ?? []).map((c) => ({ id: c.id, name: c.name, menuGroup: toMenuGroup(c.menu_group) }));
  const products: ProductItem[] = (prods.data ?? []).map((p) => ({ id: p.id, categoryId: p.category_id, name: p.name, description: p.description, price: Number(p.price), isHidden: p.is_hidden === true }));
  return (
    <div className="flex w-full max-w-4xl flex-col gap-8" data-testid="admin-menu" data-venue-id={venueId}>
      <h1 className={`${PAGE_TITLE} [overflow-wrap:anywhere]`}>{t("title", { name: venue.data.name })}</h1>
      <section aria-labelledby="admin-menu-categories" className="[&_h1]:text-2xl" data-testid="admin-menu-categories">
        <h2 id="admin-menu-categories" className="sr-only">
          {t("categories")}
        </h2>
        <AdminCategoriesPanel categories={rows} venueId={venueId} firstGroup={toMenuGroup(venue.data.first_menu_group)} />
      </section>
      <section aria-labelledby="admin-menu-products" className="[&_h1]:text-2xl" data-testid="admin-menu-products">
        <h2 id="admin-menu-products" className="sr-only">
          {t("products")}
        </h2>
        <ProductsManager
          categories={categories}
          products={products}
          categoriesHref={`/admin/lokali/${venueId}/meni`}
          actions={{
            create: adminCreateProductAction.bind(null, venueId),
            update: adminUpdateProductAction.bind(null, venueId),
            remove: adminDeleteProductAction.bind(null, venueId),
            setPrice: adminUpdateProductPriceAction.bind(null, venueId),
            setHidden: adminSetProductHiddenAction.bind(null, venueId),
          }}
        />
      </section>
      <Link className={`${TEXT_LINK} self-start`} href="/admin/lokali">
        {t("back")}
      </Link>
    </div>
  );
}
