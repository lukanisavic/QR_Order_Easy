import { getTranslations } from "next-intl/server";
import { createProductAction, deleteProductAction, setProductHiddenAction, updateProductAction, updateProductPriceAction } from "@/app/panel/proizvodi/actions";
import { ProductsManager, type ProductCategory, type ProductItem } from "@/components/panel/products-manager";
import { ERROR_BOX } from "@/components/panel/ui";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { toMenuGroup } from "@/lib/menu/groups";
import { createClient } from "@/lib/supabase/server";
import { reportFailure } from "@/lib/report-failure";

/** Server komponenta: čita kategorije i proizvode samo trenutnog lokala (RLS je druga linija odbrane). */
export async function ProductsSection() {
  const t = await getTranslations("PanelProducts");
  const access = await getVenueAccess();
  if (access.kind !== "allowed") return null;
  const supabase = await createClient();
  const [cats, prods] = await Promise.all([
    supabase.from("categories").select("id, name, menu_group").eq("venue_id", access.venueId).order("position", { ascending: true }).order("created_at", { ascending: true }).order("id", { ascending: true }),
    supabase.from("products").select("id, category_id, name, description, price, is_hidden").eq("venue_id", access.venueId).order("position", { ascending: true }).order("created_at", { ascending: true }).order("id", { ascending: true }),
  ]);
  if (cats.error || prods.error) {
    reportFailure("panel: products load failed", cats.error ?? prods.error);
    return (
      <p role="alert" className={`${ERROR_BOX} text-destructive`} data-testid="products-error">
        {t("loadError")}
      </p>
    );
  }
  const categories: ProductCategory[] = (cats.data ?? []).map((c) => ({ id: c.id, name: c.name, menuGroup: toMenuGroup(c.menu_group) }));
  const products: ProductItem[] = (prods.data ?? []).map((p) => ({ id: p.id, categoryId: p.category_id, name: p.name, description: p.description, price: Number(p.price), isHidden: p.is_hidden === true }));
  return <ProductsManager categories={categories} products={products} actions={{ create: createProductAction, update: updateProductAction, remove: deleteProductAction, setPrice: updateProductPriceAction, setHidden: setProductHiddenAction }} />;
}
