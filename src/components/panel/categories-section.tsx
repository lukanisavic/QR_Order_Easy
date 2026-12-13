import { getTranslations } from "next-intl/server";
import { CategoriesManager, type CategoryRow } from "@/components/panel/categories-manager";
import { createCategoryAction, deleteCategoryAction, renameCategoryAction, reorderCategoriesAction } from "@/app/panel/kategorije/actions";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { createClient } from "@/lib/supabase/server";

/** Server komponenta: čita kategorije samo trenutnog lokala (RLS je druga linija odbrane). */
export async function CategoriesSection() {
  const t = await getTranslations("PanelCategories");
  const access = await getVenueAccess();
  if (access.kind !== "allowed") return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, position, products(count)")
    .eq("venue_id", access.venueId)
    .order("position", { ascending: true });
  if (error) {
    return (
      <p role="alert" className="text-destructive" data-testid="categories-error">
        {t("loadError")}
      </p>
    );
  }
  const rows: CategoryRow[] = (data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    productCount: Array.isArray(c.products) ? (c.products[0]?.count ?? 0) : 0,
  }));
  return <CategoriesManager categories={rows} actions={{ create: createCategoryAction, rename: renameCategoryAction, remove: deleteCategoryAction, reorder: reorderCategoriesAction }} />;
}
