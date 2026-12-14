import { getTranslations } from "next-intl/server";
import { CategoriesManager, type CategoryRow } from "@/components/panel/categories-manager";
import { categoryProductCountAction, createCategoryAction, deleteCategoryAction, renameCategoryAction, reorderCategoriesAction } from "@/app/panel/kategorije/actions";
import { selectGalleryImageAction, uploadCategoryImageAction } from "@/app/panel/kategorije/image-action";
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
    .select("id, name, position, image_url, products(count)")
    .eq("venue_id", access.venueId)
    .order("position", { ascending: true }).order("created_at", { ascending: true }).order("id", { ascending: true });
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
    imageUrl: c.image_url,
    productCount: Array.isArray(c.products) ? (c.products[0]?.count ?? 0) : 0,
  }));
  return <CategoriesManager categories={rows} actions={{ create: createCategoryAction, rename: renameCategoryAction, remove: deleteCategoryAction, reorder: reorderCategoriesAction, productCount: categoryProductCountAction, uploadImage: uploadCategoryImageAction, selectGalleryImage: selectGalleryImageAction }} />;
}
