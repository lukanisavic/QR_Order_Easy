import { storedImageUrl } from "@/lib/storage/stored-image";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import {
  adminCreateCategoryAction,
  adminCreateProductAction,
  adminDeleteCategoryAction,
  adminDeleteProductAction,
  adminReorderCategoriesAction,
  adminCategoryProductCountAction,
  adminRenameCategoryAction,
  adminSetProductHiddenAction,
  adminUpdateProductAction,
  adminUpdateProductPriceAction,
} from "@/app/admin/lokali/[id]/meni/actions";
import { CategoriesManager, type CategoryRow } from "@/components/panel/categories-manager";
import { ProductsManager, type ProductCategory, type ProductItem } from "@/components/panel/products-manager";
import { requireRole } from "@/lib/auth/venue-access.server";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Server komponenta: čita meni samo izabranog lokala (RLS dozvoljava čitanje superadminu). */
export async function VenueMenuSection({ venueId }: { venueId: string }) {
  await requireRole("admin");
  if (!UUID.test(venueId)) notFound();
  const t = await getTranslations("AdminMenu");
  const supabase = await createClient();
  const venue = await supabase.from("venues").select("id, name").eq("id", venueId).maybeSingle();
  if (venue.error) {
    return (
      <p role="alert" className="text-destructive" data-testid="admin-menu-error">
        {t("loadError")}
      </p>
    );
  }
  if (!venue.data) notFound();
  const [cats, prods] = await Promise.all([
    supabase.from("categories").select("id, name, position, image_url, products(count)").eq("venue_id", venueId).order("position", { ascending: true }).order("created_at", { ascending: true }).order("id", { ascending: true }),
    supabase.from("products").select("id, category_id, name, description, price, is_hidden").eq("venue_id", venueId).order("position", { ascending: true }).order("created_at", { ascending: true }).order("id", { ascending: true }),
  ]);
  if (cats.error || prods.error) {
    return (
      <p role="alert" className="text-destructive" data-testid="admin-menu-error">
        {t("loadError")}
      </p>
    );
  }
  const rows: CategoryRow[] = (cats.data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    imageUrl: storedImageUrl(c.image_url),
    productCount: Array.isArray(c.products) ? (c.products[0]?.count ?? 0) : 0,
  }));
  const categories: ProductCategory[] = (cats.data ?? []).map((c) => ({ id: c.id, name: c.name }));
  const products: ProductItem[] = (prods.data ?? []).map((p) => ({ id: p.id, categoryId: p.category_id, name: p.name, description: p.description, price: Number(p.price), isHidden: p.is_hidden === true }));
  return (
    <div className="flex w-full flex-col gap-8" data-testid="admin-menu" data-venue-id={venueId}>
      <h1 className="text-2xl font-semibold">{t("title", { name: venue.data.name })}</h1>
      <section aria-labelledby="admin-menu-categories" data-testid="admin-menu-categories">
        <h2 id="admin-menu-categories" className="sr-only">
          {t("categories")}
        </h2>
        <CategoriesManager
          categories={rows}
          actions={{
            create: adminCreateCategoryAction.bind(null, venueId),
            rename: adminRenameCategoryAction.bind(null, venueId),
            remove: adminDeleteCategoryAction.bind(null, venueId),
            reorder: adminReorderCategoriesAction.bind(null, venueId),
            productCount: adminCategoryProductCountAction.bind(null, venueId),
          }}
        />
      </section>
      <section aria-labelledby="admin-menu-products" data-testid="admin-menu-products">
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
      <Link className="underline" href="/admin/lokali">
        {t("back")}
      </Link>
    </div>
  );
}
